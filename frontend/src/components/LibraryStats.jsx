export function LibraryStats({ stats, statusLabel }) {
  const playlists = stats?.playlists || [];

  return (
    <section
      id="library-stats"
      aria-label="Indexed library coverage"
      className="mt-12 rounded-2xl border border-gray-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(220px,0.75fr)_minmax(0,1.5fr)] lg:items-start">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-bold tracking-[0.12em] text-[#6B7280] uppercase">
            <span className="h-2 w-2 rounded-full bg-[#FF0000]" aria-hidden="true" />
            <span>THE SEARCHABLE LIBRARY</span>
            <span id="stats-updated" className="ml-auto font-normal tracking-normal text-[#6B7280]">
              {statusLabel}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap gap-6">
            <div className="flex items-baseline gap-2">
              <strong
                id="indexed-videos"
                className="text-2xl font-bold text-[#111111] tabular-nums"
              >
                {stats ? Number(stats.indexed_videos || 0).toLocaleString() : "—"}
              </strong>
              <span className="text-xs text-[#6B7280]">videos</span>
            </div>
            <div className="flex items-baseline gap-2">
              <strong
                id="indexed-chunks"
                className="text-2xl font-bold text-[#111111] tabular-nums"
              >
                {stats ? Number(stats.indexed_chunks || 0).toLocaleString() : "—"}
              </strong>
              <span className="text-xs text-[#6B7280]">caption passages</span>
            </div>
          </div>
        </div>

        <div
          id="playlist-stats"
          aria-live="polite"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          {playlists.map((playlist) => {
            const total = Number(playlist.total_videos || 0);
            const indexed = Number(playlist.indexed_videos || 0);
            const pct = total ? Math.min(100, (indexed / total) * 100) : 0;

            return (
              <article
                key={playlist.playlist_id || playlist.title}
                className="rounded-xl border border-gray-200 bg-gray-50 p-3.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <strong className="truncate text-xs font-semibold text-[#111111]">
                    {playlist.title || "Playlist"}
                  </strong>
                  <span className="shrink-0 text-[11px] font-medium text-[#6B7280] tabular-nums">
                    {indexed.toLocaleString()} / {total.toLocaleString()} indexed
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-label={`${playlist.title || "Playlist"} indexing progress`}
                  aria-valuemin={0}
                  aria-valuemax={total}
                  aria-valuenow={Math.min(indexed, total)}
                  className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-200"
                >
                  <div
                    style={{ width: `${pct}%` }}
                    className="h-full rounded-full bg-[#FF0000] transition-all duration-300"
                  />
                </div>

                <p className="mt-2 text-[11px] text-[#6B7280]">
                  {Number(playlist.transcribed_videos || 0).toLocaleString()} transcripts ready ·{" "}
                  {Number(playlist.metadata_only_videos || 0).toLocaleString()} title-only ·{" "}
                  {Number(playlist.failed_videos || 0).toLocaleString()} unavailable
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
