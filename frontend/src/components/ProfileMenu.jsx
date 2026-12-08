import { useEffect, useRef, useState } from "react";
import { Camera, Link2, LogOut, RotateCcw, User } from "lucide-react";

const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim();

function resizeImageToDataUrl(file, maxSize = 160) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = maxSize;
        canvas.height = maxSize;
        const ctx = canvas.getContext("2d");
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, maxSize, maxSize);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => reject(new Error("Could not load selected image."));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error("Could not read selected file."));
    reader.readAsDataURL(file);
  });
}

export function ProfileMenu({
  user,
  guestAvatar,
  onGoogleCredential,
  onUpdateAvatar,
  onSignOut,
  authError,
}) {
  const [open, setOpen] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [localError, setLocalError] = useState("");
  const [imgFailed, setImgFailed] = useState(false);
  const menuRef = useRef(null);
  const fileInputRef = useRef(null);
  const googleBtnRef = useRef(null);

  const activeAvatar = user
    ? user.custom_avatar || user.google_picture || null
    : guestAvatar || null;

  useEffect(() => {
    setImgFailed(false);
  }, [activeAvatar]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    if (!open || user || !GOOGLE_CLIENT_ID || !googleBtnRef.current) return;
    if (!window.google?.accounts?.id) return;

    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: (response) => {
        if (response?.credential) {
          onGoogleCredential?.(response.credential);
          setOpen(false);
        }
      },
    });
    googleBtnRef.current.innerHTML = "";
    window.google.accounts.id.renderButton(googleBtnRef.current, {
      theme: "outline",
      size: "large",
      width: 248,
      text: "continue_with",
      shape: "pill",
    });
  }, [open, user, onGoogleCredential]);

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setLocalError("");
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      await onUpdateAvatar?.(dataUrl);
    } catch (err) {
      setLocalError(err.message || "Failed to update avatar.");
    }
  };

  const handleUrlSubmit = async (event) => {
    event.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    setLocalError("");
    try {
      await onUpdateAvatar?.(trimmed);
      setUrlInput("");
    } catch (err) {
      setLocalError(err.message || "Invalid image URL.");
    }
  };

  return (
    <div ref={menuRef} className="relative flex items-center gap-2.5">
      {!user && (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="hidden items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111111] transition-colors hover:bg-gray-100 cursor-pointer sm:inline-flex"
        >
          <span>Sign in</span>
        </button>
      )}

      {/* Profile Avatar Trigger (Default Neutral User Icon, NOT RecallConcepts logo) */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={user ? `${user.name} profile menu` : "Profile and sign in"}
        aria-expanded={open}
        className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gray-200 bg-gray-100 text-gray-600 transition-colors hover:bg-gray-200 cursor-pointer"
      >
        {activeAvatar && !imgFailed ? (
          <img
            src={activeAvatar}
            alt={user ? `${user.name} avatar` : "Profile avatar"}
            onError={() => setImgFailed(true)}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        ) : (
          <User className="h-4.5 w-4.5" aria-hidden="true" />
        )}
      </button>

      {/* Dropdown Popover */}
      {open && (
        <div className="absolute right-0 top-12 z-50 w-72 rounded-2xl border border-gray-200 bg-white p-4 shadow-lg">
          {/* Header: Current Profile */}
          <div className="flex items-center gap-3 border-b border-gray-200 pb-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gray-200 bg-gray-100 text-gray-600">
              {activeAvatar && !imgFailed ? (
                <img
                  src={activeAvatar}
                  alt="Current profile avatar"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <User className="h-5 w-5" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-[#111111]">
                {user ? user.name : "Guest Profile"}
              </p>
              <p className="truncate text-xs text-[#6B7280]">
                {user ? user.email : "Sign in with Google to sync"}
              </p>
            </div>
          </div>

          {/* Google Sign-In Section (when logged out) */}
          {!user && (
            <div className="mt-3 border-b border-gray-200 pb-3">
              {GOOGLE_CLIENT_ID ? (
                <div ref={googleBtnRef} className="flex justify-center" />
              ) : (
                <p className="rounded-xl border border-gray-200 bg-gray-50 p-2.5 text-[11px] leading-relaxed text-[#6B7280]">
                  Add{" "}
                  <code className="font-mono text-[#111111]">
                    VITE_GOOGLE_CLIENT_ID
                  </code>{" "}
                  in <code className="font-mono text-[#111111]">frontend/.env</code>{" "}
                  to enable Google Sign-In.
                </p>
              )}
            </div>
          )}

          {/* Customize Profile Avatar */}
          <div className="mt-3 space-y-2.5">
            <p className="text-[11px] font-bold tracking-wider text-[#6B7280] uppercase">
              Profile Photo
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-semibold text-[#111111] transition-colors hover:bg-gray-100 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Upload photo</span>
              </button>

              {((user && user.custom_avatar) || (!user && guestAvatar)) && (
                <button
                  type="button"
                  onClick={() => onUpdateAvatar?.(null)}
                  title={user ? "Reset to Google photo" : "Reset to default icon"}
                  className="flex items-center justify-center gap-1 rounded-xl border border-gray-200 bg-white px-2.5 py-2 text-xs font-semibold text-[#6B7280] transition-colors hover:bg-gray-100 hover:text-[#111111] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            <form onSubmit={handleUrlSubmit} className="flex gap-1.5">
              <div className="flex flex-1 items-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 px-2.5 py-1.5 focus-within:border-gray-400 focus-within:bg-white">
                <Link2 className="h-3.5 w-3.5 shrink-0 text-[#6B7280]" aria-hidden="true" />
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Paste image URL..."
                  className="w-full bg-transparent text-xs text-[#111111] placeholder-[#6B7280] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-[#111111] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-neutral-800 cursor-pointer"
              >
                Set
              </button>
            </form>

            {(localError || authError) && (
              <p className="text-[11px] font-medium text-[#CC0000]">
                {localError || authError}
              </p>
            )}
          </div>

          {/* Sign Out */}
          {user && (
            <button
              type="button"
              onClick={() => {
                onSignOut?.();
                setOpen(false);
              }}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-[#111111] transition-colors hover:bg-gray-100 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
