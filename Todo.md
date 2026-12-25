# Reviseify — Product & AI/ML Roadmap (`todo.md`)

> Positioning: **"The Lichess of Cambridge A-Levels"** — 100% free core topical practice on recent papers (2016–2026), zero clutter, keyboard-first, scaling into real ML & Reinforcement Learning adaptive coaching.

---

## Phase 0 — Finish v1 Launch
- [x] Push core commits (`Google OAuth`, multi-subject catalog, `Admin NavRail`) to GitHub
- [x] Verify Render (`Server/`) deploys cleanly (`GET /questions/catalog` returns `200 OK`, no `x-powered-by: Express`)
- [x] Verify frontend deploys cleanly on Vercel and connects to Render (`VITE_API_URL` + `APP_URL`)
- [x] Configure Google OAuth credentials (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`) on Render
- [x] Review & approve initial uploaded drafts in `/admin/queue` (**284+ reviewed questions live**)
- [ ] Finish uploading remaining queued past papers (`AI Agent/batch_run.py`) and approve new drafts in `/admin/queue`
- [ ] Ship v1 to first cohort (30–50 students) and gather real attempt data

---

## Phase 1 — High-ROI Differentiators (Beat All 6 Competitors) ✅
- [x] **1-Click Mistake Bank & Redo Drill**
  - Backend: `GET /questions/mistakes` returning questions where the user's latest attempt scored `< 70%`
  - Frontend: "Retry mistakes" button on Dashboard & History (free — rivals charge £9.99/mo)
- [x] **Exam-Pace Coaching (`min/mark`)**
  - Backend: Track `totalTimeTaken` and per-topic `timeTaken` in `UserStats`
  - Frontend: Compare student's `min/mark` against official Cambridge target (~`1.46 min/mark`) and flag accurate-but-slow topics
- [x] **Empirical Difficulty ("A\* Killer Questions")**
  - Backend: Track `attemptCount` and `avgScorePct` on each `Question` (updated incrementally on `POST /attempts`)
  - Frontend: Auto-computed Easy / Medium / Hard badges + 1-click **"Hardest 20% (A\* Killer)"** filter in `TopicPicker`
- [x] **Instant Keyword Search + Printable Worksheet Mode**
  - MongoDB text index on `Question.text` + keyword search filter
  - Clean `@media print` printable worksheet export
- [x] **Bookmarks / Flag for Revision**
  - Star tricky questions (`B` shortcut) and filter bookmarked-only sessions

---

## Phase 2 — Caching & Speed (Performance Core)
- [ ] **Upstash Redis Caching** *(self-implemented)*
  - Cache-aside (`GET` / `SET EX` / `DEL`) on `GET /questions/catalog` and `GET /questions` with automatic invalidation on admin approve/edit/delete
- [ ] **Practice Image Speed**
  - Preload `questions[i + 1].content.url` while the student solves question `i`
  - Apply Cloudinary `f_auto,q_auto` transformations and `.lean()` on read-only Mongoose queries

---

## Phase 3 — Async Jobs, Content Expansion & Domain Cutover
- [ ] **BullMQ Background Workers**
  - Move email sending (verification/reset) and async PDF ingestion jobs onto BullMQ queues
- [ ] **Content Expansion**
  - Finish ingesting Business `9609` (P1–P4), Chemistry `9701` (P1/P2/P4), and Math `9709` (P3, M1, S1)
  - Add past papers for Physics `9702` (P1, P2, P4) and Computer Science `9618` (P1, P2)
- [ ] **Reviseify Domain & Logo Cutover**
  - Replace `BrandLogo.tsx` placeholder with final custom Reviseify logo
  - Point custom Reviseify domain to Vercel, update `APP_URL` on Render, update canonical/sitemap/robots URLs & Google OAuth origins

---

## Phase 4 — Data Foundation, AI Examiner & CS Paper 4 Online IDE
- [ ] **ML Telemetry & Feature Logging**
  - Enrich `Attempt` records with ML features: `marks`, `marksScored`, `timeTaken`, `targetTime`, `daysSinceLastTopicAttempt`, `attemptNumberOnQuestion`, `hintUsed`, `paper`, `code`
  - Build a clean Python dataset export pipeline (`AI Agent/ml/export_dataset.py`) producing anonymized student interaction trajectories for offline training & evaluation
- [ ] **Snap-to-Mark AI Examiner (Gemini Vision)**
  - Let students snap/upload a photo of their handwritten paper solution next to the official mark scheme
  - Gemini Vision grades step-by-step against the official MS crop and explains `M1 / A1 / B1 / FT` mark awards and where marks were lost
- [ ] **Computer Science (`9618`) Paper 4 Practical — In-Browser Online Compiler & LeetCode-Style Test Runner**
  - Add `9618` Paper 4 (Practical: Algorithms, Data Structures, OOP, File Handling, Recursion) to `syllabus.json` / `syllabus.py`
  - Extend `Question` schema with `questionType: "code"`, starter code templates (Python / Java / VB.NET), Cambridge `.txt` exam data files, and sample + hidden test cases (`stdin`, `expectedStdout`, `marks`)
  - Split-pane practice UI with Monaco code editor on the right, past-paper prompt + `.txt` data file viewer on the left, and live console output / test-case diff panel
  - Sandboxed execution engine (in-browser **Pyodide** for zero-cost instant Python runs + **Judge0 / Piston** containerized execution for Java & VB.NET with strict CPU, memory, and timeout limits) that mounts exam `.txt` files, verifies outputs against test cases, and auto-grades attempts
  - Admin starter-code, `.txt` data-file, and test-case builder in Add/Edit Question forms

---

## Phase 5 — Classical ML & Adaptive Teaching Engine (ML + RL)

> Goal: Move from simple "sort by lowest mastery %" to a genuine, data-driven **AI Tutor & Adaptive Curriculum Engine** trained on real student attempt trajectories collected in Phases 0–4.

### 5A. Classical ML — Skill Estimation, Knowledge Tracing & Forgetting Curves
- [ ] **Elo / Item Response Theory (IRT — 1PL/2PL)**
  - Jointly estimate each student's latent ability $\theta_{u,t}$ per topic and each question's true difficulty $b_q$ & discrimination $a_q$
  - Predict exact probability of scoring full marks before showing a question
- [ ] **Spaced Repetition / Memory Decay (FSRS)**
  - Model forgetting curves per student & topic so mastered topics resurface right before the student forgets them (weighted by their target `examSession` countdown)
- [ ] **Knowledge Tracing (BKT → Deep Knowledge Tracing / DKT)**
  - Start with **Bayesian Knowledge Tracing (BKT)** per topic, then train a PyTorch **DKT (GRU/Transformer)** sequence model predicting next-question performance from full attempt history

### 5B. Reinforcement Learning — Adaptive Question-Selection Policy
- [ ] **Step 1: Contextual Bandits (LinUCB / Thompson Sampling)** *(Production-ready online RL)*
  - **Context:** Student's current topic mastery vector, pace (`min/mark`), days until exam, recent streak/fatigue
  - **Action:** Choose next `(topic, difficulty_band)` question from unseen/mistake pool
  - **Reward:** Measured learning gain (improvement in mastery + pace on subsequent attempts, balanced in the student's Zone of Proximal Development)
- [ ] **Step 2: Offline RL / Policy Optimization (DQN / PPO / CQL)**
  - Build a student-simulator environment trained on real logged trajectories (using DKT/IRT as environment dynamics)
  - Train a **PPO / Offline RL (Conservative Q-Learning)** agent to maximize long-term exam readiness by `examSession` date
  - Evaluate offline (Importance Sampling / Doubly Robust estimators) against the baseline weakest-topic heuristic before A/B testing live
- [ ] **Step 3: Adaptive Teaching Loop (RL Policy + LLM Tutor)**
  - Combine the RL question selector with a Gemini-powered **Socratic Hint / Concept Explainer** that detects which prerequisite sub-skill caused a mistake and adapts the next question accordingly
  - Expose a lightweight Python FastAPI ML microservice (`POST /recommend-next`) called by `Server/` when building a student's daily drill
