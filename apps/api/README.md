## Civic Lens API

Dev:
```
npm i
npm run dev
```

Config via env:
- `PORT` (default 4000)
- `AI_SERVICE_URL` (default http://127.0.0.1:8000/infer)
- `SUPABASE_URL`, `SUPABASE_ANON_KEY` to enable persistence

Endpoints:
- `POST /auth/aadhaar/verify-otp` → { token }
- `POST /issues` multipart form-data: `image`, `lat`, `lng`, `note?`
- `GET /issues/nearby?lat&lng&radiusKm=7`
- `POST /issues/:id/upvote?lat&lng` (Authorization: Bearer token)
- `GET /admin/top`
