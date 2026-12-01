# 24Peace OnSite

A shared Expo / React Native / TypeScript app for Android and iPhone, with an app-owned Express and tRPC API.

## What the API does

An API is the secure server the app contacts to sign in and retrieve or change approved information. This project uses tRPC so the app and server share TypeScript types, and SuperJSON so values such as dates can be sent and restored correctly.

OnSite workforce accounts and records live in separate `workforce_*` database tables. They are not Training Portal learner accounts, and the existing public 24Peace website is not used as a staff portal. There is no public account-creation screen.

## Current status

- The workforce API and database migrations are configured in the app's managed project environment.
- The workforce tables are empty. No staff login, shifts, attendance records, or default password have been created.
- Employee sign-in and shift requests are connected to the API. Administrators reach a placeholder screen; a full admin interface is still future work.
- Clock-in is intentionally blocked by the server until uniform-photo evidence can be securely uploaded and verified. The app's clock screen does not send location or photos to the server and does not create attendance events.
- Shift swap/leave requests and the password-reset user flow are not finished.

A successful build or API health check does not mean there is a usable staff login. A workforce super-administrator must be provisioned separately with authorization before anyone can sign in. Do not put database URLs, passwords, tokens, or `.env` files in this repository.

## Development

This is the app source. Running it outside its managed environment requires the Expo-compatible dependencies and the server's database configuration. Never commit real credentials. The managed project runs the API on port 3000 and the Expo/Metro preview on port 8081.
