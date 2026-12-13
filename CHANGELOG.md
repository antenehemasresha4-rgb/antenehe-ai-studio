# Changelog

All notable changes to Antenehe AI STUDIO are documented here.

## [0.11.0] - 2026-12-13

### Added
- Add LTX-2.5 Distilled as the default high-quality video engine in AI Media Lab, supporting text-to-video and image-to-video, two-stage latent upscaling, native 24 FPS and synchronized generated audio.
- Retain Wan2.2 TI2V-5B as a lighter Apache-2.0 image-to-video fallback.
- Add clip duration, aspect ratio, decoder detail, optional prompt enhancement and model-license acknowledgement controls.
- Add provider API-contract tests and mobile-browser QA for both video engines.

### Fixed
- Detect MP4 output by filename when a Gradio response omits MIME metadata.
- Resolve relative Gradio file paths through the hosted Space file endpoint.
- Refresh the PWA Service Worker cache so installed devices receive the upgraded media engine.

### Notes
- LTX-2.5 weights are governed by the LTX-2.x Community License, not Apache-2.0; users must review its commercial-use terms.
- LTX-2.5 uses a larger shared GPU allocation. Prompt enhancement is disabled by default to conserve provider quota; begin with 2-second clips.
- Automated API checks inspect public schemas only; they do not run generation or consume model GPU inference.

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
