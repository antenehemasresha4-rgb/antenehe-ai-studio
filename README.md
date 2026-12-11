# Antenehe AI STUDIO

**Amharic-first, free-first film production workspace.**

## Current architecture

A static, installable web app designed for GitHub Pages or Netlify. It uses vanilla JavaScript modules, local browser storage, an explicit production data model, and no required paid API or account.

### Production departments
- Story development: logline, premise, synopsis, theme and three-act outline.
- Screenplay room: Amharic screenplay drafting and Fountain export.
- Character Bible: appearance, wardrobe, personality and continuity locks.
- Production management: scene breakdown and linked shot lists.
- Storyboard: structured prompt packs for visual development.
- Sound department: cue sheet and SRT subtitle builder.
- Post-production: local video preview and delivery checklist.
- Quality gate: 100-point internal rubric with manually checked evidence.
- AI engine registry: transparent model/provider status and prompt export.

## AI and video generation status

**No AI inference, image generation, text-to-video, voice synthesis or non-linear video editing is connected in this release.** Prompt builders are real and usable; prompts are not model outputs.

The referenced model, [google/gemma-4-E2B-it-qat-mobile-transformers](https://huggingface.co/google/gemma-4-E2B-it-qat-mobile-transformers), is an Apache-2.0 open-weights checkpoint. Its model card describes a specialized mobile QAT format (wNa8o8). The repository is approximately 2.3 GB and is not currently wired to a browser inference runtime in this app. The [Gemma 4 WebGPU demo](https://huggingface.co/spaces/webml-community/gemma-4-webgpu-kernels) is a separate static Hugging Face Space that reports on-device inference through WebGPU. It is an experimental handoff, not embedded in this app; browser/GPU compatibility and a first model download of about 2.3 GB are required. It has not been tested on the user's phone. No inference provider is currently configured for this checkpoint.

A future provider adapter must pass a real Amharic prompt/response test, latency and memory checks, model/license review, and an explicit no-cost availability check before it can be marked connected. Never embed provider tokens in client-side source.

## Free-only deployment

- GitHub Pages: static hosting; no server compute required.
- Netlify: static hosting; no serverless functions or paid add-ons required.
- Local browser storage: project JSON is stored in localStorage on the current browser. Export backups regularly.
- Offline app shell: service worker caches core app files after the first visit.

## Local development

Requires Node.js 20+.

```bash
npm test
npm run check
python -m http.server 8000
```

Open http://localhost:8000. ES modules and service workers require localhost or HTTPS.

## Validation and quality limits

Tests cover Ethiopic Unicode preservation, Fountain export, scene/shot references, CSV escaping, SRT export, prompt pack contents, quality scoring, pipeline readiness and project restore. Automated tests do not establish film quality. Human reviewers must assess script idiom, performance, footage, sound, edit, cultural authenticity and final master delivery.

## Privacy

Project content is stored in the current browser only. Do not use shared devices for confidential scripts. The app does not upload media or scripts to a server.

## License

Application source: MIT. Model weights and model card remain subject to the upstream Apache-2.0 license and notices.
