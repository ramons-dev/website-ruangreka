# RUANG REKA — User Flows

## 1. Authentication & Onboarding Flow
- Supports all Google Accounts (including custom corporate domains, without `@gmail.com` restrictions).
- Enforces invitation-based internal access and role-specific onboarding.

```mermaid
flowchart TD
  Start[User opens Ruang Reka] --> Login[Click Continue with Google]
  Login --> OAuth[Firebase Auth Google Popup]
  OAuth --> Verify[Server verifies ID Token via firebase-admin]
  Verify --> CheckInvite{Profile or Pending Invitation?}
  CheckInvite -- No --> Denied[Access Denied Screen]
  CheckInvite -- Yes, Active & Onboarded --> Dash[Role-Specific Dashboard]
  CheckInvite -- Yes, First Login --> Onboard[Onboarding Form: Name, Username, Phone]
  Onboard --> Dash
```

## 2. Offline & Field Sync Flow
- Field users (`supervisor`, `worker`) experiencing unstable connectivity queue actions locally (`src/lib/offlineQueue.ts`) with UUID idempotency keys.
- When connectivity returns, `retryOfflineSync()` replays items against `/api/*`, where server-side unique constraints prevent duplicates.
