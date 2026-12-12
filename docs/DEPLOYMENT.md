# Production deployment

## Required configuration

- `NODE_ENV=production`
- `MONGODB_URI`
- `JWT_SECRET` with at least 32 random characters
- `CLIENT_ORIGIN` and `APP_ORIGIN`, both using HTTPS
- `RESEND_API_KEY` and a verified `EMAIL_FROM`

`REDIS_URL`, `SENTRY_DSN`, and `VITE_SENTRY_DSN` are optional but recommended. The client DSN is used only after the learner enables error reports.

## Deploy

The repository includes a multi-stage non-root `Dockerfile` and `render.yaml`. Configure the environment, deploy the container, and verify:

1. `/api/health` reports MongoDB mode.
2. Registration delivers a verification email.
3. Password reset invalidates existing sessions.
4. Cookies are `Secure`, `HttpOnly`, and `SameSite=Lax`.
5. Camera practice runs on HTTPS and loads the holistic model.
6. The PWA remains usable after one successful online load.
7. `npm run test:e2e` passes against the deployed candidate.

Rotate `JWT_SECRET` only with a planned global sign-out. Back up MongoDB, set retention policies, and configure Redis/Sentry/Resend alerts before public traffic.
