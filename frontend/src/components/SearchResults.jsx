import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { getStartSeconds, getThumbnailUrl, getVideoId } from "../utils/youtube";

const FILTER_CHIPS = [
  { id: "all", label: "All" },
  { id: "striver", label: "Striver" },
  { id: "pratyush", label: "Padho with Pratyush" },
];

const SUGGESTED_PLAYLISTS = [
  {
    key: "striver",
    name: "Striver",
    playlistMatch: "striver",
    subtitle: "Striver’s A2Z DSA",
    sampleQuery: "binary search striver",
    videoId: "0bHoB32fuj0",
    timestamp: "14:32",
  },
  {
    key: "pratyush",
    name: "Padho with Pratyush",
    playlistMatch: "pratyush",
    subtitle: "DSA Patterns in 2 Months",
    sampleQuery: "sliding window padho with pratyush",
    videoId: "qH2VQY48mg4",
    timestamp: "14:32",
  },
];

const TOP_K_OPTIONS = [3, 5, 8, 10];

export function SearchResults({
  hasSearched,
  sources,
  answer,
  selectedSource,
  onSelectSource,
  activeFilter,
  onFilterChange,
  topK = 5,
  onTopKChange,
  appliedFilter,
  playlists = [],
  onQuickSearch,
}) {
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const hoverTimerRef = useRef(null);
  const playDelayTimerRef = useRef(null);
  const previewIframeRef = useRef(null);

  useEffect(() => {
    const handleMessage = (event) => {
      if (
        event.origin !== "https://www.youtube-nocookie.com" &&
        event.origin !== "https://www.youtube.com"
      ) {
        return;
      }
      if (typeof event.data !== "string") return;
      try {
        const data = JSON.parse(event.data);
        const state =
          data.event === "onStateChange"
            ? data.info
            : data.info?.playerState;
        if (state === 1) {
          if (playDelayTimerRef.current) clearTimeout(playDelayTimerRef.current);
          playDelayTimerRef.current = setTimeout(() => {
            setIsPreviewPlaying(true);
          }, 450);
        } else if (state === 2 || state === 3 || state === 0) {
          if (playDelayTimerRef.current) clearTimeout(playDelayTimerRef.current);
          setIsPreviewPlaying(false);
        }
      } catch {
        // Ignore non-JSON postMessage payloads.
      }
    };

    window.addEventListener("message", handleMessage);
    return () => {
      window.removeEventListener("message", handleMessage);
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
      if (playDelayTimerRef.current) clearTimeout(playDelayTimerRef.current);
    };
  }, []);

  const handleMouseEnter = (index) => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    if (playDelayTimerRef.current) clearTimeout(playDelayTimerRef.current);
    setIsPreviewPlaying(false);
    hoverTimerRef.current = setTimeout(() => {
      setHoveredIndex(index);
    }, 300);
  };

  const handleMouseLeave = () => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    if (playDelayTimerRef.current) clearTimeout(playDelayTimerRef.current);
    setHoveredIndex(null);
    setIsPreviewPlaying(false);
  };

  const filteredSources = sources;

  return (
    <aside
      id="results"
      aria-label="Matched results"
      className="flex flex-col rounded-2xl border border-gray-200 bg-white p-5 shadow-xs"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-gray-200 pb-3.5">
        <div>
          <p className="text-[11px] font-bold tracking-[0.14em] text-[#FF0000] uppercase">
            {hasSearched ? "MATCHED RESULTS" : "SUGGESTED PLAYLISTS"}
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-[#111111]">
            {hasSearched ? "Matches" : "Choose a topic or playlist"}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="top-k-select" className="sr-only">
            Number of matches
          </label>
          <select
            id="top-k-select"
            value={topK}
            onChange={(e) => onTopKChange?.(Number(e.target.value))}
            aria-label="Number of matches to retrieve"
            className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-xs font-semibold text-[#111111] transition-colors hover:bg-gray-100 focus:border-gray-400 focus:outline-none cursor-pointer"
          >
            {TOP_K_OPTIONS.map((k) => (
              <option key={k} value={k}>
                Top {k}
              </option>
            ))}
          </select>

          {hasSearched && (
            <>
              {appliedFilter?.label && (
                <span className="rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-medium text-[#6B7280]">
                  Scoped: {appliedFilter.label}
                </span>
              )}
              <span
                id="source-count"
                className="rounded-full border border-gray-200 bg-gray-100 px-3 py-1 text-xs font-semibold text-[#111111]"
              >
                {filteredSources.length}{" "}
                {filteredSources.length === 1 ? "match" : "matches"}
              </span>
            </>
          )}
        </div>
      </div>

      {/* YouTube-style Filter Chips */}
      <div className="mt-3.5 flex flex-wrap gap-2" role="tablist" aria-label="Filter by creator">
        {FILTER_CHIPS.map((chip) => {
          const isActive = activeFilter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onFilterChange(chip.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                isActive
                  ? "bg-[#111111] text-white"
                  : "border border-gray-200 bg-gray-50 text-[#111111] hover:bg-gray-100"
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Results List OR Suggested Cards */}
      {hasSearched ? (
        filteredSources.length === 0 ? (
          <p
            id="search-message"
            role="status"
            aria-live="polite"
            className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm leading-relaxed text-[#111111]"
          >
            {sources.length > 0
              ? "No matches for this creator filter. Try switching to All."
              : answer || "Please ask anything about DSA playlist."}
          </p>
        ) : (
          <div
            id="sources"
            className="mt-4 flex flex-col gap-3"
            aria-label="Suggested videos"
          >
            {filteredSources.map((source, index) => {
              const videoId = getVideoId(source);
              const thumbnailUrl = getThumbnailUrl(videoId);
              const metadataOnly = source.content_type === "video_metadata";
              const isSelected =
                selectedSource &&
                selectedSource.video_id === source.video_id &&
                selectedSource.start_seconds === source.start_seconds &&
                selectedSource.video_title === source.video_title;

              return (
                <button
                  key={`${videoId || "src"}-${source.start_seconds ?? index}-${index}`}
                  type="button"
                  onClick={() => onSelectSource(source)}
                  onMouseEnter={() => handleMouseEnter(index)}
                  onMouseLeave={handleMouseLeave}
                  aria-pressed={Boolean(isSelected)}
                  className={`group flex w-full items-start gap-3.5 rounded-xl border p-2.5 text-left transition-colors duration-150 cursor-pointer ${
                    isSelected
                      ? "border-gray-300 bg-gray-100"
                      : "border-transparent hover:bg-gray-100"
                  }`}
                >
                  {/* Larger YouTube-style Thumbnail with Muted Hover Preview */}
                  <div className="relative aspect-video w-44 shrink-0 overflow-hidden rounded-lg bg-[#111111]">
                    {hoveredIndex === index && videoId && /^[\w-]{11}$/.test(videoId) && (
                      <iframe
                        ref={previewIframeRef}
                        src={`https://www.youtube-nocookie.com/embed/${videoId}?start=${getStartSeconds(source)}&autoplay=1&mute=1&controls=0&iv_load_policy=3&playsinline=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`}
                        title={`Preview of ${source.video_title || "video"}`}
                        allow="autoplay; encrypted-media"
                        onLoad={() => {
                          previewIframeRef.current?.contentWindow?.postMessage(
                            JSON.stringify({ event: "listening", id: index }),
                            "*"
                          );
                        }}
                        className="pointer-events-none absolute inset-0 h-full w-full border-0"
                      />
                    )}

                    {thumbnailUrl ? (
                      <img
                        src={thumbnailUrl}
                        alt={source.video_title || "Video thumbnail"}
                        className={`relative z-10 h-full w-full object-cover transition-opacity duration-200 ${
                          hoveredIndex === index && isPreviewPlaying
                            ? "opacity-0"
                            : "opacity-100"
                        }`}
                        loading="lazy"
                      />
                    ) : (
                      <div
                        className={`relative z-10 flex h-full w-full items-center justify-center bg-[#18181b] transition-opacity duration-200 ${
                          hoveredIndex === index && isPreviewPlaying
                            ? "opacity-0"
                            : "opacity-100"
                        }`}
                      />
                    )}

                    <span className="absolute right-1.5 bottom-1.5 z-20 rounded bg-[#111111]/90 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white tabular-nums">
                      {metadataOnly ? "Title" : source.timestamp || "0:00"}
                    </span>
                  </div>

                  {/* Title & Status */}
                  <div className="min-w-0 flex-1 py-0.5">
                    <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-[#111111]">
                      {source.video_title || "Playlist video"}
                    </h3>
                    <div className="mt-2 flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          isSelected ? "text-[#FF0000]" : "text-[#6B7280]"
                        }`}
                      >
                        <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        {isSelected ? "Playing now" : "Jump to moment"}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : (
        /* Initial state before search: show Striver & Padho with Pratyush cards */
        <div className="mt-4 flex flex-col gap-3">
          {SUGGESTED_PLAYLISTS.map((item) => {
            const matchedPlaylist = playlists.find((p) =>
              (p.title || "").toLowerCase().includes(item.playlistMatch)
            );
            const indexedCount = Number(matchedPlaylist?.indexed_videos || 0);
            const totalCount = Number(matchedPlaylist?.total_videos || 0);

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onQuickSearch?.(item.sampleQuery)}
                className="group flex w-full items-start gap-3.5 rounded-xl border border-gray-200 bg-white p-3 text-left transition-colors duration-150 hover:bg-gray-100 cursor-pointer"
              >
                <div className="relative aspect-video w-44 shrink-0 overflow-hidden rounded-lg bg-[#111111]">
                  <img
                    src={getThumbnailUrl(item.videoId)}
                    alt={`${item.name} playlist thumbnail`}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                  <span className="absolute right-1.5 bottom-1.5 rounded bg-[#111111]/90 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white tabular-nums">
                    {item.timestamp}
                  </span>
                </div>

                <div className="min-w-0 flex-1 py-0.5">
                  <h3 className="text-sm font-bold text-[#111111]">
                    {item.name}
                  </h3>
                  <p className="mt-0.5 line-clamp-1 text-xs text-[#6B7280]">
                    {item.subtitle}
                  </p>
                  <p className="mt-2 text-xs font-medium text-[#6B7280] group-hover:text-[#111111]">
                    {totalCount > 0
                      ? `${indexedCount.toLocaleString()} / ${totalCount.toLocaleString()} videos indexed`
                      : "Click to try sample search →"}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </aside>
  );
}
