# Cat Detector

A full-stack cat detection system that identifies whether the cat approaching your cat flap is yours — or an intruder. Built on a polyglot monorepo with an edge ML model, cloud storage, and a web dashboard.

> **Origin story:** My neighbor's cat kept sneaking in through our cat flap. This is the result.

<!-- Add a screenshot or demo GIF here -->

## How it works

```
┌─────────────────────────────────────────────────────────────────┐
│  Edge Device (Pi / TPU board)                                   │
│                                                                 │
│  Camera → YOLOv11n (NCNN) → Detection logic                    │
│              ↓ stranger cat confirmed                           │
│         Ultrasonic deterrent + upload to S3                     │
└──────────────────────────┬──────────────────────────────────────┘
                           │ JPEG + metadata key
                           ▼
                       AWS S3
                           │ presigned URLs
                           ▼
               ┌───────────────────────┐
               │   NestJS Backend      │
               │   - Event grouping    │
               │   - Paginated API     │
               │   - Roboflow proxy    │
               └──────────┬────────────┘
                          │
                          ▼
               ┌───────────────────────┐
               │   React Frontend      │
               │   - Event timeline    │
               │   - Per-image labels  │
               │   - Roboflow upload   │
               └───────────────────────┘
```

**Detection logic:** The edge device runs a fine-tuned YOLOv11n model in NCNN format. It counts consecutive "stranger cat" frames — only after `N` confirmations does it trigger the deterrent and save the image, avoiding false positives from passing animals.

**ML pipeline:** Images are uploaded from the web UI to [Roboflow](https://roboflow.com) for annotation. A new model is trained and exported to NCNN format for the next deployment.

## Stack

| Layer | Tech |
|---|---|
| Edge inference | Python · YOLOv11n · NCNN · OpenCV · picamera2 |
| Audio deterrent | pydub · numpy (ultrasonic WAV generation) |
| Cloud storage | AWS S3 · boto3 |
| Backend | NestJS · TypeScript · AWS SDK v3 |
| Frontend | React 19 · Vite · Tailwind CSS |
| ML training | Ultralytics · Roboflow |
| Monorepo tooling | [mise-en-place](https://mise.jdx.dev) (Node 24 + Python 3.11) |

## Project structure

```
cat-detector-monorepo/
├── apps/
│   ├── frontend/          # React + Vite dashboard
│   ├── backend/           # NestJS REST API
│   └── cat-detection/     # Python edge app
│       ├── cat_detection.py          # Main loop (camera → YOLO → action)
│       ├── cat_detection_action.py   # Detection state machine + upload
│       ├── aws.py                    # S3 client
│       ├── noise_generator.py        # Ultrasonic deterrent audio
│       ├── models/                   # Trained model weights
│       │   ├── best.pt               # PyTorch checkpoint
│       │   └── best_ncnn_model/      # NCNN export (runs on Pi/TPU)
│       ├── scripts/                  # Dev tooling (training, benchmarking)
│       ├── assets/                   # scare_sound.wav
│       └── deploy/                   # autostart.sh for the device
├── mise.toml              # Root toolchain config (Node + Python versions)
└── package.json           # JS workspace
```

## Getting started

### Prerequisites

- [mise](https://mise.jdx.dev/getting-started.html) installed
- AWS account with an S3 bucket
- Roboflow account (for annotation workflow)

### 1. Install toolchain & dependencies

```bash
mise install          # installs Node 24 + Python 3.11
npm install           # JS dependencies
cd apps/cat-detection && uv sync   # Python dependencies
```

### 2. Configure environment

```bash
# Backend
cp apps/backend/.env.example apps/backend/.env

# Frontend (optional, defaults to http://localhost:3000)
cp apps/frontend/.env.example apps/frontend/.env

# Cat detection
cp apps/cat-detection/.env.example apps/cat-detection/.env
```

Fill in your AWS credentials and Roboflow API key in the backend and cat-detection `.env` files.

### 3. Run locally

```bash
# Frontend (http://localhost:4200)
mise run //apps/frontend:dev

# Backend (http://localhost:3000)
mise run //apps/backend:dev
```

Or start both at once via VS Code: **Terminal → Run Task → Start all (frontend + backend)**

### 4. Edge device setup

On the Raspberry Pi (or any board with a camera):

```bash
git clone <this-repo>
cd cat-detector-monorepo/apps/cat-detection
uv sync
cp .env.example .env   # fill in credentials

# Run
uv run python cat_detection.py

# Autostart on boot — adapt deploy/autostart.sh for your checkout path and run it via systemd or crontab
```

The model runs NCNN inference (`models/best_ncnn_model/`) — no GPU required.

## ML training workflow

1. Detections appear in the web UI → click **Roboflow ↑** on any image to send it for annotation
2. Annotate in Roboflow (or use the auto-label feature)
3. From the monorepo root: `mise run //apps/cat-detection:train`
4. The script downloads the latest Roboflow version, trains YOLOv11n, and saves the new weights to `models/best.pt`
5. Export to NCNN: `mise run //apps/cat-detection:export` and deploy to the edge device

## Web UI

The dashboard groups detections into **events** (images taken within 2 minutes of each other).

- **Event grid** — thumbnail cards sorted newest-first, paginated
- **Event detail** — each image shows the detected class, confidence score, and timestamp
- **Roboflow upload** — one click to send any image to your annotation dataset
- **Archive / Delete** — manage events per day

## Notes

- The edge detection intentionally uses a small model (YOLOv11**n** — nano) for latency. A Raspberry Pi 4 runs at ~8 FPS with NCNN. A board with a TPU (Coral, Hailo) would push this significantly higher.
- The "stranger cat" confirmation threshold (`CONFIRMATION_COUNT = 5`) prevents false positives from brief appearances.
- Presigned S3 URLs expire after 1 hour — refresh the page if images stop loading.
