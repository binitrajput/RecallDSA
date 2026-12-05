export const API_URL = (
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

export function getVideoId(source) {
  if (!source) return null;
  if (source.video_id) return source.video_id;
  try {
    return new URL(source.url).searchParams.get("v");
  } catch {
    return null;
  }
}

export function getStartSeconds(source) {
  if (!source) return 0;
  if (Number.isFinite(Number(source.start_seconds))) {
    return Math.max(0, Math.floor(Number(source.start_seconds)));
  }
  try {
    const time = new URL(source.url).searchParams.get("t");
    const seconds = time?.match(/^(\d+)s?$/);
    if (seconds) return Number(seconds[1]);
  } catch {
    // Use the displayed timestamp if the URL has no start time.
  }
  return (source.timestamp || "0:0:0")
    .split(":")
    .reduce((total, part) => total * 60 + (Number(part) || 0), 0);
}

export function getThumbnailUrl(videoId) {
  if (!videoId || !/^[\w-]{11}$/.test(videoId)) return null;
  return `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
}
