import { Play, Search, X } from "lucide-react";
import { ProfileMenu } from "./ProfileMenu";

export function Navbar({
  statement,
  onStatementChange,
  onSubmit,
  isLoading,
  inputRef,
  user,
  guestAvatar,
  onGoogleCredential,
  onUpdateAvatar,
  onSignOut,
  authError,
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
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:gap-6 sm:px-6">
        {/* Left: Brand */}
        <a
          href="#top"
          className="flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight text-[#111111] transition-opacity hover:opacity-85"
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FF0000] text-white"
            aria-hidden="true"
          >
            <Play className="h-4 w-4 fill-current translate-x-[0.5px]" />
          </span>
          <span className="hidden sm:inline">
            Recall<span className="text-[#FF0000]">Concepts</span>
          </span>
        </a>

        {/* Center: YouTube-style Top Search Bar */}
        <form
          id="ask-form"
          onSubmit={onSubmit}
          className="flex w-full max-w-2xl items-center"
        >
          <label htmlFor="statement" className="sr-only">
            Search indexed DSA playlists
          </label>
          <div className="flex h-10 w-full items-center overflow-hidden rounded-full border border-gray-200 bg-[#F8F9FA] transition-colors focus-within:border-gray-400 focus-within:bg-white">
            <input
              ref={inputRef}
              id="statement"
              name="statement"
              type="text"
              maxLength={2000}
              required
              value={statement}
              onChange={(e) => onStatementChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="binary search kaise kaam karta hai?"
              className="h-full w-full bg-transparent pl-4 pr-2 text-sm text-[#111111] placeholder-[#6B7280] focus:outline-none"
            />
            {statement && (
              <button
                type="button"
                onClick={() => {
                  onStatementChange("");
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#6B7280] transition-colors hover:bg-gray-100 hover:text-[#111111] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <button
              id="submit-button"
              type="submit"
              disabled={isLoading}
              aria-label={isLoading ? "Searching" : "Search"}
              className="flex h-full w-14 shrink-0 items-center justify-center border-l border-gray-200 bg-gray-100 text-[#111111] transition-colors duration-150 hover:bg-gray-200 disabled:cursor-wait disabled:opacity-65 cursor-pointer"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </form>

        {/* Right: Library Link & Profile / Google Login */}
        <div className="flex shrink-0 items-center gap-3">
          <nav className="hidden items-center gap-3 md:flex" aria-label="Main navigation">
            <a
              href="#library-stats"
              className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-gray-50 px-3.5 py-1.5 text-xs font-medium text-[#111111] transition-colors duration-150 hover:bg-gray-100"
            >
              <span className="h-2 w-2 rounded-full bg-[#FF0000]" aria-hidden="true" />
              <span>Transcript Search</span>
            </a>
          </nav>

          <ProfileMenu
            user={user}
            guestAvatar={guestAvatar}
            onGoogleCredential={onGoogleCredential}
            onUpdateAvatar={onUpdateAvatar}
            onSignOut={onSignOut}
            authError={authError}
          />
        </div>
      </div>
    </header>
  );
}
