# RUANG REKA — Mobile-First UI/UX Specification

## 1. Visual Identity & Tokens
- **Ink:** `#202923`
- **Canvas:** `#F4F5F1`
- **Surface:** `#FFFFFF`
- **Sage:** `#A8B79F`
- **Clay:** `#C47B52`
- **Muted Blue:** `#8FA8BB`
- **Typography:** `Manrope` (Headings), `DM Sans` (Body), `JetBrains Mono` (`tabular-nums` for financial, progress, and timestamp alignment).

## 2. Mobile Ergonomics (< 1024px)
- **Bottom Navigation:** Fixed bottom bar (`64px + env(safe-area-inset-bottom)`) tailored dynamically to the active user role (`getMobileBottomNav()`).
- **Sticky Cap Compliance:** Combined height of top header (`56px`) and bottom nav (`64px`) is `120px` (~14.2% on `390x844`, below the 15% sticky surface cap).
- **Touch Targets:** Minimum `44px` interactive hitbox on buttons, tabs, inputs, and list controls.
- **Horizontal Project Cards:** Snap-scrolling project strip (`snap-x snap-mandatory`) on mobile expanding to a 3-column grid on desktop (`lg:grid-cols-3`).
- **Camera Upload:** Native `<input type="file" accept="image/*" capture="environment" />` with client-side canvas JPEG compression to minimize mobile data usage.
- **Motion Discipline:** Subtle transitions (`<= 200ms`) respecting `@media (prefers-reduced-motion: reduce)`.
