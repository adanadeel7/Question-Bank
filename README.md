<div align="center">

# Question Bank

**Question-level topical practice for Cambridge A-Level (CAIE) students.**

[![Status](https://img.shields.io/badge/status-ready%20for%20deploy-blue)](#status)
[![Node](https://img.shields.io/badge/node-Express%205-339933?logo=node.js&logoColor=white)](#stack)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)](#stack)
[![React](https://img.shields.io/badge/React-Vite%20%2B%20Tailwind-61DAFB?logo=react&logoColor=black)](#stack)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209-47A248?logo=mongodb&logoColor=white)](#stack)
[![Python](https://img.shields.io/badge/AI%20Agent-PyMuPDF%20%2B%20Gemini-3776AB?logo=python&logoColor=white)](#stack)
[![License](https://img.shields.io/badge/license-ISC-lightgrey)](#)

</div>

---

Past papers exist as scattered, unstructured PDFs. Sites like PapaCambridge and GCE Guide are file libraries — download the whole paper and dig through it yourself. Question Bank breaks past papers down to the **question level**: pick a syllabus topic, get real exam questions, attempt them on paper, reveal the official marking scheme, and self-mark. Weak topics get tracked and surfaced for drilling.

## Contents

- [Status](#status)
- [v1 scope](#v1-scope)
- [Stack](#stack)
- [Architecture](#architecture)
- [Design notes](#design-notes)
- [Getting started](#getting-started)
- [Why](#why)

## Status

🚀 Feature-complete for v1 — ready for deployment.

| | Milestone |
|:---:|---|
| ✅ | Auth — JWT access tokens (in-memory) + `httpOnly` refresh token rotation with reuse detection, email verification + resend, password reset, per-route rate limiting |
| ✅ | Admin tools — manual add/edit/browse, multi-region canvas cropper, keyboard-driven Ingestion Review Queue (`/admin/queue`) |
| ✅ | AI Ingestion Agent — automated PDF rendering (`PyMuPDF`), Vision bounding-box detection & syllabus topic tagging (`Gemini` + `Pydantic`), multi-page vertical stitching (`Pillow`), and resumable batch upload |
| ✅ | Student app — public catalog landing & topic browser, onboarding, weakest-topic drills, topic/year/session/variant picker, practice view with marking scheme reveal & self-marking, mastery progress, 3-day history, and profile settings |
| 🔵 | **Deploy** ← current |

## v1 scope

Cambridge A-Level Mathematics (`9709`, Paper 1) across 8 syllabus topics, built for a real cohort (30–50 students) during a mock exam period — deliberately focused rather than trying to cover every subject or feature on day one.

> **Not in v1:** streaks, XP, leaderboards, worksheet PDFs, community solutions, comments, OCR search, notifications, Google OAuth, multiple subjects, payments.

## Stack

| Layer | Choice |
|---|---|
| Backend (`Server/`) | Node + Express 5 + TypeScript + Zod |
| Database | MongoDB + Mongoose (Atlas) |
| Images | Cloudinary (image-only, magic-byte & size validated) |
| Frontend (`Client/`) | React + Vite + TypeScript + Tailwind CSS |
| AI Ingestion (`AI Agent/`) | Python + PyMuPDF + Google GenAI (`gemini-3.5-flash-lite`) + Pydantic + Pillow |
| Deploy (target) | Railway/Render (API) + Vercel (Client) + Cloudflare CDN |

## Architecture

- **`Server/`** — Express 5 REST API with `protect` / `requireAdmin` guards, Zod request validation, security headers, `trust proxy` rate limiting, and global error handling. Students only ever see `state: "reviewed"` questions; newly ingested questions land as `state: "tagged"` drafts until approved.
- **`Client/`** — React + Vite SPA with automatic `401` token refresh, live public catalog stats (`GET /questions/catalog`), student practice/stats/history views, and admin review/editing tools.
- **`AI Agent/`** — 4-step Python pipeline (`step1_render.py` → `step2_detect.py` → `step3_crop.py` → `step4_upload.py`, orchestrated via `run_agent.py` and `batch_run.py`) with per-page checkpointing, free-tier rate limiting, and deduplicated batch uploads.

## Design notes

- **Questions, not papers, are the core entity.** Topical practice, weakest-topic drills, and filtered sessions are all queries over the same question bank.
- **Questions are cropped images + extracted text.** Images preserve diagrams and equations cleanly; text sits alongside for future search and tagging.
- **Topics come from a hardcoded syllabus enum**, never free-text, enforced identically in Mongoose, Zod, TypeScript, and the AI Agent's Pydantic schema.
- **`attempts` are append-only**; `UserStats` is updated incrementally via `$inc` so dashboards never aggregate raw attempts on read. `History` uses a 3-day MongoDB TTL index.
- **Human-in-the-loop publishing.** The AI agent uploads drafts as `state: "tagged"`, and only questions approved in `/admin/queue` (`state: "reviewed"`) become visible to students.

## Getting started

### 1. Backend (`Server/`)

```bash
cd Server
npm install
npm run dev      # tsx watch src/server.ts
```

```bash
npm run build    # tsc
npm run start    # node dist/server.js
```

### 2. Frontend (`Client/`)

```bash
cd Client
npm install
npm run dev      # Vite dev server
```

```bash
npm run build    # tsc -b && vite build
```

### 3. AI Ingestion Agent (`AI Agent/`)

```powershell
cd "AI Agent"
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
copy .env.example .env   # add GEMINI_API_KEY, API_URL, ADMIN_EMAIL, ADMIN_PASSWORD
```

Run on a single paper pair or an entire folder of Cambridge PDFs (e.g. `9709_s26_qp_11.pdf` + `9709_s26_ms_11.pdf`):

```powershell
# Single paper pair
.\.venv\Scripts\python.exe run_agent.py sample_papers/9709_s26_qp_11.pdf --ms sample_papers/9709_s26_ms_11.pdf --upload

# Batch process a whole folder (automatically skips already-uploaded papers)
.\.venv\Scripts\python.exe batch_run.py sample_papers
```

## Why

Built to learn backend architecture, system design, and applied AI engineering properly — TypeScript, Express security, MongoDB modeling, vision-LLM document extraction, and deployment — by shipping something real to actual students, not a tutorial project.
