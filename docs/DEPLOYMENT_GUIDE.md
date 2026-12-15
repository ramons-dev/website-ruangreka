# RUANG REKA — Deployment Guide

## 1. Deployment Topology

```mermaid
flowchart LR
  User[Desktop & Mobile PWA Users] -->|HTTPS| CloudRun[Node.js Express Server :3000\nserver.ts + Vite dist/]
  CloudRun -->|Verify ID Token| Firebase[Firebase Auth / Google OAuth]
  CloudRun -->|Unix Socket / Cloud SQL Proxy| CloudSQL[(Cloud SQL PostgreSQL\nasia-southeast1)]
```

## 2. Environment Variables
Configure via runtime secrets (see `.env.example`):
- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` (runtime database access)
- `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` (schema migrations via `drizzle-kit` in dev)
- `APP_URL`, `GEMINI_API_KEY` (runtime environment)
- `firebase-applet-config.json` (public Firebase Auth client configuration)

## 3. Build, Migration & Release Procedure
1. Push schema updates safely using Drizzle Kit (`npx drizzle-kit push --config=src/db/drizzle.config.ts`).
2. Verify TypeScript & bundle build (`npm run lint && npm run build`).
3. Start production server (`npm run start`, executing `tsx server.ts`).
4. Before destructive schema changes in production, export a PostgreSQL snapshot via Cloud SQL backups and verify rollback scripts.
