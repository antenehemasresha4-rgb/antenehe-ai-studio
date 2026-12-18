# Changelog

All notable changes to Antenehe AI STUDIO are documented here.

## [0.14.3] - 2026-12-18

### Added
- Add WaveForcing-1.3B (Apache-2.0) as the default hosted text-to-video model: 832×480, 16 FPS, 4-step/5-step, 3.75–12 second clips through the inspected public ZeroGPU Space. Keep LTX-2.5 as an optional higher-quality alternative with its own license acknowledgement and higher quota use.
- Simplify Movie Creator: keep the beginner story-and-output flow visible, collapse storyboard coverage and specialist tools by default, and route voice/SFX to the dedicated Sound Department.

### Fixed
- Match WaveForcing's exact Gradio /generate contract and input/output order; keep its image input disabled and map clip lengths to the model's latent-frame units.
- Align PWA shell, asset URLs and service-worker registration at cache v32; bump package/core/displayed version to 0.14.3.
- Make the Final Video Editor automatically center-crop landscape clips into the 9:16 portrait canvas, while preserving full-frame contain behavior for 16:9 landscape exports.
- Reduce the empty Movie Creator output panel height on mobile and keep long generated text scrollable instead of consuming most of the screen.
- Rotate PWA shell and registration cache identity to v34 after the workflow note update.
- Update model registry, provider contract smoke tests, responsive QA and documentation for the new free-first video path.
- Deploy and verify Supabase Edge Functions `studio-quota` v6 and `studio-generate` v12; quota v6 remains backward-compatible with the existing production v0.13.5 request shape.

### Validation boundary
- A real free WaveForcing 4-step inference returned a 60-frame MP4 (832×480 at 16 FPS, 3.75 seconds); the temporary provider output has not yet been downloaded and visually reviewed.
- CI validates browser workflows and provider API contracts without allocating inference quota. Chatterbox Kaggle GPU inference, Gemma/OmniVoice/LTX live inference, reviewed Amharic narration mixed with video, and real Android export remain separate acceptance gates.

## [0.14.2] - 2026-12-18

### Fixed
- Align GitHub Actions production deployment with the live Cloudflare Workers Static Assets architecture in `wrangler.jsonc`; remove the obsolete GitHub-source proxy config, implementation and tests.
- Preserve compatibility with the currently deployed browser shell: quota consumption accepts the legacy `{ feature }` request as a consume action while the current shell sends an explicit action. Unknown explicit actions remain rejected.
- Bound quota request bodies by actual UTF-8 byte length and pin Supabase Edge Function SDK imports to `@supabase/supabase-js@2.120.0`.
- Revoke legacy `auth.uid()` quota RPC grants from `anon`, `authenticated` and `service_role`; apply the matching permission migration to the live Supabase project.
- Remove the retired LTX-Video Cinema and legacy Media Lab notebooks; keep one supported Kaggle Film Factory notebook and validate it directly.
- Remove the redundant PR-only and manual Pages-hold workflows so the full CI pipeline is the single PR validator.
- Replace the Kaggle Film Factory's OmniVoice default with Chatterbox Amharic: CC-BY-SA-4.0 adapter over MIT base, pinned model revisions, attribution file in result ZIP, and an explicit consent gate for reference-voice cloning.
- Mark the EPFL OmniVoice Audio Studio preview as non-commercial only because its upstream base model is CC-BY-NC-4.0; require acknowledgement before generation and informed consent before using a reference voice.
- Make the live acceptance smoke version-aware, connect directly to inspected Space hosts before metadata fallback, use the generated Amharic narration and English visual prompt, and mix LTX soundtrack with narration in the final MP4.
- Rotate PWA cache to v30 and align package, core and displayed version at 0.14.2. Add a repository `.gitignore` for credentials and generated artifacts.

### Validation boundary
- CI checks source code, browser workflows, provider contracts, Kaggle notebook syntax, Worker dry-runs and packaging. Chatterbox Kaggle GPU inference, live Gemma/OmniVoice/LTX inference, reviewed final MP4 quality and real Android export remain unverified until executed on their respective free runtimes.
- The live acceptance script's OmniVoice MP4 is a non-commercial QA artifact only; it is not cleared for monetized release.

## [0.13.4] - 2026-12-17

### Added
- Add AI Storyboard Batch in Movie Creator with an explicit scene selector; validate JSON, exact scene ID, exact requested batch size, unique frames, English prompts and duplicate detection before append-only project import. Normal batches use 8–12 shots; the final coverage batch may contain fewer.
- Add backend task allowlisting and a dedicated token budget for structured storyboard batches.
- Add resumable feature-film coverage generation that distributes required shots across saved scenes, stores each successful batch immediately and resumes from the remaining unique coverage.
- Extend Film Factory with subtitle-timecode voice placement, actual generated-frame duration accounting, optional consent-based character voice profiles and Ethiopic subtitle burn-in with an SRT fallback.
- Record the selected Amharic TTS model, license and timed voice tracks in the render manifest without exposing private audio paths.
- Negotiate multiple H.264 browser codec profiles instead of relying on a single fixed profile.

### Fixed
- Use the official, running `Lightricks/LTX-2.5` ZeroGPU Space and its real `/run` Gradio API (10 inputs, 4 outputs).
- Match the official Space's exact `/run` parameter order, 832-minor-side dimensions, 1–5 second manual duration, 15-second auto-length cap and output metadata indexes.
- Permit public anonymous Space access; an optional Hugging Face read token remains memory-only. Keep explicit LTX-2.x license acknowledgement.
- Remove the obsolete Movie Creator `/api/movie-ai` and Netlify route helper after the duplicate Worker proxy was removed.
- Make Kaggle Film Factory consume exported `render-plan.csv`, guard full-film mode when the plan is incomplete, and enable the OmniVoice Amharic TTS step by default for non-commercial tests; this was later superseded for commercial batch work because its upstream base is CC-BY-NC-4.0.
- Retire the obsolete LTX-Video 0.9.8 Cinema notebook and point the UI at the smaller Wan2.1 1.3B Kaggle fallback. Clarify that Kaggle voice is a narration track, not lip-sync.
- Rotate PWA cache to v27 and align app/package/core version at 0.13.4.

### Validation boundary
- Exact draft head `d4d2693dab6f3db5f025f0877663e300be66ae48` passed 172/172 automated tests, responsive browser QA, provider API-contract checks, Kaggle notebook validation, Worker dry-runs and packaging.
- A separate live official LTX-2.5 ZeroGPU smoke request returned a 49-frame / 2.04-second MP4 result from a public test image. This was not a reviewed project scene or feature-film output.
- A synthetic FFmpeg test confirms H.264/AAC assembly and Ethiopic subtitle burn-in. CI and these smoke tests do not certify Amharic voice quality, real Kaggle GPU execution, Android-device export, frame-accurate lip-sync or a complete 15-minute film.

## [0.13.3] - 2026-12-17

### Fixed
- Align the model registry with the active hosted Gemma 4 E4B, OmniVoice Amharic and LTX-2.5 providers, and clearly separate optional Wan2.1 local inference and the non-commercial MMS-TTS fallback.
- Match the Media Lab label to its active LTX-2.5 provider and replace obsolete Cloudflare Access troubleshooting text with the current Supabase AI endpoint.
- Add checked-in Supabase Edge Function configuration so guest-capable functions retain custom server-side authentication behavior on future CLI deployments.
- Remove unused Netlify and duplicate Cloudflare Access AI proxy code, tests and deployment configuration.
- Rotate the PWA cache to v26 and align the visible app, core and package version at 0.13.3.

### Validation boundary
- Automated CI verifies the code, PWA, responsive browser workflows and provider contracts. It does not prove hosted GPU inference, Amharic pronunciation quality, or a feature-length final MP4.

## [0.12.1] - 2026-12-13

### Changed
- Keep optional ComfyUI workflow JSON in the source repository but exclude it from the cloud PWA bundle, Worker allowlist and offline cache.
- Update the ComfyUI source link to the current production branch.
- Rotate the installed PWA cache to v21 and align the package, app-core and displayed release version at 0.12.1.
- Consolidate Cloudflare deployment after the full CI suite; missing deployment credentials now produce an explicit blocked status.

### Preserved
- Kaggle Cinema Production notebooks, Video Editor, film project data schema, local ComfyUI source bridge, Supabase functions and alternate hosting adapters remain intact.

## [0.12.0] - 2026-12-13

### Added
- Add the main Kaggle Cinema Production notebook using LTX-Video 2B 0.9.8 Distilled, optional reference-image conditioning, multi-scale upscaling and 24 FPS shot rendering.
- Add checkpointed shot generation, GPU/session budget guards, MP4 validation, silent-master assembly and result ZIP export.
- Export a Film Bible, Character Bible and Location Bible in the Kaggle Project ZIP.
- Add Android-friendly Kaggle notebook download/import links and preserve the Final Video Editor entry point.

### Fixed
- Replace the malformed legacy Kaggle Media Lab notebook with a safe redirect to the main production notebook.
- Patch LTX 2B inference dtype selection for Kaggle T4/P100 FP16 and BF16-capable GPUs without replacing Kaggle's CUDA/PyTorch build.
- Preserve resumed clips whose MP4 was written before the checkpoint JSON could be saved.
- Refresh PWA cache to v20 so installed devices load the new Kaggle workflow.

### Notes
- LTX-Video 2B weights are subject to the LTX-Video Open Weights License 0.X and its Attachment A restrictions.
- The first Kaggle run is deliberately limited to two shots and 45 minutes. Actual GPU inference must be accepted on the user's Kaggle account; CI validates notebook syntax and package contracts only.
- Kaggle AI Benchmark dollar balances are separate from notebook GPU usage.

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
