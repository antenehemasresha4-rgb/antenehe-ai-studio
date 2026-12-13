# Changelog

All notable changes to Antenehe AI STUDIO are documented here.

## [0.10.0] - 2026-12-13

### Added
- Add discoverable in-app installation for Android Chrome, with manual guidance for Android, iOS Safari and desktop browsers.
- Add offline connection status messaging and clarify that AI generation still requires an internet connection.
- Expand the PWA app-shell cache to include all first-party modules, install metadata and launcher icons.

### Fixed
- Refresh the Service Worker cache version so previously cached mobile assets are replaced.
- Keep account bootstrap failures quiet while offline, without blocking local project access.

### Verification
- Automated tests, production build and responsive browser QA run in GitHub Actions.
- Browser install prompts are tested with a simulated install event; final installation still requires confirmation in the user's browser.
- GPU inference and native Android APK packaging are not part of this release.
