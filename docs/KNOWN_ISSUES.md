# RUANG REKA — Known Issues & Architectural Notes

1. **Google OAuth Popup in Embedded Previews / Automated Tests:** Automated headless browser environments cannot complete third-party Google sign-in popups interactively. An explicit **Preview Mode** (`?autostart=1` or Login button) using sample operational data is provided for UI/workflow testing without bypassing server-side `requireAuth` on `/api/*`.
2. **Photo Storage Persistence:** Uploaded progress photos are compressed client-side via canvas JPEG encoding and stored as compact data URLs in `progress_reports.photo_urls` for immediate zero-config operation; high-volume production deployments should offload raw binaries to a private object bucket with signed URLs.
3. **Browser Geolocation:** Browsers cannot cryptographically guarantee GPS anti-spoofing; coordinates are recorded purely as an informational snapshot during check-in/check-out with clear permission-denied handling.
