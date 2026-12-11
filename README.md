# Antenehe AI STUDIO

**Amharic-first, mobile-friendly film pre-production workspace.**

Antenehe AI STUDIO brings the early filmmaking workflow into one place: story development, screenplay drafting, character continuity, scene and shot breakdowns, storyboard prompt planning, and production checklists.

## GitHub Pages deployment

This repository contains the tested static application in a source ZIP split into Base64 parts. The workflow at `.github/workflows/pages.yml` reassembles the exact archive, verifies ZIP integrity, runs the application tests and syntax checks, and only then deploys the extracted static site to GitHub Pages.

1. In this repository open **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions** (if it is not already selected).
3. Open **Actions → Deploy Antenehe AI STUDIO** to view the deployment and test results.
4. When the workflow succeeds, the site will be available at:

   https://antenehemasresha4-rgb.github.io/antenehe-ai-studio/

Every push to `main` triggers the same validation and deployment workflow.

## Included in the current MVP

- Amharic / English interface toggle.
- Story development, logline, premise, synopsis and three-act structure.
- Editable Amharic screenplay with Fountain export and browser print-to-PDF.
- Character Bible with appearance, wardrobe and continuity notes.
- Scene breakdown and shot list with CSV export.
- Storyboard prompt builder with framing and character continuity notes.
- Production checklist and Amharic human-review checklist.
- Local project save, JSON backup and restore.
- Installable PWA and offline cache after the first successful visit.

## Model and AI status

The current version is a film pre-production workspace; it does **not** currently run an LLM, text-to-image, text-to-video, or speech-generation model.

The Google Gemma 4 E2B Mobile QAT repository is listed as an open model reference only:
https://huggingface.co/google/gemma-4-E2B-it-qat-mobile-transformers

No hosted inference provider is configured for that checkpoint. Do not paste a Hugging Face access token into browser code or commit one to this public repository.

## Privacy and storage

Project content is stored in the current browser's localStorage. It is not synchronized to a server or user account. Export a JSON backup regularly. This is a public repository and public website: never commit confidential scripts, private user data, or access tokens.

## Validation

The deployment workflow runs:
- `npm test` — six tests covering Ethiopic Unicode preservation, screenplay export, storyboard prompts, scene/shot linkage, CSV escaping and project backup/restore.
- `npm run check` — JavaScript syntax checks for the application modules.
- ZIP integrity and required static asset checks.

## License

Application source is MIT licensed. The referenced Gemma model and its weights remain under the license and notices in Google's model repository; this project does not redistribute model weights.
