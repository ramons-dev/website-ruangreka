# RUANG REKA — Testing Strategy

## 1. Unit Testing (`node:test` + `tsx`)
Pure business logic in `src/domain/` is decoupled from React and tested deterministically in `src/domain/domain.test.ts`:
- RBAC role permissions (`worker` vs `project_manager`) and project-scoped visibility.
- Ledger-only stock calculation (`pending` transactions excluded from balance).
- Material Request and Progress Report state transition authority.
- Weighted project progress calculation across tasks.
- Duplicate attendance check-in prevention and work duration calculation.
- Financial summary separation (`proposed`, `approved`, `paid`).

Command: `npx --yes tsx --test src/domain/domain.test.ts`

## 2. Type Checking & Build Verification
- TypeScript validation: `npm run lint` (`tsc --noEmit`)
- Production bundle build: `npm run build` (`vite build`)

## 3. Browser End-to-End & Responsive Verification (`playwright-cli`)
- Desktop (`1440x900`) and Mobile (`390x844`) layout, zero horizontal overflow, console error checks, and interactive workflow walkthroughs (Role switching, Attendance Check-In/Out, Progress Report submission & Approval, Stock Opname adjustment, Finance approval).
