<div align="center">

# Question Bank

**Question-level topical practice for Cambridge A-Level (CAIE) students.**

[![Status](https://img.shields.io/badge/status-v1%20%2B%20Phase%201%20complete-brightgreen)](#status)
[![Node](https://img.shields.io/badge/node-Express%205-339933?logo=node.js&logoColor=white)](#stack)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)](#stack)
[![React](https://img.shields.io/badge/React-Vite%20%2B%20Tailwind-61DAFB?logo=react&logoColor=black)](#stack)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209-47A248?logo=mongodb&logoColor=white)](#stack)
[![Python](https://img.shields.io/badge/AI%20Agent-PyMuPDF%20%2B%20Gemini-3776AB?logo=python&logoColor=white)](#stack)
[![License](https://img.shields.io/badge/license-ISC-lightgrey)](#)

</div>

---

Past papers exist as scattered, unstructured PDFs. Sites like PapaCambridge and GCE Guide are file libraries — download the whole paper and dig through it yourself. Question Bank breaks past papers down to the **question level**: pick a syllabus topic, get real exam questions, attempt them on paper (or auto-graded MCQs), reveal the official marking scheme, and self-mark. Weak topics, mistakes, and exam pace get tracked and surfaced for drilling.

## Contents

- [Status](#status)
- [Subjects & components](#subjects--components)
- [Key features](#key-features)
- [Stack](#stack)
- [Architecture](#architecture)
- [Design notes](#design-notes)
- [Getting started](#getting-started)
- [Deployment](#deployment)
- [Why](#why)

## Status

🚀 Deployed (`Render` + `Vercel`) with **5 Cambridge A-Level subjects**, full **Admin analytics & user management**, **server-enforced subject access control**, and **Phase 1 student differentiators** complete.

| | Milestone |
|:---:|---|
| ✅ | **Auth & Access Control** — JWT access tokens (in-memory) + `httpOnly` refresh token rotation with reuse detection, **Google OAuth 2.0** (CSRF `state` cookie), email verification + resend, password reset, per-route rate limiting, and **server-enforced subject locking** (students pick subjects at onboarding and request admin approval for additional subjects) |
| ✅ | **Multi-Subject & MCQ Support** — 5 subjects across 16 components (including Paper 1 auto-graded MCQs for Physics `9702` & Chemistry `9701`), synced across `Server/`, `Client/`, and `AI Agent/` |
| ✅ | **Student Practice & Phase 1 Features** — 1-click **Mistake Bank & Redo Drill**, **Exam-Pace Coaching** (`min/mark` vs Cambridge target), **Empirical Difficulty ("A\* Killer" filter)**, **Bookmarks** (`B` shortcut), **Keyword Search**, **Printable Worksheet Mode** (`@media print`), **Student Progress & Topic Mastery Graphs**, full-screen image lightbox, and score feedback micro-animations |
| ✅ | **Admin Portal & Analytics** — All-subjects coverage dashboard, **30-day solved-questions & per-subject charts**, **User Management (`/admin/users`)** with search/role/verify/delete and **Subject Access Request approval queue**, subject-filtered keyboard-driven Ingestion Review Queue (`/admin/queue`), and paginated question browser |
| ✅ | **AI Ingestion Agent** — Automated PDF rendering (`PyMuPDF`), Vision bounding-box detection & syllabus topic tagging (`Gemini` + `Pydantic`), deterministic 0-API-call MCQ answer-key parser (`mcq_parser.py`), multi-page vertical stitching (`Pillow`), and resumable subject-filtered batch upload (`batch_run.py --code <subject>`) |
| ⬜ | **Phase 2 — Performance & Infrastructure** — Upstash Redis caching, image preloading, Cloudinary `f_auto,q_auto`, BullMQ workers |
| ⬜ | **Phase 3 — Adaptive Teaching Engine (ML + RL)** — IRT/Elo skill estimation, FSRS forgetting curves, Knowledge Tracing (BKT/DKT), Contextual Bandits / Offline RL question selector, and Snap-to-Mark AI Examiner (see [todo.md](todo.md)) |

## Subjects & components

| Subject | Code | Components |
|---|---|---|
| Mathematics | `9709` | Paper 1 (Pure 1), Paper 3 (Pure 3), Paper 4 (Mechanics), Paper 5 (Stats 1) |
| Physics | `9702` | Paper 1 (AS MCQ), Paper 2 (AS Structured), Paper 4 (A-Level Structured) |
| Chemistry | `9701` | Paper 1 (AS MCQ), Paper 2 (AS Structured), Paper 4 (A-Level Structured) |
| Computer Science | `9618` | Paper 1 (Theory Fundamentals), Paper 2 (Problem-solving & Programming) |
| Business | `9609` | Paper 1 (AS Concepts 1), Paper 2 (AS Data Response), Paper 3 (A-Level Decision-Making), Paper 4 (A-Level Strategy) |

## Key features

### Student App
- **Subject-Scoped Practice:** Students access the subjects chosen during onboarding and can submit access requests for additional subjects in **Settings → Subjects**.
- **Weakest-Topic Drills & 1-Click Mistake Bank:** Dashboard surfaces the weakest syllabus topic in the selected paper plus a 1-click **Retry mistakes** drill (`GET /questions/mistakes` for questions where the latest attempt scored `< 70%`).
- **Session Builder (`TopicPicker`):** Filter by subject, paper, syllabus topics, year range, exam series, variant, **keyword search**, **empirical difficulty** (`Easy`, `Medium`, `Hard`, `Hardest 20% A* Killer`), unseen-only, or **bookmarked-only** — or export a clean **Printable Worksheet**.
- **Keyboard-First Practice Session:** Supports both structured paper self-marking (`Enter`, `0–9`, `→`) and auto-graded MCQs (`A–D`), full-screen image lightbox (`F`), bookmarks (`B`), and subtle full-mark / low-mark feedback animations.
- **Progress & Exam-Pace Coaching:** 14-day daily solved chart, topic mastery bar graph with a 70% target line, and `min/mark` pace tracking against Cambridge exam targets (`≤ 1.46 min/mark`).

### Admin Portal (`/admin`)
- **Overview (`/admin`):** All-subjects coverage table (per-paper live vs. in-review counts, student interest), 7d/14d/30d solved-questions chart, solved-by-subject breakdown, and pending subject request alerts.
- **User Management (`/admin/users`):** Pending subject access request approval queue (`Approve` / `Reject`), searchable & filterable user directory with attempt/accuracy stats, manual email verification, role management, and deletion (with self-protection guards and audit logs).
- **Ingestion Queue (`/admin/queue`) & Question Browser (`/admin/questions/all`):** Subject/paper/topic/state filters, server-side pagination, keyboard-driven review (`A` approve, `E` edit, `S` skip), and multi-region image cropper.

## Stack

| Layer | Choice |
|---|---|
| Backend (`Server/`) | Node + Express 5 + TypeScript + Zod |
| Database | MongoDB + Mongoose 9 (Atlas) |
| Images | Cloudinary (image-only, magic-byte & 5 MB size validated) |
| Frontend (`Client/`) | React + Vite + TypeScript + Tailwind CSS (Light & Dark mode) |
| AI Ingestion (`AI Agent/`) | Python + PyMuPDF + Google GenAI (`gemini-3.5-flash-lite`) + Pydantic + Pillow |
| Deploy | Render (`Server/`) + Vercel / Netlify (`Client/`) |

## Architecture

- **`Server/`** — Express 5 REST API with `protect` / `requireAdmin` guards, server-side subject access enforcement, Zod request validation, security headers, `trust proxy` rate limiting, Google OAuth 2.0, MongoDB transactions for attempt/stats/difficulty updates, and global error handling. Students only ever see `state: "reviewed"` questions; newly ingested questions land as `state: "tagged"` drafts until approved.
- **`Client/`** — React + Vite SPA with automatic `401` token refresh, live public catalog stats (`GET /questions/catalog`), student practice/progress/history/settings views, and full admin review/user/analytics tools.
- **`AI Agent/`** — 4-step Python pipeline (`step1_render.py` → `step2_detect.py` → `step3_crop.py` → `step4_upload.py`, plus `mcq_parser.py`, orchestrated via `run_agent.py` and `batch_run.py`) with per-page checkpointing, free-tier rate limiting, MS intro-page skipping, and deduplicated batch uploads (`output/uploaded_papers.json`).

## Design notes

- **Questions, not papers, are the core entity.** Topical practice, weakest-topic drills, mistake banks, keyword search, and difficulty filters are all queries over the same question bank.
- **Questions are cropped images + extracted text.** Images preserve diagrams and equations cleanly; text sits alongside for keyword search and syllabus tagging.
- **Shared syllabus catalog** (`Server/src/config/syllabus.json`, `Client/src/lib/syllabus.json`, `AI Agent/syllabus.py` — kept in sync via `scripts/sync-syllabus.mjs`) enforced identically across Mongoose, Zod, TypeScript, and Pydantic.
- **Incremental stats & empirical difficulty.** `Attempt` records are append-only; `UserStats` (marks + `timeTaken`) and `Question` (`attemptCount` + `avgScorePct`) update incrementally inside `recordAttempt`.
- **Human-in-the-loop publishing.** The AI agent uploads drafts as `state: "tagged"`, and only questions approved in `/admin/queue` (`state: "reviewed"`) become visible to students.

## Getting started

### 1. Backend (`Server/`)

```bash
cd Server
cp .env.example .env   # fill in MongoDB, JWT, Cloudinary, SMTP, APP_URL, and optional Google OAuth keys
npm install
npm run dev            # tsx watch src/server.ts
```

```bash
npm run build          # tsc
npm run start          # node dist/server.js
```

### 2. Frontend (`Client/`)

```bash
cd Client
cp .env.example .env   # set VITE_API_URL=http://localhost:8000
npm install
npm run dev            # Vite dev server
```

```bash
npm run build          # tsc -b && vite build
```

### 3. AI Ingestion Agent (`AI Agent/`)

```powershell
cd "AI Agent"
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
copy .env.example .env   # add GEMINI_API_KEY, API_URL, ADMIN_EMAIL, ADMIN_PASSWORD
```

Run on a single paper pair, an entire folder, or a specific subject code:

```powershell
# Single paper pair
.\.venv\Scripts\python.exe run_agent.py sample_papers/9709_s26_qp_11.pdf --ms sample_papers/9709_s26_ms_11.pdf --upload

# Batch process a whole folder (automatically skips already-uploaded papers)
.\.venv\Scripts\python.exe batch_run.py sample_papers

# Batch process only one subject (e.g. 9609 Business or 9701 Chemistry)
.\.venv\Scripts\python.exe batch_run.py --code 9609
```

## Deployment

- **Backend (`Server/`):** Deploy on Render using [render.yaml](render.yaml) (`rootDir: Server`, build command `npm ci && npm run build`, start command `npm start`, health check `/health`). Set `APP_URL` to your `https://` frontend URL (no trailing slash — validated at startup in production) and configure environment variables from [Server/.env.example](Server/.env.example).
- **Frontend (`Client/`):** Deploy on Vercel or Netlify with `rootDir: Client`, build command `npm run build`, publish directory `dist`, and `VITE_API_URL` pointing to your Render backend. SPA client-side routing is preconfigured via [Client/vercel.json](Client/vercel.json) and [Client/public/_redirects](Client/public/_redirects).

## Why

Built to learn backend architecture, system design, and applied AI engineering properly — TypeScript, Express security, OAuth, MongoDB modeling, vision-LLM document extraction, and deployment — by shipping something real to actual students, not a tutorial project.
