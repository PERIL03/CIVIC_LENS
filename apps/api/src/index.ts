import express from 'express';
import cors from 'cors';
import multer from 'multer';
import sharp from 'sharp';
import fetch from 'node-fetch';
import { z } from 'zod';
import { getUserKey, haversineKm } from './util.js';
// import { dbEnabled, listNearbyIssues, mergeOrInsertIssue, upvoteIssue } from './db.js';

type IssueRecord = {
  id: string;
  lat: number;
  lng: number;
  note?: string;
  ai: any;
  createdAt: string;
  upvotes: number;
};

const ISSUES: IssueRecord[] = [];

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

const upload = multer({ storage: multer.memoryStorage() });

const ReportSchema = z.object({
  lat: z.number(),
  lng: z.number(),
  // optional user-provided note
  note: z.string().max(500).optional(),
});

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

// Minimal in-memory auth stub: in prod we'll verify Aadhaar via OTP gateway
app.post('/auth/aadhaar/verify-otp', async (req, res) => {
  // For hackathon demo: accept any 6-digit code and return a signed demo token
  const { aadhaar, otp } = req.body ?? {};
  if (!aadhaar || !otp || String(otp).length !== 6) {
    return res.status(400).json({ error: 'Invalid request' });
  }
  // In a real setup, integrate with UIDAI ASA through a licensed provider (not free)
  // For demo we mint a JWT-less opaque token
  const token = `demo_${aadhaar}_token`;
  return res.json({ token });
});

// Upload civic issue image + geotag, returns AI metadata
app.post('/issues', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Image is required' });
    const parsed = ReportSchema.safeParse({
      lat: Number(req.body.lat),
      lng: Number(req.body.lng),
      note: req.body.note,
    });
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

    // Downscale to reduce inference cost
    const webpBuffer = await sharp(req.file.buffer).resize(1024, 1024, { fit: 'inside' }).webp({ quality: 80 }).toBuffer();

    // Call our Python microservice (to be added) for caption + hashtags + classifiers
    const pyUrl = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8001/infer';
    const aiResp = await fetch(pyUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/octet-stream' },
      body: webpBuffer,
    });
    if (!aiResp.ok) {
      const text = await aiResp.text();
      return res.status(502).json({ error: 'AI service failed', detail: text });
    }
    const ai = await aiResp.json();

    // If DB configured (Supabase), merge/insert there; else use in-memory fallback
    // if (dbEnabled()) {
    //   const saved = await mergeOrInsertIssue({ lat: parsed.data.lat, lng: parsed.data.lng, note: parsed.data.note, ai });
    //   return res.status(201).json({ id: saved.id, lat: saved.lat, lng: saved.lng, note: saved.note ?? undefined, ai: saved.ai, createdAt: saved.created_at, upvotes: 0 });
    // }

    // Deduplicate by proximity and civic_issue label (simple 300m radius)
    const existing = ISSUES.find(
      (i) => i.ai?.civic_issue === ai.civic_issue && haversineKm(i.lat, i.lng, parsed.data.lat, parsed.data.lng) <= 0.3,
    );
    if (existing) {
      // Merge by bumping timestamp and maybe note
      existing.createdAt = new Date().toISOString();
      if (parsed.data.note) existing.note = parsed.data.note;
      return res.status(200).json(existing);
    }

    // Persist in-memory
    const id = `issue_${Date.now()}`;
    const record: IssueRecord = { id, ...parsed.data, ai, createdAt: new Date().toISOString(), upvotes: 0 };
    ISSUES.push(record);

    return res.status(201).json(record);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Internal error' });
  }
});

// List issues near a lat/lng within 7km (geofence upvotes scope)
app.get('/issues/nearby', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const radiusKm = Number(req.query.radiusKm ?? 7);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return res.status(400).json({ error: 'lat,lng required' });
  
  // if (dbEnabled()) {
  //   try {
  //     const items = await listNearbyIssues(lat, lng, radiusKm);
  //     return res.json({ items, radiusKm });
  //   } catch (e) {
  //     return res.status(500).json({ error: 'DB error' });
  //   }
  // }
  
  const items = ISSUES.filter((i) => haversineKm(lat, lng, i.lat, i.lng) <= radiusKm).sort((a, b) => b.upvotes - a.upvotes);
  return res.json({ items, radiusKm });
});

// Upvote within geofence 7km; locals only
app.post('/issues/:id/upvote', async (req, res) => {
  const id = String(req.params.id);
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return res.status(400).json({ error: 'lat,lng required' });
  
  const key = getUserKey(req);
  if (!key) return res.status(401).json({ error: 'Auth required' });
  
  // if (dbEnabled()) {
  //   try {
  //     const upvotes = await upvoteIssue(id, key, lat, lng);
  //     return res.json({ ok: true, upvotes });
  //   } catch (e: any) {
  //     const status = e?.status || 500;
  //     return res.status(status).json({ error: e?.message || 'DB error' });
  //   }
  // }
  
  const issue = ISSUES.find((i) => i.id === id);
  if (!issue) return res.status(404).json({ error: 'Not found' });
  const d = haversineKm(lat, lng, issue.lat, issue.lng);
  if (d > 7) return res.status(403).json({ error: 'Outside geofence' });
  // Prevent multi-upvote by same token (demo)
  // @ts-ignore
  if (!issue._upvoters) issue._upvoters = new Set<string>();
  // @ts-ignore
  if (issue._upvoters.has(key)) return res.status(409).json({ error: 'Already upvoted' });
  // @ts-ignore
  issue._upvoters.add(key);
  issue.upvotes += 1;
  return res.json({ ok: true, upvotes: issue.upvotes });
});

// Admin view: top issues city-wide
app.get('/admin/top', async (_req, res) => {
  const items = [...ISSUES].sort((a, b) => b.upvotes - a.upvotes).slice(0, 50);
  return res.json({ items });
});

const port = Number(process.env.PORT || 4000);
app.listen(port, '0.0.0.0', () => {
  console.log(`API listening on 0.0.0.0:${port}`);
});

