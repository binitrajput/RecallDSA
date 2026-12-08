"""Fetch playlist captions and create timestamped transcript chunks in knowledge.json."""

from __future__ import annotations

import argparse
import html
import json
import random
import re
import tempfile
import time
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

import yt_dlp
from youtube_transcript_api import YouTubeTranscriptApi


ROOT = Path(__file__).resolve().parent
KNOWLEDGE_FILE = ROOT / "knowledge.json"
PLAYLIST_PROGRESS_FILE = ROOT / "playlist_progress.json"
CHUNK_SECONDS = 45
CHUNK_CHAR_LIMIT = 900
DEFAULT_LANGUAGES = ["en-US", "en", "hi"]
PLAYLIST_TITLES = {
    "PLgUwDviBIf0oF6QL8m22w1hIDC1vJ_BHz": "Striver’s A2Z DSA",
    "PLbJhGqY-mq47k_WLUtzVjmarUm1EuXPj2": "Padho with Pratyush",
    "PL1F076D1A98071E24": "Digital Image Processing",
    "PLTu1zJAeLC0QtJ7hCoD0JW-_QjE_7Ec7W": "Bhagavad Gita Chapter 15",
    "PLW4OpyGE0RdY": "Padho with Pratyush — AI Engineering",
}


@dataclass
class TranscriptChunk:
    text: str
    video_id: str
    title: str
    start: float
    end: float

    @property
    def url(self) -> str:
        return f"https://www.youtube.com/watch?v={self.video_id}&t={int(self.start)}s"


def format_timestamp(seconds: float) -> str:
    total_seconds = max(0, int(seconds))
    hours, remainder = divmod(total_seconds, 3600)
    minutes, seconds = divmod(remainder, 60)
    return f"{hours:02d}:{minutes:02d}:{seconds:02d}"


def get_playlist_id(playlist_url: str) -> str:
    playlist_id = parse_qs(urlparse(playlist_url).query).get("list", [None])[0]
    if not playlist_id:
        raise ValueError("The URL must be a YouTube playlist URL with a list= identifier.")
    return playlist_id


def get_video_id(video_url: str) -> str | None:
    parsed = urlparse(video_url)
    if parsed.hostname and parsed.hostname.lower().endswith("youtu.be"):
        return parsed.path.strip("/").split("/")[0] or None
    if parsed.hostname and ("youtube.com" in parsed.hostname.lower() or "youtube-nocookie.com" in parsed.hostname.lower()):
        if parsed.path == "/watch":
            return parse_qs(parsed.query).get("v", [None])[0]
        parts = parsed.path.strip("/").split("/")
        if len(parts) > 1 and parts[0] in {"shorts", "embed", "live"}:
            return parts[1]
    return None


def get_video_details(video_url: str, video_id: str) -> dict[str, str]:
    options: dict[str, Any] = {"quiet": True, "no_warnings": True, "skip_download": True}
    with yt_dlp.YoutubeDL(options) as ydl:
        info = ydl.extract_info(video_url, download=False)
    if not info:
        raise RuntimeError("Could not read the video. Check that the URL is accessible.")
    return {"video_id": video_id, "title": info.get("title") or video_id}


def get_playlist_videos(playlist_url: str) -> list[dict[str, str]]:
    options: dict[str, Any] = {"extract_flat": True, "quiet": True, "ignoreerrors": True}
    with yt_dlp.YoutubeDL(options) as ydl:
        playlist = ydl.extract_info(playlist_url, download=False)
    if not playlist:
        raise RuntimeError("Could not read the playlist. Check that the URL is correct and accessible.")

    videos = []
    for entry in playlist.get("entries") or []:
        if entry and entry.get("id"):
            videos.append({"video_id": entry["id"], "title": entry.get("title") or entry["id"]})
    return videos


def build_chunks(snippets: list[dict[str, Any]], video_id: str, title: str) -> list[TranscriptChunk]:
    chunks: list[TranscriptChunk] = []
    lines: list[str] = []
    chunk_start: float | None = None
    chunk_end = 0.0

    def save_chunk() -> None:
        nonlocal lines, chunk_start, chunk_end
        text = re.sub(r"\s+", " ", " ".join(lines)).strip()
        if text and chunk_start is not None:
            chunks.append(TranscriptChunk(text, video_id, title, chunk_start, chunk_end))
        lines = []
        chunk_start = None

    for snippet in snippets:
        text = str(snippet.get("text", "")).replace("\n", " ").strip()
        if not text:
            continue
        start = float(snippet.get("start", 0.0))
        end = start + float(snippet.get("duration", 0.0))
        current_text = " ".join(lines)
        if lines and (
            end - (chunk_start if chunk_start is not None else start) > CHUNK_SECONDS
            or len(current_text) + len(text) > CHUNK_CHAR_LIMIT
        ):
            save_chunk()
        if chunk_start is None:
            chunk_start = start
        lines.append(text)
        chunk_end = end
    save_chunk()
    return chunks


def parse_vtt(path: Path) -> list[dict[str, Any]]:
    timestamp = re.compile(
        r"(?P<start>(?:\d{2}:)?\d{2}:\d{2}\.\d{3})\s+-->\s+"
        r"(?P<end>(?:\d{2}:)?\d{2}:\d{2}\.\d{3})"
    )

    def seconds(value: str) -> float:
        parts = value.split(":")
        return sum(float(part) * (60 ** index) for index, part in enumerate(reversed(parts)))

    captions: list[dict[str, Any]] = []
    current_start: float | None = None
    current_end = 0.0
    lines: list[str] = []

    def save_caption() -> None:
        text = re.sub(r"\s+", " ", " ".join(lines)).strip()
        if text and current_start is not None:
            captions.append({"start": current_start, "duration": max(0.0, current_end - current_start), "text": text})

    for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
        match = timestamp.search(line)
        if match:
            save_caption()
            current_start = seconds(match.group("start"))
            current_end = seconds(match.group("end"))
            lines = []
        elif line.strip() and not line.startswith(("WEBVTT", "NOTE", "Kind:", "Language:")):
            clean = re.sub(r"<[^>]+>", "", line)
            clean = html.unescape(clean).strip()
            if clean and not clean.isdigit():
                lines.append(clean)
    save_caption()
    return captions


def fetch_ytdlp_captions(video_id: str, languages: list[str]) -> list[dict[str, Any]]:
    """Fallback to YouTube auto-captions when youtube-transcript-api is rate limited."""
    with tempfile.TemporaryDirectory(prefix="recallconcepts-captions-") as temp_dir:
        options: dict[str, Any] = {
            "quiet": True,
            "no_warnings": True,
            "skip_download": True,
            "writesubtitles": True,
            "writeautomaticsub": True,
            "subtitleslangs": languages,
            "subtitlesformat": "vtt",
            "outtmpl": str(Path(temp_dir) / "%(id)s.%(language)s.%(ext)s"),
        }
        with yt_dlp.YoutubeDL(options) as ydl:
            ydl.download([f"https://www.youtube.com/watch?v={video_id}"])
        caption_files = sorted(Path(temp_dir).glob("*.vtt"))
        for caption_file in caption_files:
            captions = parse_vtt(caption_file)
            if captions:
                return captions
    raise RuntimeError("YouTube did not provide downloadable captions in the requested languages.")


def is_rate_limited(error: Exception) -> bool:
    message = str(error).casefold()
    return "blocking requests from your ip" in message or "429" in message or "too many requests" in message


def fetch_transcript(video_id: str, languages: list[str]) -> list[dict[str, Any]]:
    try:
        return YouTubeTranscriptApi().fetch(video_id, languages=languages).to_raw_data()
    except Exception as transcript_error:
        if is_rate_limited(transcript_error):
            raise
        try:
            return fetch_ytdlp_captions(video_id, languages)
        except Exception as fallback_error:
            raise RuntimeError(
                f"Transcript API failed ({transcript_error}); auto-caption fallback failed ({fallback_error})."
            ) from fallback_error


def create_knowledge(
    source_url: str,
    languages: list[str],
    reset: bool = False,
    library_id: str | None = None,
    library_title: str | None = None,
    metadata_only_on_failure: bool = False,
    max_new_videos: int = 10,
    delay_min_seconds: float = 30,
    delay_max_seconds: float = 60,
    retry_failed: bool = False,
    start_video_number: int = 1,
) -> None:
    progress: dict[str, Any] = {"playlists": {}}
    if not reset and PLAYLIST_PROGRESS_FILE.exists():
        try:
            progress = json.loads(PLAYLIST_PROGRESS_FILE.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            progress = {"playlists": {}}
    retry_after = progress.get("global_retry_after_utc")
    if retry_after:
        retry_after_time = datetime.fromisoformat(retry_after)
        if datetime.now(timezone.utc) < retry_after_time:
            raise RuntimeError(
                f"YouTube rate-limit cooldown is active until {retry_after_time.isoformat()}. "
                "Wait until then before running the collector again."
            )
    last_request = progress.get("last_youtube_request_at_utc")
    if last_request:
        last_request_time = datetime.fromisoformat(last_request)
        required_gap = random.uniform(delay_min_seconds, delay_max_seconds)
        elapsed = (datetime.now(timezone.utc) - last_request_time).total_seconds()
        if elapsed < required_gap:
            time.sleep(required_gap - elapsed)

    source_playlist_id = parse_qs(urlparse(source_url).query).get("list", [None])[0]
    if source_playlist_id:
        playlist_id = source_playlist_id
        videos = get_playlist_videos(source_url)
        playlist_title = library_title or PLAYLIST_TITLES.get(playlist_id, f"Playlist {playlist_id}")
        playlist_url = f"https://www.youtube.com/playlist?list={playlist_id}"
    else:
        video_id = get_video_id(source_url)
        if not video_id:
            raise ValueError("Provide a YouTube playlist URL or a YouTube video URL.")
        playlist_id = library_id or f"single-video-{video_id}"
        videos = [get_video_details(source_url, video_id)]
        playlist_title = library_title or "Individual videos"
        playlist_url = source_url
    if not videos:
        raise RuntimeError("No videos were found in the source.")

    playlist_video_ids = {video["video_id"] for video in videos}
    previous: list[dict[str, Any]] = []
    if not reset and KNOWLEDGE_FILE.exists():
        try:
            previous = json.loads(KNOWLEDGE_FILE.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            previous = []
    transcribed_video_ids = {
        item["video_id"] for item in previous
        if "video_id" in item and item.get("content_type") != "video_metadata"
    }
    metadata_video_ids = {
        item["video_id"] for item in previous if item.get("content_type") == "video_metadata"
    }
    already_indexed = transcribed_video_ids.intersection(playlist_video_ids)

    playlists = progress.setdefault("playlists", {})
    playlist_progress = playlists.setdefault(playlist_id, {})
    playlist_progress.update({
        "playlist_id": playlist_id,
        "title": playlist_title,
        "url": f"https://www.youtube.com/playlist?list={playlist_id}",
        "total_videos": len(playlist_video_ids),
        "videos": playlist_progress.get("videos", {}),
    })
    video_statuses = playlist_progress["videos"]
    for video in videos:
        video_id = video["video_id"]
        if video_id in transcribed_video_ids:
            video_statuses[video_id] = {"title": video["title"], "status": "transcribed"}
        elif video_id in metadata_video_ids:
            video_statuses[video_id] = {"title": video["title"], "status": "metadata_only"}
        else:
            video_statuses.setdefault(video_id, {"title": video["title"], "status": "pending"})
    # Drop removed playlist items so totals describe the current playlist snapshot.
    video_statuses = {key: value for key, value in video_statuses.items() if key in playlist_video_ids}
    playlist_progress["videos"] = video_statuses
    failed_video_ids = {
        video_id for video_id, state in video_statuses.items()
        if state.get("status") == "failed"
    }

    # Backfill playlist membership when an already-known video belongs to this playlist too.
    for item in previous:
        if item.get("video_id") in playlist_video_ids:
            playlist_ids = set(item.get("playlist_ids", []))
            playlist_ids.add(playlist_id)
            item["playlist_ids"] = sorted(playlist_ids)

    knowledge = list(previous)

    def save_state() -> None:
        KNOWLEDGE_FILE.write_text(json.dumps(knowledge, ensure_ascii=False, indent=2), encoding="utf-8")
        PLAYLIST_PROGRESS_FILE.write_text(json.dumps(progress, ensure_ascii=False, indent=2), encoding="utf-8")

    # Persist recovered playlist membership before any network caption requests.
    save_state()
    print(
        f"Playlist has {len(videos)} videos; {len(already_indexed)} already have captions indexed. "
        f"Keeping {len(previous)} existing chunks from the knowledge base."
    )
    skipped = 0
    attempted = 0
    for number, video in enumerate(videos, start=1):
        if number < start_video_number:
            continue
        if video["video_id"] in transcribed_video_ids:
            continue
        if video["video_id"] in failed_video_ids and not retry_failed:
            continue
        if attempted >= max_new_videos:
            print(f"Reached this run’s limit of {max_new_videos} new videos; remaining videos stay queued.")
            break
        if attempted:
            time.sleep(random.uniform(delay_min_seconds, delay_max_seconds))
        attempted += 1
        print(f"[{number}/{len(videos)}] Captions: {video['title']}")
        progress["last_youtube_request_at_utc"] = datetime.now(timezone.utc).isoformat()
        save_state()
        try:
            transcript = fetch_transcript(video["video_id"], languages)
            chunks = build_chunks(transcript, video["video_id"], video["title"])
        except Exception as exc:
            skipped += 1
            reason = " ".join(str(exc).split())
            print(f"  Skipped: {reason[:220] or type(exc).__name__}")
            if is_rate_limited(exc):
                previous_retry = progress.get("global_retry_after_utc")
                cooldown_hours = 24
                if previous_retry:
                    cooldown_hours = min(int(progress.get("rate_limit_cooldown_hours", 24)) * 2, 168)
                retry_after_time = datetime.now(timezone.utc) + timedelta(hours=cooldown_hours)
                progress["global_retry_after_utc"] = retry_after_time.isoformat()
                progress["rate_limit_cooldown_hours"] = cooldown_hours
                if metadata_only_on_failure:
                    metadata_chunk_id = f"{video['video_id']}:metadata"
                    if not any(item.get("chunk_id") == metadata_chunk_id for item in knowledge):
                        knowledge.append({
                            "chunk_id": metadata_chunk_id,
                            "video_id": video["video_id"],
                            "playlist_ids": [playlist_id],
                            "video_title": video["title"],
                            "youtube_url": f"https://www.youtube.com/watch?v={video['video_id']}&t=0s",
                            "start_seconds": 0,
                            "end_seconds": 0,
                            "start_timestamp": "00:00:00",
                            "end_timestamp": "00:00:00",
                            "text": video["title"],
                            "content_type": "video_metadata",
                        })
                    video_statuses[video["video_id"]] = {
                        "title": video["title"], "status": "metadata_only", "error": reason[:220],
                    }
                else:
                    video_statuses[video["video_id"]] = {"title": video["title"], "status": "pending"}
                save_state()
                print(
                    "  Stopping after YouTube rate limit. Retry after "
                    f"{retry_after_time.isoformat()} (cooldown: {cooldown_hours} hours)."
                )
                break
            video_statuses[video["video_id"]] = {
                "title": video["title"], "status": "failed", "error": reason[:220],
            }
            save_state()
            continue

        if not chunks:
            skipped += 1
            video_statuses[video["video_id"]] = {
                "title": video["title"], "status": "failed", "error": "No transcript chunks were returned.",
            }
            save_state()
            continue

        for chunk_index, chunk in enumerate(chunks):
            knowledge[:] = [
                item for item in knowledge
                if not (item.get("video_id") == chunk.video_id and item.get("content_type") == "video_metadata")
            ]
            knowledge.append({
                "chunk_id": f"{chunk.video_id}:{chunk_index}",
                "video_id": chunk.video_id,
                "playlist_ids": [playlist_id],
                "video_title": chunk.title,
                "youtube_url": chunk.url,
                "start_seconds": chunk.start,
                "end_seconds": chunk.end,
                "start_timestamp": format_timestamp(chunk.start),
                "end_timestamp": format_timestamp(chunk.end),
                "text": chunk.text,
            })
        video_statuses[video["video_id"]] = {"title": video["title"], "status": "transcribed"}
        save_state()

    save_state()
    video_count = len({item["video_id"] for item in knowledge})
    print(f"Saved {len(knowledge)} chunks from {video_count} videos to {KNOWLEDGE_FILE.name}; skipped {skipped} this run.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Create timestamped chunks from a YouTube playlist or video.")
    parser.add_argument("source_url", help="YouTube playlist or video URL")
    parser.add_argument("--library-id", help="Library ID to use when adding a standalone video")
    parser.add_argument("--library-title", help="Library title to use when adding a standalone video")
    parser.add_argument(
        "--metadata-only-on-failure",
        action="store_true",
        help="Index the video title when captions are unavailable; reruns will still retry its transcript.",
    )
    parser.add_argument("--max-new-videos", type=int, default=10, help="Maximum pending videos to attempt per run")
    parser.add_argument("--delay-min-seconds", type=float, default=30, help="Minimum wait between caption requests")
    parser.add_argument("--delay-max-seconds", type=float, default=60, help="Maximum wait between caption requests")
    parser.add_argument("--retry-failed", action="store_true", help="Retry videos previously marked failed")
    parser.add_argument(
        "--start-video-number", type=int, default=1,
        help="Start at this 1-based playlist position; useful for a specific lecture batch",
    )
    parser.add_argument("--languages", nargs="+", default=DEFAULT_LANGUAGES)
    parser.add_argument("--reset", action="store_true", help="Replace knowledge.json and start from the beginning")
    args = parser.parse_args()
    if args.max_new_videos < 1:
        parser.error("--max-new-videos must be at least 1")
    if args.start_video_number < 1:
        parser.error("--start-video-number must be at least 1")
    if args.delay_min_seconds < 0 or args.delay_max_seconds < args.delay_min_seconds:
        parser.error("Set nonnegative delay bounds with --delay-max-seconds >= --delay-min-seconds")
    create_knowledge(
        args.source_url, args.languages, args.reset, args.library_id, args.library_title,
        args.metadata_only_on_failure,
        args.max_new_videos, args.delay_min_seconds, args.delay_max_seconds,
        args.retry_failed, args.start_video_number,
    )


if __name__ == "__main__":
    main()
