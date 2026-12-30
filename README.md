# Vanguard 11+

**Vanguard 11+** is an adaptive, playful **Warwickshire & West Midlands GL Assessment 11+** personal tutoring web app built for Year 5 learners and their parents. It blends authentic exam-hall technique with a hand-drawn sketchbook aesthetic, gentle study sound effects, and earnable mini-game breaks—while keeping the PIN-protected Parent View calm, clear, and focused on syllabus readiness.

---

## Warwickshire GL Assessment 11+ Blueprint

Vanguard 11+ models the official Warwickshire / West Midlands GL Assessment weighting across **48 curriculum skills**:

| Exam Pillar | Official Weight | Covered Domains |
| :--- | :---: | :--- |
| **Verbal** | **50%** | English Comprehension, Spelling, Punctuation & Grammar (**28%**) + Verbal Reasoning (**22%**) |
| **Mathematics** | **25%** | KS2 Arithmetic, Fractions/Ratios, Word Problems, Data, Geometry & Algebra |
| **Non-Verbal & Spatial** | **25%** | 2D Matrices, Series, Analogies, Codes, Hidden Shapes, Cube Nets & 3D Rotations |

---

## Key Features

### Student Sketchbook Workspace
- **Interactive Getting Started Guide (`driver.js`)**: A spotlight walkthrough that welcomes first-time learners and can be replayed anytime from the sidebar or Home screen.
- **Today's Study Plan**: Automatically picks the best next **2-minute Tutor Lesson** (3-step method, GL trap warning, pace tip, and interactive worked example), a **balanced 50/25/25 daily practice set** (or Fix-It retries), and a **4-Section GL Mini-Paper**.
- **Warwickshire 4-Section Mini-Paper**: Four individually timed, locked sections (English → Verbal Reasoning → Maths → Shapes & 3D Spatial) with untimed practice examples before each section and an official **50/25/25 weighted report card** at the end.
- **Authentic GL Paper Practice**: Live horizontal-line (`—`) answer sheet, clean rub-out switching, **Rough Notes** margin pencil/eraser overlay, A–Z reference strip on letter-code items, analogue **Exam Wall Clock**, and optional British invigilator voice announcements.
- **Walk Me Through It**: Step-by-step Socratic coaching and visual Shape Clues highlighting after checking an answer.
- **Fix-It List (Spaced Repetition)**: Missed questions automatically enter an FSRS-scheduled retry deck for double points until mastered.
- **Skill Guide**: Searchable 48-skill reference library with quick shortcuts and 1-click Tutor Lessons.
- **Goofy Arcade Rewards**: Completing practice sets (`+1 Token`), 4-Section Papers (`+2 Tokens`), or Today's Daily Goal awards Game Tokens for six 60fps doodle mini-games — three classic reflex games (*Doodle Bubble Pop*, *Fish Flop Catch*, *Paper Plane Fling*) plus three light 11+ brain-boost games (*Eraser Bounce Climb*, *Ink Splat Whack-a-Crab*, *Flappy Goofy Fish*). Parents can toggle the Arcade on or off anytime.
- **Gentle Study Sound Effects**: Zero-dependency synthesized Web Audio cues (soft pencil tap, rub-out brush, warm major-third chime, encouraging gentle nudge, unlock sparkle, and reward fanfare) with one unified top-bar mute switch and **automatic silence during active timed exam sections**.

### Clean Parent View (PIN-Protected)
- **Readiness Summary**: Official 50/25/25 syllabus weighting, weekly streak, daily goal cap controls, and active preparation stage selector.
- **Topic Progress**: Skill-by-skill mastery breakdown with 1-click launch into any Tutor Lesson or targeted 4-question drill.
- **Print & Scan Paper Bridge**: Generate printable A4 GL-style practice booklets, 3D tactile cube nets, and fiducial OMR answer sheets with camera/image scanning.
- **2027 Key Dates & Milestones**: Warwickshire 11+ registration, practice, and sitting timeline.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite, Lucide Icons, `driver.js` (interactive Getting Started spotlight tour)
- **Backend**: Express + TypeScript (`tsx server.ts`) serving both API routes and the Vite/built SPA on port `3000`
- **Database & Scheduling**: PostgreSQL via Drizzle ORM (`src/db/schema.ts`), FSRS spaced repetition (`ts-fsrs`), and IndexedDB/localStorage offline caching
- **Auth & AI**: Firebase Authentication (Google Sign-In) + `@google/genai` for Socratic coaching, invigilator TTS, and OMR sheet scanning

---

## Getting Started (Local Development)

### Prerequisites
- **Node.js 20+** (or compatible runtime) and **npm**
- A **PostgreSQL** database (e.g., Cloud SQL or local Postgres)
- A **Firebase** project with Google Sign-In enabled (`firebase-applet-config.json`)
- A **Gemini API key** for AI-assisted hints, TTS, and OMR scanning

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

| Variable | Purpose |
| :--- | :--- |
| `GEMINI_API_KEY` | Gemini API key for Socratic Sidekick, Parent Co-Pilot, Airlock TTS, and OMR Vision |
| `APP_URL` | Public URL where the app is hosted |
| `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` | PostgreSQL connection parameters |
| `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` | Optional admin credentials for schema migrations |
| `PARENT_PIN_OVERRIDE` | Optional 4-digit Parent View PIN override (defaults to family-claimable PIN on first run) |

### 3. Run the App
```bash
# Start full-stack dev server (Express + Vite middleware on http://localhost:3000)
npm run dev
```

### 4. Type-Check & Build for Production
```bash
# TypeScript check
npm run lint

# Build client bundle
npm run build

# Start production server
npm start
```

---

## Project Structure

- `server.ts` — Express server, auth middleware, and REST API endpoints (`/api/hub`, `/api/quests/generate`, `/api/tutor/lesson`, `/api/paper/generate`, `/api/attempts`, `/api/parent/*`)
- `src/App.tsx` — Root router, auth lifecycle, unified top-bar controls, and interactive Getting Started Guide wiring
- `src/components/` — Modular UI views (`ExpeditionHub`, `FocusArena`, `TutorLessonView`, `WarwickshirePaperSimulator`, `DecoderCodex`, `GlitchForge`, `GoofyArcade`, `ParentCopilotDashboard`, `WorkspaceShell`)
- `src/data/` — 48-skill Warwickshire GL catalog (`codexCatalog.ts`) and structured 3-step Tutor Lesson guides (`tutorLessons.ts`)
- `src/lib/` — Client utilities (`gettingStartedTour.ts` powered by Driver.js, `doodleSoundFx.ts`, `arcadeStore.ts`, `offlineCache.ts`, `firebase.ts`)
- `src/db/` — Drizzle PostgreSQL schema and database configuration

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](./LICENSE) file for details.
