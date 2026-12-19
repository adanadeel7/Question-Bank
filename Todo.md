# Question Bank — Product & AI/ML Roadmap (`todo.md`)

> Positioning: **"The Lichess of Cambridge A-Levels"** — 100% free core topical practice on recent papers (2020–2026), zero clutter, keyboard-first, backed by real ML & Reinforcement Learning adaptive coaching.

---

## Phase 0 — Finish v1 Launch (Immediate)
- [x] Push latest commits (`Google OAuth`, `4 subjects / 10 components`, `Admin NavRail`) to GitHub
- [x] Verify Render (`Server/`) deploys cleanly (`GET /questions/catalog` returns `200 OK`, no `x-powered-by: Express`)
- [x] Verify frontend (`https://questionbank.adancodes.dev` on Vercel) deploys cleanly and connects to Render (`VITE_API_URL` + `APP_URL`)
- [x] Configure Google OAuth credentials (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`) on Render (**verified 302 redirect to Google OAuth!**)
- [ ] Finish running `AI Agent/batch_run.py` on the remaining 7 Math `9709` Paper 1 past papers (30/37 already uploaded!)
- [x] Review & approve uploaded drafts in `/admin/queue` (**284 reviewed questions live in production!**)
- [ ] Ship v1 to first cohort (30–50 students) and gather real attempt data

---

## Phase 1 — High-ROI Differentiators (Beat All 6 Competitors)
- [x] **1-Click Mistake Bank & Redo Drill**
  - Backend: `GET /questions/mistakes` returning questions where the user's latest attempt scored `< 70%`
  - Frontend: "Retry my mistakes" button on Dashboard & History (free — rivals charge £9.99/mo)
- [x] **Exam-Pace Coaching (`min/mark`)**
  - Backend: Track `totalTimeTaken` and per-topic `timeTaken` in `UserStats`
  - Frontend: Compare student's `min/mark` against official Cambridge target (~`1.46 min/mark` on 9709 P1) and flag topics where accuracy is high but speed is too slow
- [x] **Empirical Difficulty ("A* Killer Questions")**
  - Backend: Track `attemptCount` and `avgScorePct` on each `Question` (updated incrementally on `POST /attempts`)
  - Frontend: Auto-computed Easy / Medium / Hard badges + 1-click **"Hardest 20% (A* Killer)"** filter in `TopicPicker`
- [x] **Instant Keyword Search + Printable Worksheet Mode**
  - Add MongoDB text index on `Question.text` for fast search across all past papers
  - Add clean `@media print` / printable worksheet export (question pack + separate mark scheme)
- [x] **Bookmarks / Flag for Revision**
  - Allow students to star tricky questions and drill their bookmarked list before exams

---

## Phase 2 — Performance & Infrastructure Upgrades
- [ ] **Upstash Redis Caching** (self-implemented!)
  - Cache-aside (`GET` / `SET EX` / `DEL`) on `GET /questions/catalog` and `GET /questions` with automatic invalidation on admin approve/edit/delete
- [ ] **Practice Image Speed**
  - Preload `questions[i + 1].content.url` while the student solves question `i`
  - Apply Cloudinary `f_auto,q_auto` transformations and `.lean()` on read-only Mongoose queries
- [ ] **BullMQ Background Workers**
  - Move email sending and async PDF ingestion jobs onto BullMQ queues
- [ ] **Content Expansion**
  - Ingest past papers for Math `9709` (P3, M1, S1), Physics `9702` (P2, P4), Chemistry `9701` (P2, P4), and Computer Science `9618` (P1, P2)

---

## Phase 3 — Adaptive Teaching Engine (Machine Learning + Reinforcement Learning)

> Goal: Move from simple "sort by lowest mastery %" to a genuine, data-driven **AI Tutor & Adaptive Curriculum Engine** trained on real student attempt trajectories.

### 3A. ML Telemetry & Feature Logging (Data Foundation)
- [ ] Enrich `Attempt` records with ML features: `marks`, `marksScored`, `timeTaken`, `targetTime`, `daysSinceLastTopicAttempt`, `attemptNumberOnQuestion`, `hintUsed`, `paper`, `code`
- [ ] Build a clean Python dataset export pipeline (`AI Agent/ml/export_dataset.py`) producing anonymized student interaction trajectories for offline training & evaluation

### 3B. Classical ML — Skill Estimation, Knowledge Tracing & Forgetting Curves
- [ ] **Elo / Item Response Theory (IRT — 1PL/2PL)**
  - Jointly estimate each student's latent ability $\theta_{u,t}$ per topic and each question's true difficulty $b_q$ & discrimination $a_q$
  - Predict exact probability of scoring full marks before showing a question
- [ ] **Spaced Repetition / Memory Decay (FSRS)**
  - Model forgetting curves per student & topic so mastered topics resurface right before the student forgets them (especially weighted by their target `examSession` countdown!)
- [ ] **Knowledge Tracing (BKT → Deep Knowledge Tracing / DKT)**
  - Start with **Bayesian Knowledge Tracing (BKT)** per topic, then train a PyTorch **DKT (GRU/Transformer)** sequence model predicting next-question performance from full attempt history

### 3C. Reinforcement Learning — Adaptive Question-Selection Policy
- [ ] **Step 1: Contextual Bandits (LinUCB / Thompson Sampling)** *(Production-ready online RL)*
  - **Context:** Student's current topic mastery vector, pace (`min/mark`), days until exam, recent streak/fatigue
  - **Action:** Choose next `(topic, difficulty_band)` question from unseen/mistake pool
  - **Reward:** Measured learning gain (improvement in mastery + pace on subsequent attempts, balancing challenge in the student's Zone of Proximal Development — not too easy, not frustratingly hard)
- [ ] **Step 2: Offline RL / Policy Optimization (DQN / PPO / CQL)**
  - Build a student-simulator environment trained on real logged trajectories (using DKT/IRT as the environment dynamics model)
  - Train a **PPO / Offline RL (Conservative Q-Learning)** agent to maximize long-term exam readiness by `examSession` date
  - Evaluate offline (Importance Sampling / Doubly Robust estimators) against the baseline weakest-topic heuristic before A/B testing live
- [ ] **Step 3: Adaptive Teaching Loop (RL Policy + LLM Tutor)**
  - Combine the RL question selector with a Gemini-powered **Socratic Hint / Concept Explainer** that detects *which prerequisite sub-skill* caused a mistake and adapts the next question accordingly
  - Expose a lightweight Python FastAPI ML microservice (`POST /recommend-next`) called by `Server/` when building a student's daily drill
- [ ] **Snap-to-Mark AI Examiner (Gemini Vision)** *(moved from Phase 1)*
  - Let students snap/upload a photo of their handwritten paper solution next to the official mark scheme
  - Gemini Vision grades step-by-step against the official MS crop and explains `M1 / A1 / B1 / FT` mark awards and where marks were lost



