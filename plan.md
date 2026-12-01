# 24Peace OnSite — implementation plan

## Approved scope and boundaries

Build a distinct Expo Router / React Native / TypeScript app with one shared codebase for Android and iPhone. This initial slice covers OnSite workforce sign-in entry, employee shifts, and clock-in/out presentation, with a small employee shell to move between those areas. The attached native rebuild specification is the behavior source of truth. Do not alter, replace, or connect changes into the existing OnSite website. Do not change live records. Do not use or merge Training Portal learner identities, sessions, credentials, files, records, audit, or deletion data.

The 24Peace public site is a marketing/news site, not an employee portal. This Expo app owns its workforce backend and additive project-database schema; workforce identity is isolated in `workforce_*` tables, while the starter Manus OAuth `users` table remains unchanged and is never used for staff authorization. Training Portal identities and sessions are outside this domain. Workforce roles are employee, admin, and super-admin; account-management procedures are super-admin-only. The workforce API is available and the additive migrations have been applied to the app project's managed database; workforce tables remain empty, and no workforce account has been seeded or provisioned. Client sign-in and shifts are connected to this app's tRPC API. Clock-in fails closed at both UI and API layers until uploaded uniform-photo evidence can be verified. Live clock success must be represented only from an actual server response; do not claim connected production service until configured.

## Implementation approach

Use the supplied managed Expo Router / React Native / TypeScript / NativeWind stack without replacing the starter. Keep the root stack for public sign-in and the employee tab shell, with five employee destinations matching the specification: Home, Shifts, Clock, Requests, Profile. In this first slice, Shifts and Clock are the developed workflows; Home is a compact duty/status entry point; Requests and Profile clearly identify remaining scope rather than pretending to be complete. Keep navigation adaptive with safe-area support and accessible touch targets.

Organize feature code under `src/features/onsite/`: shared domain types and London/en-GB formatters; auth screen/forms; shift list/actions; clock stages and native permission adapters. The app's Express/tRPC backend is mounted at `/api/trpc` with SuperJSON and a dedicated workforce token context, isolated from starter OAuth. Workforce bearer tokens are random opaque values whose SHA-256 hashes alone are stored; passwords use salted Node scrypt. Native clients store only the workforce token in SecureStore; Web preview keeps it in ephemeral memory. The additive `workforce_*` migrations are applied; tables are empty and no workforce data is seeded. Admin provisioning is a guarded CLI operation, never public registration. Clock-in remains unavailable until uniform-photo evidence can be uploaded and verified.

Sign-in is for existing workforce accounts only: no public registration and no synthetic success. Preserve the specification's email/password limits, visibility toggle, generic auth messaging, and public information links. Sign-in uses the workforce auth procedure and stores its dedicated bearer token; errors remain generic. Temporary-password accounts must change password before reaching employee/admin routes. Preview entry bypasses authentication only into fictional sample data and remains visibly marked as preview.

Shifts present My shifts and Open shifts, week/month navigation, selected day, London times, site and position details, confirmation status, and appropriate employee actions. Queries and supported pickup/decline requests use the workforce API; pickup is a request that needs office approval and is not a reservation. No employee confirmation action exists. Do not add admin confirmation actions, direct release, recurrence edits, or assignment changes.

Clock presents Location → Uniform photo → Confirm. Add Expo Camera and Expo Location through the Expo-compatible installer and declare camera/location purpose text in native configuration. Request foreground location only at user action, high accuracy, zero max age and a 15-second timeout; display accuracy and site distance when data exists, call out accuracy above 100 m, and provide retry/denial guidance. Attendance evidence uses front-camera capture only, never gallery. Render acknowledgement checklist, camera framing guidance, optional clock-out image explanation, GPS-unavailable/outside-geofence reason fields and constraints, and a final summary. The API rejects clock-in until uploaded uniform-photo evidence can be verified; the screen captures but does not upload it. Never submit or claim a clock event; final live confirmation stays unavailable and states nothing was sent. No background location, offline mutation queue, or automatic retry.

## Design decisions

Reuse the source specification's existing Peace workforce visual system rather than inventing a new brand direction.

- **Design Movement:** Calm, field-ready civic utility, using the specification's light-first, navy-and-Peace palette and compact operational hierarchy.
- **Core Principles:** High legibility in motion; predictable one-handed actions; status shown through both text and color; careful evidence and privacy boundaries.
- **Color Philosophy:** Navy `#1f2a5c` anchors identity and navigation; Peace blue `#2e9bda` signals primary interaction; green `#1f9d6b`, amber `#c77c0a`, and red `#d13b3b` retain their defined success, warning, and error meanings. Use white cards over `#f4f6fb`; never use color alone for state.
- **Layout Paradigm:** Portrait-first, edge-aware scroll surfaces with an elevated clock destination, a compact duty panel, horizontally browsable dates, and vertical shift cards; avoid dense desktop-like grids.
- **Signature Elements:** A four-pixel navy/semantic duty stripe; small orbit-like circular status motif from the OnSite shell; labelled preview and evidence-status chips.
- **Interaction Philosophy:** Direct, reversible navigation; explain why a permission is requested at the moment it is needed; no surprise mutation, implicit reservation, or silent retry.
- **Animation:** Brief native-feeling transitions only; respect reduced motion; no looping decorative movement on operational screens.
- **Typography System:** System sans for robust platform-native text with Archivo/Inter-compatible hierarchy where bundled/licensed assets permit; tabular numeric styles for time and shift identifiers, no decorative body text.
- **Brand Essence:** OnSite helps 24Peace field staff see their work and act with confidence; practical, steady, respectful.
- **Brand Voice:** Plain, calm, specific. Example: “Your shifts, clearly in view.” “Location is needed for an OnSite clock action.”
- **Wordmark & Logo:** Preserve the provided app identity and generated native bundle identifiers; use a simple navy wordmark treatment and Peace-blue orbit/dot accent, not a substitute third-party logo.
- **Signature Brand Color:** Peace blue `#2e9bda`.

## Project structure

- `app/`: Expo Router route declarations, root auth entry and employee tab routes.
- `src/features/onsite/auth/`: workforce sign-in presentation and fail-closed submit behavior.
- `src/features/onsite/shifts/`: shift types, sample content and My/Open list/action views.
- `src/features/onsite/clock/`: staged location/evidence/confirmation UI and native permission handling.
- `src/features/onsite/api/`: workforce gateway contract and explicit unconfigured gateway; no starter identity/data adapter.
- `src/features/onsite/shared/`: palette, London/en-GB formatters, reusable native UI and preview-state labeling.
- `assets/images/`: branded launcher/splash/favicon/adaptive icon assets required by the Expo starter.
- `server/workforce/`: isolated workforce password/session helpers and validated auth, employee, clock and administrator tRPC procedures; `server/_core/context.ts` retains starter OAuth separately.
- `drizzle/schema.ts` and `drizzle/0001_workforce_backend.sql` / `drizzle/0002_workforce_super_admin.sql`: additive staff/session/throttle/invite/site/shift/request/attendance schema and super-admin role; preserve existing `users` and migration history. The migrations were applied separately to the app project's managed database; they contain no seed data.
- `scripts/provision-workforce-admin.ts`: explicitly confirmed one-time initial super-admin CLI; ordinary admins may invite employees but account/admin management and resets require a super-admin.

## Dependencies and serving

Keep the pinned Expo SDK and package manager. Preserve the starter's Express server and `/api/trpc` SuperJSON serving. Runtime requires the project's `DATABASE_URL`; the workforce migrations are already applied to the app project's managed database. The initial super-admin is created separately with `pnpm provision:workforce-admin` and explicit environment confirmation. No workforce account is provisioned; this client implementation does not provision accounts, seed records, or make attendance writes. Sign-in and shifts use typed workforce procedures and isolated token storage. Clock actions remain fail-closed because the endpoint cannot accept uniform-photo evidence, and this screen captures but does not upload it.
