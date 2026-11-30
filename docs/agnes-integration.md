# Agnes in Novum AI Studio

Run from this checkout:

```sh
./run.sh
```

The launcher starts Agnes on `127.0.0.1:8765`, waits for its health check, and starts the studio on `127.0.0.1:3000`. It does not overwrite your settings, install system packages, or report a failed process as running. It stops only the Agnes process that it started. If you already run Agnes elsewhere, set `AGNES_BASE_URL` in the environment or `.env.local`.

Open `http://127.0.0.1:3000/?section=agnes`. Enter your Agnes key and select its matching API domain under **Connection and API key**. The key is saved in Agnes, not browser storage.

## Setup when dependencies are missing

Install studio packages with `npm ci`. For Agnes, create its virtual environment and install its own requirements:

```sh
cd /path/to/agnes-video-generator
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
```

The launcher uses `AGNES_PYTHON`, Agnes's `.venv/bin/python`, or the existing `$HOME/agnes-venv/bin/python`, in that order. Set `AGNES_DIR` if Agnes is elsewhere. `STUDIO_PORT` defaults to 3000 and `AGNES_PORT` defaults to 8765.

## Connected features

| Feature | Actual implementation |
| --- | --- |
| Single video | Agnes task submission, saved task ID, status polling, stop/resume, file delivery |
| Image | Agnes image generation, saved task and image file; the request waits for generation |
| Story, manuscript, presenter, poetry | Real Agnes multipart task endpoints; English narration settings; image references where exposed |
| Video workflow triggers | POST `/api/automations` with `event` and `prompt`; starts a real Agnes task and returns its saved ID |
| Speech | Edge TTS through Agnes; returns audio bytes only after successful synthesis |
| Music | MusicGen on Replicate using the published version; requires a token and account credit; polls the real prediction |
| Chat, prompt rewriting, HTML assistance | Actual LM Studio/Ollama model discovery; explicit OpenRouter/Groq requests also supported |
| Video editing and combining | Local file upload, ordering, trimming, canvas/audio rendering and MediaRecorder export in the browser |
| ARDI Security | Link to the separate existing ARDI Security application; this studio does not fabricate scan reports |

Supported workflow events: `video.requested`, `story.requested`, `manuscript.requested`, `poetry.requested`. The webhook returns 202 only after Agnes accepts the task. Repeated events create separate jobs; callers must avoid resending an event after a successful submission. There is no scheduler, email sender, or general system-command executor.

The video editor exports at playback speed to 1280 × 720, preserves source proportions with black borders, and includes source audio. Keep the tab visible. Its container depends on the browser's supported recording format (usually WebM). Voice cloning and multi-speaker podcast assembly are not implemented; their former menu entry now opens speech generation.

Local chat uses LM Studio first and prefers a discovered Gemma model, then Ollama when automatic local mode is selected. An explicitly selected model must exist; it is never silently substituted. Local requests do not fall back to cloud providers.

## Private hosted access

For production/hosted access, set `STUDIO_ACCESS_TOKEN` on the studio server and use HTTPS. Sign in with username `studio` and that password. Production requests are blocked when the password is unset. Development without a password is restricted to localhost requests and the launcher binds to loopback.

`AGNES_BASE_URL`, `AGNES_SERVICE_TOKEN`, local model addresses, and provider environment keys stay on the server. The browser uses same-origin studio routes. A hosted studio needs a privately reachable Agnes service; `127.0.0.1` on Vercel refers to Vercel, not your Mac. Agnes is a long-running Python service and is not bundled into the Next.js deployment. Protect any remote Agnes service behind your private network or authenticated gateway; `AGNES_SERVICE_TOKEN` is forwarded as a Bearer credential to that gateway.

Image generation uses a synchronous upstream endpoint and is limited by the host's request time limit. A disconnected image request does not prove generation failed; check the saved task list before resubmitting. Video generation avoids this limit by creating a job quickly and polling it from the browser. Advanced Agnes settings and manual checkpoint editing are not reproduced by this custom studio form; the upstream Agnes interface remains available separately.

## Verification, 30 November 2026

- Production Next.js build and TypeScript checking: run `npm run build -- --webpack`.
- Route validation and private-access checks without mock services: run `node scripts/check-integration.cjs` after the build.
- The installed Agnes app was invoked directly through its ASGI interface: health/config/tasks/voice catalogue responded HTTP 200. No API key was configured, and generation endpoints correctly rejected requests with HTTP 400.
- The bundled ffmpeg processed real frames successfully.
- Live Chrome test after the user started the services: LM Studio Gemma returned “Studio connection works.” through the studio chat. A legitimate browser write initially failed because Next normalized 127.0.0.1 to localhost internally; both origin guards now compare with the request Host, retaining rejection of cross-site writes. The exact hostname regression is covered by the 13 integration checks.
- Live Speech Studio test: Edge TTS produced a 3.096-second audio file, browser readyState was 4, and pressing Play switched the control to Pause.
- Keyboard task selection changed the Agnes form to Poetry. The skip link focused main-content. Removed a duplicate nested main landmark and the unsupported “14 Free OSS Models” footer claim.
- Agnes connection and model configuration loaded successfully. After configuring the key, a real 1024 × 1024 image completed (task 3327dd2ca832) and loaded in Chrome with naturalWidth/naturalHeight 1024. Video task 415cd2f6c575 reached the provider but encountered video_queue_full HTTP 503; retries are visible in the task panel. Completed video output remains unverified. Music is unverified without a Replicate token. Video export is unverified: Chrome automation could not select a local file because extension file-URL access is disabled. No provider output was fabricated.

A successful build is not evidence of successful model generation. Final acceptance requires entering the key, generating an actual clip and image, playing/downloading both, testing speech/music with reachable providers, and exporting real uploaded clips in a browser.

Video duration in the studio and JSON video route is restricted to 4–12 seconds, matching the official Video 2.5 and Flash documentation. The backend already sends seconds as a string, uses the resolution tier and aspect ratio fields, retains video_id, and polls with model_name. The default remains agnes-video-2.5-flash; the paid 2.5 model is not selected automatically.
