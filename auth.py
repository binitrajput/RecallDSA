"""Google ID token verification, HMAC JWT sessions, and SQLite user profile store."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import sqlite3
import time
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import urlopen

from dotenv import load_dotenv
from fastapi import Header, HTTPException


ROOT = Path(__file__).resolve().parent
USERS_DB_PATH = ROOT / "data" / "users.db"
TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7  # 7 days
MAX_AVATAR_LENGTH = 500_000


def _get_auth_secret() -> bytes:
    load_dotenv(ROOT / ".env")
    secret = os.getenv("AUTH_SECRET") or os.getenv("GROQ_API_KEY") or "recallconcepts-dev-secret-change-me"
    return secret.encode("utf-8")


def _get_db() -> sqlite3.Connection:
    USERS_DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(USERS_DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS users (
            user_id TEXT PRIMARY KEY,
            email TEXT NOT NULL,
            name TEXT NOT NULL,
            google_picture TEXT,
            custom_avatar TEXT,
            updated_at INTEGER NOT NULL
        )
        """
    )
    conn.commit()
    return conn


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(value: str) -> bytes:
    padding = "=" * (-len(value) % 4)
    return base64.urlsafe_b64decode(value + padding)


def create_session_token(user_id: str, email: str) -> str:
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}).encode("utf-8"))
    payload = _b64url_encode(
        json.dumps(
            {
                "sub": user_id,
                "email": email,
                "exp": int(time.time()) + TOKEN_TTL_SECONDS,
            }
        ).encode("utf-8")
    )
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = hmac.new(_get_auth_secret(), signing_input, hashlib.sha256).digest()
    return f"{header}.{payload}.{_b64url_encode(sig)}"


def verify_session_token(token: str) -> dict[str, Any]:
    parts = token.split(".")
    if len(parts) != 3:
        raise HTTPException(status_code=401, detail="Invalid session token.")
    header_b64, payload_b64, sig_b64 = parts
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    expected_sig = hmac.new(_get_auth_secret(), signing_input, hashlib.sha256).digest()
    try:
        actual_sig = _b64url_decode(sig_b64)
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Malformed session token.") from exc

    if not hmac.compare_digest(expected_sig, actual_sig):
        raise HTTPException(status_code=401, detail="Invalid session signature.")
    if int(payload.get("exp", 0)) < int(time.time()):
        raise HTTPException(status_code=401, detail="Session expired. Please sign in again.")
    return payload


def verify_google_id_token(credential: str) -> dict[str, Any]:
    """Verify Google ID token via Google's tokeninfo endpoint."""
    load_dotenv(ROOT / ".env")
    expected_client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    url = f"https://oauth2.googleapis.com/tokeninfo?{urlencode({'id_token': credential})}"
    try:
        with urlopen(url, timeout=10) as resp:
            info = json.loads(resp.read().decode("utf-8"))
    except (HTTPError, URLError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=401, detail="Could not verify Google sign-in token.") from exc

    if expected_client_id and info.get("aud") != expected_client_id:
        raise HTTPException(status_code=401, detail="Google token client ID mismatch.")
    if str(info.get("email_verified", "")).lower() != "true":
        raise HTTPException(status_code=401, detail="Google account email is not verified.")
    if not info.get("sub") or not info.get("email"):
        raise HTTPException(status_code=401, detail="Incomplete Google account profile.")
    return info


def upsert_google_user(info: dict[str, Any]) -> dict[str, Any]:
    user_id = str(info["sub"])
    email = str(info["email"])
    name = str(info.get("name") or email.split("@")[0])
    google_picture = str(info.get("picture") or "") or None
    now = int(time.time())

    conn = _get_db()
    try:
        conn.execute(
            """
            INSERT INTO users (user_id, email, name, google_picture, custom_avatar, updated_at)
            VALUES (?, ?, ?, ?, NULL, ?)
            ON CONFLICT(user_id) DO UPDATE SET
                email = excluded.email,
                name = excluded.name,
                google_picture = excluded.google_picture,
                updated_at = excluded.updated_at
            """,
            (user_id, email, name, google_picture, now),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone()
        return dict(row) if row else {}
    finally:
        conn.close()


def get_user_by_id(user_id: str) -> dict[str, Any] | None:
    conn = _get_db()
    try:
        row = conn.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone()
        return dict(row) if row else None
    finally:
        conn.close()


def update_user_avatar(user_id: str, custom_avatar: str | None) -> dict[str, Any]:
    if custom_avatar is not None:
        cleaned = custom_avatar.strip()
        if not cleaned:
            custom_avatar = None
        else:
            if len(cleaned) > MAX_AVATAR_LENGTH:
                raise HTTPException(status_code=400, detail="Avatar image is too large (max 500KB).")
            is_valid = cleaned.startswith(("https://", "http://", "data:image/"))
            if not is_valid:
                raise HTTPException(
                    status_code=400,
                    detail="Avatar must be an image URL (https://) or uploaded image.",
                )
            custom_avatar = cleaned

    conn = _get_db()
    try:
        conn.execute(
            "UPDATE users SET custom_avatar = ?, updated_at = ? WHERE user_id = ?",
            (custom_avatar, int(time.time()), user_id),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found.")
        return dict(row)
    finally:
        conn.close()


def get_current_user(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required.")
    token = authorization.removeprefix("Bearer ").strip()
    payload = verify_session_token(token)
    user = get_user_by_id(str(payload["sub"]))
    if not user:
        raise HTTPException(status_code=401, detail="User account not found.")
    return user
