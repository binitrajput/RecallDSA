import { ArrowRight, Search } from "lucide-react";

export function SearchCard({
  statement,
  onStatementChange,
  onSubmit,
  isLoading,
  status,
  inputRef,
}) {
  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (!isLoading && statement.trim()) {
        onSubmit(event);
      }
    }
  };

  return (
    <div id="search-section" className="mt-7">
      <div className="rounded-2xl border border-[#FFE0E0] bg-white p-5 shadow-sm transition-shadow focus-within:border-[#FF0000]/50 focus-within:shadow-md sm:p-6">
        <h2 className="text-sm font-semibold text-[#111111]">
          What are you looking for?
        </h2>

        <form id="ask-form" onSubmit={onSubmit} className="mt-3.5">
          <label htmlFor="statement" className="sr-only">
            Search the lessons
          </label>
          <div className="flex items-center gap-3 rounded-xl border border-[#FFE0E0] bg-[#FFF5F5]/40 px-3.5 py-2.5 transition-colors focus-within:border-[#FF0000] focus-within:bg-white">
            <Search
              className="h-4.5 w-4.5 shrink-0 text-[#6B7280]"
              aria-hidden="true"
            />
            <textarea
              ref={inputRef}
              id="statement"
              name="statement"
              rows={1}
              maxLength={2000}
              required
              value={statement}
              onChange={(e) => onStatementChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="binary search kaise kaam karta hai?"
              className="w-full resize-none bg-transparent text-sm text-[#111111] placeholder-[#6B7280]/80 focus:outline-none sm:text-[15px]"
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#6B7280]">
              Searches indexed playlists captions
            </p>
            <button
              id="submit-button"
              type="submit"
              disabled={isLoading}
              className="group inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF0000] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#CC0000] disabled:cursor-wait disabled:opacity-65 cursor-pointer"
            >
              <span>{isLoading ? "Searching..." : "Find it"}</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          </div>
        </form>
      </div>

      <p
        id="status"
        role="status"
        aria-live="polite"
        className={`mt-2.5 min-h-[20px] pl-1 text-xs font-medium ${
          status.type === "error"
            ? "text-[#CC0000]"
            : status.type === "loading"
              ? "text-[#FF0000]"
              : "text-[#6B7280]"
        }`}
      >
        {status.message}
      </p>
    </div>
  );
}
