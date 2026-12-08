# RecallConcepts

**Ask in English or Hinglish. Jump to the exact second a concept is explained.**

RecallConcepts is a timestamped Video RAG (Retrieval-Augmented Generation) application for searching indexed YouTube playlists—such as **Striver’s A2Z DSA** and **Padho with Pratyush**—using semantic vector search, exact-phrase matching, and strict creator/playlist pre-filtering.

---

## ✨ Features

- **English & Hinglish Search:** Powered by `intfloat/multilingual-e5-small` embeddings in Qdrant so queries like *"binary search kaise kaam karta hai?"* work out of the box.
- **Strict Creator & Playlist Pre-Filtering:**
  - Filter via UI chips (`All`, `Striver`, `Padho with Pratyush`) **or** natural language (e.g., *"median of two sorted array from Striver"*).
  - Enforced at the Qdrant vector-index level (`KEYWORD` payload index on `playlist_ids`) and in the exact-phrase fallback so results never leak from other creators.
- **YouTube Watch-Page UI:**
  - Sticky top search bar with instant clear & submit.
  - 16:9 embedded player (`youtube-nocookie.com`) that jumps directly to the matched `start_seconds` timestamp.
  - Muted hover-intent (`300ms`) inline video previews on matched result cards.
  - User-configurable **Top K** (`3`, `5`, `8`, `10`) results selector.
- **Grounded AI Summaries:** Uses Groq (`openai/gpt-oss-120b`) with a scope gate and citation-backed answers grounded strictly in retrieved captions.
- **Live Library Coverage (`/stats`):** Displays total indexed videos, caption passages, and per-playlist progress bars.
- **Resilient Playlist Collector:** Paced YouTube caption ingestion with per-video progress tracking (`playlist_progress.json`) and an automatic rate-limit cooldown circuit breaker.

---

## 🏗️ Architecture

```text
React + Vite + Tailwind UI
   │
   ├── GET /stats ──▶ FastAPI (30s TTL cache) ──▶ Qdrant + playlist_progress.json
   │
   └── POST /ask  ──▶ Query & Creator Filter Resolver (rag_prj.py)
                         │
                         ├── Qdrant Vector Search (Pre-filtered by playlist_ids)
                         ├── Exact Bigram Phrase Fallback (Scoped by playlist_ids)
                         │
                         ▼
                      Groq LLM (Grounded Summary) ──▶ Answer + Timestamped Sources
```

---

## 🚀 Quick Start

### Requirements

- **Python 3.11+** and [uv](https://docs.astral.sh/uv/)
- **Node.js 18+** and `npm`
- A **Groq API key**

### 1. Install Backend Dependencies & Configure `.env`

From the repository root:

```bash
uv sync
```

Create a `.env` file in the repository root:

```dotenv
GROQ_API_KEY=your_groq_api_key
QDRANT_MODE=local
```

> By default, Qdrant stores data locally under `data/qdrant`. Keep API keys in `.env` and never expose them in frontend environment variables.

### 2. Build the Vector Index

`knowledge.json` contains pre-chunked playlist transcripts. Index them into Qdrant (including the `playlist_ids` payload index):

```bash
uv run python create_vector_db.py
```

- The first run downloads `intfloat/multilingual-e5-small` via FastEmbed and creates the collection.
- Subsequent runs index only missing chunks and sync playlist memberships.
- Use `--rebuild` to recreate the collection from scratch.

### 3. Start the Backend API

```bash
uv run uvicorn api:app --reload --port 8000
```

- API base URL: `http://127.0.0.1:8000`
- Interactive Swagger docs: `http://127.0.0.1:8000/docs`

### 4. Start the Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## ➕ Adding Another YouTube Playlist

Collect captions from a public YouTube playlist in paced batches, then update Qdrant:

```bash
uv run python create_knowledge.py "https://www.youtube.com/playlist?list=YOUR_PLAYLIST_ID" --max-new-videos 5
uv run python create_vector_db.py
```

- Already-indexed videos are skipped automatically; progress is persisted in `playlist_progress.json`.
- If YouTube returns HTTP `429` (rate limit), the collector stops safely and records a cooldown in `playlist_progress.json`.

---

## 📡 API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Health check (`{"status": "ok"}`) |
| `GET` | `/stats` | Live Qdrant counts (`indexed_videos`, `indexed_chunks`) and per-playlist coverage |
| `POST` | `/ask` | Body: `{ "statement": str, "top_k": 1..10, "playlist_ids"?: str[], "creator"?: str }` |

---

## 🛠️ Tech Stack

- **Frontend:** React, Vite 6, Tailwind CSS v4, Lucide Icons
- **Backend:** FastAPI, Pydantic, Uvicorn
- **Retrieval & Embeddings:** Qdrant, FastEmbed (`intfloat/multilingual-e5-small`)
- **LLM:** Groq (`openai/gpt-oss-120b`)
- **Ingestion:** `yt-dlp`, `youtube-transcript-api`

---

## 🚢 Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for deploying the API on **Render**, the frontend on **Vercel** (`frontend/vercel.json`), and vectors on **Qdrant Cloud**.
