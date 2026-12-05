import { Play } from "lucide-react";
import { getThumbnailUrl, getVideoId } from "../utils/youtube";

const FEATURED_CHANNELS = [
  {
    key: "striver",
    name: "Striver",
    playlistMatch: "striver",
    subtitle: "Striver’s A2Z DSA",
    defaultTimestamp: "14:32",
    progress: 58,
    sampleQuery: "binary search striver",
  },
  {
    key: "pratyush",
    name: "Padho with Pratyush",
    playlistMatch: "pratyush",
    subtitle: "Padho with Pratyush",
    defaultTimestamp: "14:32",
    progress: 64,
    sampleQuery: "dynamic programming padho with pratyush",
  },
];

export function ChannelCards({
  playlists = [],
  sources = [],
  onSelectSource,
  onQuickSearch,
}) {
  return (
    <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
      {FEATURED_CHANNELS.map((channel) => {
        const matchedPlaylist = playlists.find((p) =>
          (p.title || "").toLowerCase().includes(channel.playlistMatch)
        );
        const matchedSource = sources.find((s) =>
          (s.video_title || "").toLowerCase().includes(channel.playlistMatch)
        );

        const videoId = getVideoId(matchedSource);
        const thumbnailUrl = getThumbnailUrl(videoId);

        const indexedCount = Number(matchedPlaylist?.indexed_videos || 0);
        const totalCount = Number(matchedPlaylist?.total_videos || 0);
        const progressPercent = totalCount
          ? Math.min(100, Math.round((indexedCount / totalCount) * 100))
          : channel.progress;

        const timestampText = matchedSource
          ? matchedSource.content_type === "video_metadata"
            ? "Title match"
            : matchedSource.timestamp || channel.defaultTimestamp
          : channel.defaultTimestamp;

        const infoText = matchedSource
          ? matchedSource.video_title
          : totalCount > 0
            ? `${indexedCount.toLocaleString()} / ${totalCount.toLocaleString()} videos indexed`
            : `${channel.subtitle} · Indexed captions`;

        const handleCardClick = () => {
          if (matchedSource && onSelectSource) {
            onSelectSource(matchedSource);
          } else if (onQuickSearch) {
            onQuickSearch(channel.sampleQuery);
          }
        };

        return (
          <button
            key={channel.key}
            type="button"
            onClick={handleCardClick}
            className="group flex w-full flex-col rounded-2xl border border-[#FFE0E0] bg-white p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#FF0000]/45 hover:shadow-md cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#111111] transition-colors group-hover:text-[#FF0000]">
                {channel.name}
              </h3>
              {matchedSource && (
                <span className="rounded-full bg-[#FFF5F5] px-2 py-0.5 text-[10px] font-semibold text-[#CC0000]">
                  Match
                </span>
              )}
            </div>

            <div className="mt-3 flex items-center gap-3">
              {/* Thumbnail / Mini Dark Preview */}
              <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-[#111111]">
                {thumbnailUrl ? (
                  <img
                    src={thumbnailUrl}
                    alt={matchedSource?.video_title || channel.name}
                    className="h-full w-full object-cover opacity-85 transition-opacity group-hover:opacity-100"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#18181b] to-[#27272a]" />
                )}
                <span
                  className="absolute inset-0 flex items-center justify-center"
                  aria-hidden="true"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FF0000] text-white shadow-sm transition-transform group-hover:scale-110">
                    <Play className="h-3.5 w-3.5 fill-current translate-x-[0.5px]" />
                  </span>
                </span>
              </div>

              {/* Relevant Info */}
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-xs font-medium leading-snug text-[#111111]">
                  {infoText}
                </p>
                <p className="mt-1 text-[11px] text-[#6B7280]">
                  {matchedSource ? "Click to play moment" : "Click to search playlist"}
                </p>
              </div>
            </div>

            {/* Timestamp & Red Progress Bar */}
            <div className="relative mt-4 pt-2">
              <span
                style={{ left: `${Math.min(86, Math.max(14, progressPercent))}%` }}
                className="absolute -top-2.5 -translate-x-1/2 rounded bg-[#FF0000] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white shadow-xs tabular-nums"
              >
                {timestampText}
              </span>
              <div className="h-1 w-full overflow-hidden rounded-full bg-[#FFE0E0]">
                <div
                  style={{ width: `${progressPercent}%` }}
                  className="h-full rounded-full bg-[#FF0000] transition-all duration-300"
                />
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
