import { useEffect, useRef, useState } from "react";
import { LibraryStats } from "./components/LibraryStats";
import { Navbar } from "./components/Navbar";
import { SearchResults } from "./components/SearchResults";
import { VideoPlayerCard } from "./components/VideoPlayerCard";
import { API_URL, getVideoId } from "./utils/youtube";

const AUTH_TOKEN_KEY = "recallconcepts_auth_token";
const GUEST_AVATAR_KEY = "recallconcepts_guest_avatar";

export default function App() {
  const [statement, setStatement] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState({ type: "idle", message: "" });
  const [hasSearched, setHasSearched] = useState(false);
  const [sources, setSources] = useState([]);
  const [answer, setAnswer] = useState("");
  const [selectedSource, setSelectedSource] = useState(null);
  const [activeFilter, setActiveFilter] = useState("all");
  const [appliedFilter, setAppliedFilter] = useState(null);
  const [topK, setTopK] = useState(5);
  const [stats, setStats] = useState(null);
  const [statsStatus, setStatsStatus] = useState("Loading…");
  const [user, setUser] = useState(null);
  const [authError, setAuthError] = useState("");
  const [guestAvatar, setGuestAvatar] = useState(() => {
    try {
      return localStorage.getItem(GUEST_AVATAR_KEY) || "";
    } catch {
      return "";
    }
  });

  const searchInputRef = useRef(null);

  useEffect(() => {
    let active = true;
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) return;

    fetch(`${API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Session expired");
        return res.json();
      })
      .then((data) => {
        if (active && data.user) setUser(data.user);
      })
      .catch(() => {
        localStorage.removeItem(AUTH_TOKEN_KEY);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleGoogleCredential = async (credential) => {
    setAuthError("");
    try {
      const response = await fetch(`${API_URL}/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Google sign-in failed.");
      }
      localStorage.setItem(AUTH_TOKEN_KEY, data.token);
      setUser(data.user);
    } catch (error) {
      setAuthError(error.message || "Google sign-in failed.");
    }
  };

  const handleUpdateAvatar = async (nextAvatar) => {
    setAuthError("");
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!user || !token) {
      if (nextAvatar) {
        localStorage.setItem(GUEST_AVATAR_KEY, nextAvatar);
        setGuestAvatar(nextAvatar);
      } else {
        localStorage.removeItem(GUEST_AVATAR_KEY);
        setGuestAvatar("");
      }
      return;
    }

    const response = await fetch(`${API_URL}/auth/profile`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ custom_avatar: nextAvatar }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || "Could not update profile photo.");
    }
    setUser(data.user);
  };

  const handleSignOut = () => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    setUser(null);
    setAuthError("");
    window.google?.accounts?.id?.disableAutoSelect?.();
  };

  useEffect(() => {
    let active = true;
    let retryTimer = null;

    async function loadIndexStats(attempt = 1) {
      try {
        const response = await fetch(`${API_URL}/stats`);
        if (!response.ok) throw new Error("Index stats unavailable");
        const data = await response.json();
        if (!active) return;
        setStats(data);
        setStatsStatus("Live index");
      } catch {
        if (!active) return;
        if (attempt < 5) {
          setStatsStatus("Waking up server…");
          retryTimer = setTimeout(() => loadIndexStats(attempt + 1), 4000);
        } else {
          setStatsStatus("Index status unavailable");
        }
      }
    }
    loadIndexStats();
    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, []);

  const focusSearch = () => {
    searchInputRef.current?.focus();
  };

  const executeSearch = async (
    queryText,
    creatorFilter = activeFilter,
    limit = topK
  ) => {
    const trimmed = queryText.trim();
    if (!trimmed) return;

    setIsLoading(true);
    setStatus({
      type: "loading",
      message: "Looking through the playlist captions...",
    });
    setHasSearched(false);
    setSelectedSource(null);

    try {
      const response = await fetch(`${API_URL}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          statement: trimmed,
          top_k: limit,
          creator: creatorFilter !== "all" ? creatorFilter : null,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "The search request failed.");
      }

      setSources(data.sources || []);
      setAnswer(data.answer || "");
      setAppliedFilter(data.applied_filter || null);
      setHasSearched(true);
      setStatus({ type: "idle", message: "" });
    } catch (error) {
      setStatus({
        type: "error",
        message: error.message || "Could not connect to the search service.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleFilterChange = (nextFilter) => {
    setActiveFilter(nextFilter);
    if (statement.trim() && hasSearched) {
      executeSearch(statement, nextFilter, topK);
    }
  };

  const handleTopKChange = (nextTopK) => {
    setTopK(nextTopK);
    if (statement.trim() && hasSearched) {
      executeSearch(statement, activeFilter, nextTopK);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    executeSearch(statement);
  };

  const handleSelectSource = (source) => {
    const videoId = getVideoId(source);
    if (!videoId || !/^[\w-]{11}$/.test(videoId)) {
      setStatus({
        type: "error",
        message: "This result does not include a playable YouTube video.",
      });
      return;
    }
    setStatus({ type: "idle", message: "" });
    setSelectedSource(source);

    const playerEl = document.getElementById("video-player-section");
    if (playerEl && window.innerWidth < 1024) {
      playerEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  };

  const handleQuickSearch = (sampleQuery) => {
    setStatement(sampleQuery);
    focusSearch();
    executeSearch(sampleQuery);
  };

  return (
    <div id="top" className="min-h-screen bg-[#F0F1F4] text-[#111111]">
      <Navbar
        statement={statement}
        onStatementChange={setStatement}
        onSubmit={handleSubmit}
        isLoading={isLoading}
        inputRef={searchInputRef}
        user={user}
        guestAvatar={guestAvatar}
        onGoogleCredential={handleGoogleCredential}
        onUpdateAvatar={handleUpdateAvatar}
        onSignOut={handleSignOut}
        authError={authError}
      />

      <main className="mx-auto max-w-[1440px] px-4 pb-14 pt-6 sm:px-6">
        {/* YouTube Watch-Page Two-Column Layout */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_420px] xl:grid-cols-[minmax(0,1fr)_480px]">
          {/* Left Column: Dummy / Live Video Player + Video Details */}
          <VideoPlayerCard
            selectedSource={selectedSource}
            answer={answer}
            status={status}
            onPromptSearch={focusSearch}
          />

          {/* Right Column: Matched Results / Suggested Playlists */}
          <SearchResults
            hasSearched={hasSearched}
            sources={sources}
            answer={answer}
            selectedSource={selectedSource}
            onSelectSource={handleSelectSource}
            activeFilter={activeFilter}
            onFilterChange={handleFilterChange}
            topK={topK}
            onTopKChange={handleTopKChange}
            appliedFilter={appliedFilter}
            playlists={stats?.playlists || []}
            onQuickSearch={handleQuickSearch}
          />
        </div>

        {/* Live Indexed Library Stats */}
        <LibraryStats stats={stats} statusLabel={statsStatus} />
      </main>
    </div>
  );
}
