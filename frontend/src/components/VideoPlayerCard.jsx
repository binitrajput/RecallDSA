import { Maximize2, Play, Volume2 } from "lucide-react";
import { getStartSeconds, getVideoId } from "../utils/youtube";

export function VideoPlayerCard({
  selectedSource,
  answer,
  status,
  onPromptSearch,
}) {
  const videoId = getVideoId(selectedSource);
  const startSeconds = getStartSeconds(selectedSource);
  const hasPlayableVideo = Boolean(videoId && /^[\w-]{11}$/.test(videoId));

  const timestampLabel = selectedSource
    ? selectedSource.content_type === "video_metadata"
      ? "Title match · captions unavailable"
      : selectedSource.timestamp || ""
    : "";

  return (
    <section
      id="video-player-section"
      aria-label="YouTube video player"
      className="min-w-0"
    >
      {/* 16:9 Video Frame */}
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-[#111111] bg-[#111111] shadow-sm">
        {hasPlayableVideo ? (
          <iframe
            id="video-player"
            src={`https://www.youtube-nocookie.com/embed/${videoId}?start=${startSeconds}&autoplay=1&playsinline=1&rel=0`}
            title={selectedSource?.video_title || "Matching YouTube video"}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            className="absolute inset-0 h-full w-full border-0"
          />
        ) : (
          <div
            id="player-placeholder"
            onClick={() => onPromptSearch?.()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onPromptSearch?.();
              }
            }}
            aria-label="Search for a DSA topic to play a matching video"
            className="group relative flex h-full w-full cursor-pointer flex-col justify-between p-4 text-white select-none sm:p-6"
          >
            {/* Dummy Video Preview (Code + Binary Tree) */}
            <div className="flex items-start justify-between gap-4 opacity-60 transition-opacity group-hover:opacity-80">
              <pre className="hidden font-mono text-[11px] leading-relaxed text-neutral-300 sm:block">
                {`int binarySearch(vector<int>& nums, int target) {
  int l = 0, r = nums.size() - 1;
  while (l <= r) {
    int mid = l + (r - l) / 2;
    if (nums[mid] == target) return mid;
    if (nums[mid] < target) l = mid + 1;
    else r = mid - 1;
  }
  return -1;
}`}
              </pre>

              <svg
                viewBox="0 0 140 110"
                className="ml-auto h-28 w-32 shrink-0 text-neutral-400 sm:h-32 sm:w-36"
                fill="none"
                aria-hidden="true"
              >
                <line x1="70" y1="20" x2="40" y2="52" stroke="currentColor" strokeWidth="1.2" />
                <line x1="70" y1="20" x2="100" y2="52" stroke="currentColor" strokeWidth="1.2" />
                <line x1="40" y1="52" x2="22" y2="86" stroke="currentColor" strokeWidth="1.2" />
                <line x1="40" y1="52" x2="56" y2="86" stroke="currentColor" strokeWidth="1.2" />
                <line x1="100" y1="52" x2="118" y2="86" stroke="currentColor" strokeWidth="1.2" />
                {[
                  [70, 20, "0"],
                  [40, 52, "1"],
                  [100, 52, "2"],
                  [22, 86, "3"],
                  [56, 86, "4"],
                  [118, 86, "5"],
                ].map(([cx, cy, label]) => (
                  <g key={label}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r="11"
                      fill="#18181b"
                      stroke="#FF0000"
                      strokeOpacity="0.6"
                      strokeWidth="1.2"
                    />
                    <text
                      x={cx}
                      y={cy + 3.5}
                      textAnchor="middle"
                      fontSize="9"
                      fill="#e5e7eb"
                      fontFamily="monospace"
                    >
                      {label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            {/* Center Red Play Button */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#FF0000] text-white shadow-md transition-transform duration-200 group-hover:scale-110">
                <Play className="h-7 w-7 fill-current translate-x-0.5" />
              </span>
            </div>

            {/* Bottom Controls Chrome */}
            <div className="relative z-10 flex items-center gap-3 pt-2">
              <div className="relative flex-1">
                <span className="absolute -top-6 left-[42%] -translate-x-1/2 rounded-md bg-[#FF0000] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                  14:32
                </span>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                  <div className="h-full w-[42%] rounded-full bg-[#FF0000]" />
                </div>
                <span
                  className="absolute top-1/2 left-[42%] h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#FF0000]"
                  aria-hidden="true"
                />
              </div>
              <Volume2 className="h-4 w-4 text-neutral-300" aria-hidden="true" />
              <Maximize2 className="h-3.5 w-3.5 text-neutral-300" aria-hidden="true" />
            </div>
          </div>
        )}
      </div>

      {/* Video Info & AI Answer Card Below Player (YouTube Watch Page Style) */}
      <div className="mt-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h1
              id="player-title"
              className="text-lg font-bold tracking-tight text-[#111111] sm:text-xl"
            >
              {selectedSource?.video_title || "Find the moment that matters."}
            </h1>
            <p className="mt-1 text-xs text-[#6B7280] sm:text-sm">
              {hasPlayableVideo
                ? `Playing from ${timestampLabel || "start"} · Choose any match on the right to jump.`
                : "Ask in English or Hinglish above. Jump to the exact second it's explained."}
            </p>
          </div>

          {timestampLabel && (
            <span
              id="player-time"
              className="shrink-0 rounded-full border border-gray-200 bg-gray-100 px-3 py-1 font-mono text-xs font-semibold text-[#111111] tabular-nums"
            >
              {timestampLabel}
            </span>
          )}
        </div>

        {/* Status / AI Summary */}
        {status.message && (
          <p
            id="status"
            role="status"
            aria-live="polite"
            className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              status.type === "error"
                ? "border-red-200 bg-red-50 text-[#CC0000]"
                : "border-gray-200 bg-gray-50 text-[#111111]"
            }`}
          >
            {status.message}
          </p>
        )}

        {answer && !status.message && (
          <div className="mt-3 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm leading-relaxed text-[#111111]">
            {answer}
          </div>
        )}
      </div>
    </section>
  );
}
