"""FastAPI backend for the playlist transcript search website."""

from __future__ import annotations

import os
import threading
import time
import json
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from auth import (
    create_session_token,
    get_current_user,
    update_user_avatar,
    upsert_google_user,
    verify_google_id_token,
)
from rag_prj import answer_with_sources
from vector_store import COLLECTION, get_qdrant_client


load_dotenv()

app = FastAPI(
    title="Playlist Transcript Search API",
    description="Find relevant video moments in a playlist of transcripts.",
    version="1.0.0",
)

origins = [
    origin.strip().rstrip("/")
    for origin in os.getenv("FRONTEND_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if origin.strip().rstrip("/")
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["Content-Type", "Authorization"],
)

_stats_cache: tuple[float, dict[str, object]] | None = None
_stats_lock = threading.Lock()
PLAYLIST_PROGRESS_FILE = Path(__file__).resolve().parent / "playlist_progress.json"


class AskRequest(BaseModel):
    statement: str = Field(min_length=2, max_length=2000)
    top_k: int = Field(default=5, ge=1, le=10)
    playlist_ids: list[str] | None = None
    creator: str | None = None


class GoogleAuthRequest(BaseModel):
    credential: str = Field(min_length=10)


class ProfileUpdateRequest(BaseModel):
    custom_avatar: str | None = None


@app.post("/auth/google")
def auth_google(request: GoogleAuthRequest) -> dict[str, object]:
    info = verify_google_id_token(request.credential)
    user = upsert_google_user(info)
    token = create_session_token(user["user_id"], user["email"])
    return {"token": token, "user": user}


@app.get("/auth/me")
def auth_me(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, object]:
    return {"user": user}


@app.patch("/auth/profile")
def auth_update_profile(
    request: ProfileUpdateRequest,
    user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, object]:
    updated = update_user_avatar(user["user_id"], request.custom_avatar)
    return {"user": updated}


@app.get("/")
def root() -> dict[str, str]:
    return {"name": "Playlist Transcript Search API", "docs": "/docs", "health": "/health"}


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/stats")
def stats() -> dict[str, object]:
    """Return live coverage counts from the vector index, not the source JSON file."""
    global _stats_cache
    now = time.monotonic()
    with _stats_lock:
        if _stats_cache and now - _stats_cache[0] < 30:
            return _stats_cache[1]

        db = get_qdrant_client()
        try:
            if not db.collection_exists(COLLECTION):
                result: dict[str, object] = {
                    "collection": COLLECTION, "indexed_videos": 0, "indexed_chunks": 0,
                }
            else:
                indexed_chunks = db.count(collection_name=COLLECTION, exact=True).count
                video_ids: set[str] = set()
                indexed_by_playlist: dict[str, set[str]] = {}
                offset = None
                while True:
                    points, offset = db.scroll(
                        collection_name=COLLECTION,
                        limit=512,
                        offset=offset,
                        with_payload=["video_id", "playlist_ids"],
                        with_vectors=False,
                    )
                    video_ids.update(
                        str(point.payload["video_id"])
                        for point in points
                        if point.payload and point.payload.get("video_id")
                    )
                    for point in points:
                        payload = point.payload or {}
                        video_id = payload.get("video_id")
                        if not video_id:
                            continue
                        for playlist_id in payload.get("playlist_ids", []):
                            indexed_by_playlist.setdefault(str(playlist_id), set()).add(str(video_id))
                    if offset is None:
                        break
                progress_data: dict[str, Any] = {"playlists": {}}
                if PLAYLIST_PROGRESS_FILE.exists():
                    try:
                        progress_data = json.loads(PLAYLIST_PROGRESS_FILE.read_text(encoding="utf-8"))
                    except (OSError, json.JSONDecodeError):
                        pass
                playlists = []
                for playlist_id, playlist in progress_data.get("playlists", {}).items():
                    statuses = [video.get("status") for video in playlist.get("videos", {}).values()]
                    playlists.append({
                        "playlist_id": playlist_id,
                        "title": playlist.get("title", playlist_id),
                        "total_videos": playlist.get("total_videos", len(statuses)),
                        "transcribed_videos": statuses.count("transcribed"),
                        "metadata_only_videos": statuses.count("metadata_only"),
                        "failed_videos": statuses.count("failed"),
                        "indexed_videos": len(indexed_by_playlist.get(playlist_id, set())),
                    })
                result = {
                    "collection": COLLECTION,
                    "indexed_videos": len(video_ids),
                    "indexed_chunks": indexed_chunks,
                    "playlists": playlists,
                }
            _stats_cache = (now, result)
            return result
        finally:
            db.close()


@app.post("/ask")
def ask(request: AskRequest) -> dict[str, object]:
    try:
        return answer_with_sources(
            request.statement,
            request.top_k,
            playlist_ids=request.playlist_ids,
            creator=request.creator,
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Search failed; check the Render service logs.") from exc
