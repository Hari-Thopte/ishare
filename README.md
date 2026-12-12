# Ishare

An Indian Sign Language (ISL) learning platform combining 600-level structured courses, a rigged 3D signer guide, official ISLRTC video demonstrations, spaced-repetition reviews, private MediaPipe camera coaching, and classroom progress reports.

![Ishare Landing Page](docs/screenshots/landing.png)

## Screenshots

| Learner Dashboard                                    | Interactive Lesson & 3D Signer                     |
| ---------------------------------------------------- | -------------------------------------------------- |
| ![Learner Dashboard](docs/screenshots/dashboard.png) | ![Interactive Lesson](docs/screenshots/lesson.png) |

| ISLRTC Visual Dictionary                                  |
| --------------------------------------------------------- |
| ![ISL Visual Dictionary](docs/screenshots/dictionary.png) |

## Quick start

Requirements: Node.js 20.19+ (Node 24 recommended).

```powershell
npm install
npm run dev
```

Open `http://localhost:5173` (API runs on `http://localhost:5050`). Without `MONGODB_URI`, the API runs with an in-memory demo database.

**Demo account:** `demo@ishare.app` / `demo1234`

## Key features

- **600-level curriculum**: Six topic courses × 100 levels (individual signs in levels 1–50, multi-sign sentences in levels 51–100) with timed recall, mastery checks, and XP streaks.
- **3D signer & official ISLRTC videos**: Rigged 30-finger-bone 3D avatar paired with 32 click-to-load official ISLRTC video demonstrations and educator review status.
- **Spaced repetition & reminders**: Leitner-box scheduling for missed signs with configurable email and browser push review reminders.
- **Private camera practice**: MediaPipe holistic landmark coaching, two-handed ISL fingerspelling (A–Z, 0–10), non-manual facial cue feedback, and local reference matching.
- **Classroom & teacher reports**: Invite-code classrooms (`ISL-XXXX`), custom curricula, per-classroom completion/score breakdowns, weak-sign diagnostics, and CSV export.
- **Multilingual & accessible**: Localized across English, Hindi, Tamil, Marathi, Kannada, and Malayalam, with light/dark themes and keyboard shortcuts.

## Production & security

Copy `.env.example` to `.env`. Production (`NODE_ENV=production`) requires `MONGODB_URI`, a 32+ character `JWT_SECRET`, HTTPS origins (`CLIENT_ORIGIN`, `APP_ORIGIN`), and `RESEND_API_KEY`. Initial admin setup via `POST /api/auth/bootstrap-role` is single-use and expires after `ADMIN_BOOTSTRAP_TTL_MINUTES` (default 15 minutes) or `ADMIN_BOOTSTRAP_EXPIRES_AT`.

## Commands & CI

GitHub Actions (`.github/workflows/ci.yml`) runs `npm run quality`, Docker build, and Playwright E2E + accessibility tests on every `push` and `pull_request`.

```powershell
npm run dev            # web + API with live reload
npm run quality        # typecheck, lint, format:check, audit:localization, test:coverage, build
npm run test:e2e       # desktop/mobile Playwright + axe-core WCAG checks
npm start              # serve built client + API (run npm run build first)
```

## Documentation

- [`docs/ROADMAP_AND_EVALUATION.md`](docs/ROADMAP_AND_EVALUATION.md) — recognition evaluation protocol and production operations
- [`docs/ISL_AVATAR_ACCURACY.md`](docs/ISL_AVATAR_ACCURACY.md) — 3D rig audit, gesture schema, and validation weights
- [`docs/CONTENT_REVIEW.md`](docs/CONTENT_REVIEW.md) — Deaf/ISL educator verification protocol

## Limitations & Known Issues

- **Personalized sign recognition, not continuous translation**: The on-device MediaPipe + Dynamic Time Warping (DTW) coach compares against your local/teacher reference recordings and bundled templates; it is not a signer-independent continuous ISL sentence translator.
- **3D avatar facial cues**: The bundled `/models/isl-signer.glb` rig has 30 finger bones and upper-body joints but no facial morph targets, so non-manual cues rely on head/neck orientation alongside official ISLRTC human video references.
- **Low-end & no-WebGL devices**: Devices without WebGL (or with `<= 4` CPU cores / `<= 4 GB` RAM / `prefers-reduced-motion`) automatically fall back to a 2D sign guide for the avatar and lighter `640×480` throttled hand-only tracking in Practice.
- **In-memory fallback mode**: When `MONGODB_URI` is unset, the API runs in an in-memory demo mode whose data resets on server restart.
