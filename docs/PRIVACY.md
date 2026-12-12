# Privacy and retention

## Server data

- Profile: name, email, password hash, verification status, XP, activity dates.
- Learning: mastery state, best/latest score, incorrect terms, next review, and the latest 20 attempts per lesson.
- Sessions: hashed opaque refresh tokens with a 30-day expiry.
- Optional analytics: whitelisted event names and small scalar properties, automatically deleted after 90 days.

## Device-only data

- Camera frames are processed in memory.
- Teacher landmark references stay in browser local storage.
- The service worker caches public app/model assets, never authenticated API responses.

Learners can export server data, clear local references, independently control analytics/error reporting, and permanently delete their account from Settings.
