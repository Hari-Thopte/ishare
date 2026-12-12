# Ishare architecture

## System map

```text
React/Vite PWA
  ├─ sourced lessons + privacy-enhanced video embeds
  ├─ six 100-level courses + spaced-review recommendations
  ├─ MediaPipe Holistic coach (local frames and references)
  └─ consent, account controls, offline shell
             │ same-origin HTTPS + HTTP-only cookies
Express API
  ├─ validation, CSP, origin checks, rotating sessions
  ├─ curriculum, progress, account, event APIs
  ├─ optional Redis rate-limit store
  └─ optional Sentry + Resend adapters
             │
MongoDB
  ├─ users and expiring refresh sessions
  ├─ per-session, per-level mastery records and bounded attempt history
  └─ consented events with 90-day TTL
```

## Trust boundaries

- Raw camera frames, holistic landmarks, and teacher references never reach the API.
- Optional client analytics and error reporting default to off.
- Access tokens are short-lived HTTP-only cookies; opaque refresh tokens are hashed, stored server-side, rotated on use, and expire automatically.
- Password reset and verification tokens include a one-time server-side nonce.
- Production refuses to start without MongoDB, strong session secrets, and email delivery.

## Learning model

- Each of the six topic sessions has 100 sequential challenges; completing level N unlocks level N+1 only in that session.
- Difficulty rises on every level: the response timer shortens, while pass targets, option counts, question counts, and XP rewards rise at milestones.
- Consecutive levels cannot share the same content signature: taught-item order/subsets, prompt terms, question modes, and wording rotate deterministically by level.
- Levels move through Foundation, Recall, Fluency, Precision, and Mastery tiers, with 4 to 12 questions per challenge.
- Levels 1–50 use individual-word recognition. Levels 51–65 introduce two-sign sentences, levels 66–80 use three-sign sentences, and levels 81–100 use four-sign sentences from the same topic category.
- Advanced sentence questions carry an ordered `promptSigns` sequence; the client plays each sign on the rigged avatar before hiding the timed cue.
- The mastery target rises from 70% to 94%; later lower scores do not erase a personal best or completed level.
- Camera Practice unlocks only after contiguous mastery through level 5 in at least one topic session; both the client route and practice event API enforce the gate.
- Incorrect terms, latest score, best score, bounded attempt history, mastery date, and next review date are retained.
- Review intervals advance through 1, 3, 7, 14, 30, and 60 days.

## Recognition model

- MediaPipe Holistic supplies left/right hands, selected face landmarks, and upper-body pose landmarks.
- Dynamic time warping aligns performances with different tempos.
- For automatic identification, an attempt is scored against every sign in the local reference library.
- The highest match is returned only when it clears the acceptance threshold and is sufficiently separated from the runner-up; otherwise the result is unknown or ambiguous.
- Each sign can use the closest of up to three teacher references.
- The coach is a personalized open-set comparator, not a signer-independent translator.

## Architecture Decision Records (ADRs)

### ADR-001: Lazy-Loaded Per-Locale JSON i18n
- **Context**: A single 4,200+ line `translationData.js` module inflated the initial client bundle for all users regardless of selected language.
- **Decision**: Split localized content phrases and templates into per-language JSON files (`src/i18n/locales/{hi,ta,mr,kn,ml}.json`) loaded dynamically on demand via `loadLocale()` in `src/i18n/contentTranslations.js` and `LanguageContext.jsx`.
- **Consequence**: English users download zero regional translation payloads; switching languages loads only the chosen locale chunk and re-applies DOM/content localization.

### ADR-002: Graceful 3D & MediaPipe Degradation
- **Context**: Unconditional GLB preloading, high-DPI WebGL shadows, and dual `HolisticLandmarker` + `HandLandmarker` pipelines can stall or crash on low-end devices or environments without WebGL.
- **Decision**: Centralize hardware/WebGL checks in `src/lib/deviceCapabilities.js` (`supportsWebGL()`, `isLowEndDevice()`). `RiggedSignAvatar3D.jsx` skips GLB preloading when WebGL is unavailable, wraps `<Canvas>` in a `WebGLErrorBoundary` + `webglcontextlost` listener, and falls back to a 2D sign guide. `PracticePage.jsx` switches low-end devices to `640×480` video and throttled `HandLandmarker` (`hands` mode).
- **Consequence**: Core learning and practice remain usable on constrained hardware without unhandled runtime errors.

### ADR-003: Dual-Factor Admin Role Management & Distributed Lock
- **Context**: Role escalation and last-admin demotion must be protected against both missing credentials and concurrent requests across server instances.
- **Decision**: `/api/auth/bootstrap-role` and `/api/admin/roles` require `ADMIN_SECRET` compared with `crypto.timingSafeEqual`, and `DataStore.demoteAdminSafely()` acquires a MongoDB distributed lock before checking admin count and demoting.
- **Consequence**: Prevents accidental lockout of the final administrator and blocks session-only privilege changes.
