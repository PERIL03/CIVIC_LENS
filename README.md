# Civic Lens

Civic Lens is a civic issue reporting platform with:

- Mobile app (Expo/React Native) for Aadhaar OTP demo verification, photo capture, and issue submission
- AI microservice (FastAPI + PyTorch + BLIP) for captioning, hashtags, and classification
- API service (Express + TypeScript) for issue ingestion, geofenced upvotes, and admin listing
- Web dashboard (Next.js) for nearby issues and municipal priority view

## Current Project Layout

```text
apps/
	ai-service/            # FastAPI AI service
	api/                   # Express TypeScript backend
	mobile/                # Main Expo app (active)
	web/                   # Next.js dashboard (active)
	civic-lens-working/    # Alternate Expo app variant
infra/
	supabase/
		schema.sql           # SQL schema for issues/upvotes

*.pth model files at repo root (used by AI service)
civiclens-02.ipynb notebook (training/experimentation)
```

## What Works Today

- Aadhaar OTP endpoint (demo stub) returns a demo token
- Image upload pipeline from mobile to API
- AI inference for:
	- image caption
	- hashtag generation
	- civic issue class
	- department class
	- real vs fake prediction
- Nearby issue feed with radius filtering
- Upvote with geofence check (7 km) and duplicate-vote prevention per user token
- Admin endpoint to list top issues

## Prerequisites

- Node.js 20+
- npm (or pnpm)
- Python 3.10 to 3.12
- Expo Go on Android/iOS for mobile demo

## 1) Run AI Service

From repo root:

```bash
cd apps/ai-service
python -m venv ../../.venv
source ../../.venv/bin/activate
pip install --upgrade pip
pip install fastapi uvicorn torch torchvision transformers timm pillow numpy nltk
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Health check:

```bash
curl http://127.0.0.1:8000/health
```

Notes:

- AI service auto-discovers model files like:
	- real_vs_fake_classifier.pth / real_vs_fake_classifier (1).pth
	- civic_issue_classifier.pth / civic_issue_classifier (1).pth
	- department_classifier.pth / department_classifier (1).pth
- You can set MODEL_DIR to point to a custom model folder.

## 2) Run API Service

```bash
cd apps/api
npm install
npm run dev
```

Default server:

- http://127.0.0.1:4000

Important env vars:

- PORT (default: 4000)
- AI_SERVICE_URL (recommended: http://127.0.0.1:8000/infer)
- SUPABASE_URL and SUPABASE_ANON_KEY (optional for persistence wiring)

Note: current API code defaults AI_SERVICE_URL to port 8001 if env is not set. Set AI_SERVICE_URL explicitly to avoid mismatch:

```bash
AI_SERVICE_URL=http://127.0.0.1:8000/infer npm run dev
```

## 3) Run Web Dashboard

```bash
cd apps/web
npm install
npm run dev
```

Open:

- Nearby issues: http://localhost:3000
- Admin dashboard: http://localhost:3000/admin

## 4) Run Mobile App (Primary)

```bash
cd apps/mobile
npm install
npm start
```

Then scan QR with Expo Go.

Before testing on phone, update API base URL in apps/mobile/App.js to your laptop LAN IP:

- from: http://192.168.x.x:4000
- to: your current machine IP on same Wi-Fi

## API Endpoints

- GET /health
- POST /auth/aadhaar/verify-otp
- POST /issues (multipart: image, lat, lng, note?)
- GET /issues/nearby?lat=...&lng=...&radiusKm=7
- POST /issues/:id/upvote?lat=...&lng=...
- GET /admin/top

Example Aadhaar verification request:

```bash
curl -X POST http://127.0.0.1:4000/auth/aadhaar/verify-otp \
	-H 'content-type: application/json' \
	-d '{"aadhaar":"123456789012","otp":"123456"}'
```

## Supabase Schema

Schema file: infra/supabase/schema.sql

Creates:

- issues table
- upvotes table
- indexes for created_at and civic_issue JSON path

Current API runtime uses in-memory storage by default. Supabase helper functions exist in apps/api/src/db.ts but are not yet enabled in apps/api/src/index.ts.

## Demo Credentials and Notes

- Demo Aadhaar: any 12-digit number
- Demo OTP: any 6-digit number
- Aadhaar flow is a hackathon stub, not production UIDAI integration

## Known Gaps

- No production auth/JWT signing yet
- No rate limiting yet
- Supabase persistence path is scaffolded but currently commented out in API route handlers
- Mobile and web currently use hardcoded API URLs

## GitHub Update Workflow

From repo root:

```bash
git status
git add README.md
git commit -m "docs: refresh README with current architecture and run guide"
git push origin <your-branch>
```

If pushing to main directly:

```bash
git push origin main
```
