# Local and Kaggle generation workflows

## Kaggle Film Factory (recommended free GPU batch path)

- Notebook: [Antenehe AI STUDIO Film Factory](../kaggle/antenehe_film_factory.ipynb)
- Model: Wan2.1 T2V 1.3B Diffusers, Apache-2.0.
- Use: export the Studio project ZIP, attach it as a private Kaggle Dataset, run the notebook on a GPU session, then import the generated final.mp4 into Final Video Editor.
- The notebook supports sequential scene clips, checkpointed outputs, automatic low-memory retry, FFmpeg assembly, optional Amharic OmniVoice narration (disabled by default), and a downloadable result ZIP.
- Kaggle is a temporary batch worker, not a persistent production API. GPU availability, queue and weekly quota vary. Start with one shot; increase only after a successful test.
- The notebook is syntax-validated in CI, but it has not yet been executed against the user's Kaggle account or GPU session. Do not claim a render until the user runs it and confirms the output.

## Optional and legacy local ComfyUI workflows

These ComfyUI JSON examples are not executed by Antenehe AI STUDIO's browser application.

- `wan2.2-ti2v-5b-api.json`: retained legacy Wan2.2 image-to-video example. Requires a compatible local ComfyUI installation, Wan2.2 model weights, VAE, text encoder and supported nodes. It is not the Kaggle Film Factory model.
- `z-image-turbo-api.json`: optional local ComfyUI image workflow. It requires matching model assets and node setup.

## Hosted fallback

The active hosted AI Media Lab video fallback is LTX-Video 0.9.8 through the community Hugging Face Space. Its model card lists the license as `other`; review current upstream terms before commercial use. Hosted Space quotas, queues and availability are not guaranteed. The hosted fallback must never be treated as the primary production dependency.

For Wan2.1 model setup and resolution guidance, see the [official model card](https://huggingface.co/Wan-AI/Wan2.1-T2V-1.3B-Diffusers).