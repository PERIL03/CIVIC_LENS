# Civic Lens - Deployment Guide

## 🚀 Quick Start (All Services Running)

Your Civic Lens is now fully operational with:
- ✅ AI Service (FastAPI + your .pth models) on port 8000
- ✅ API (Node.js + Supabase) on port 4000  
- ✅ Web Dashboard (Next.js) on port 3000
- ✅ Mobile App (Expo) ready for QR scan

## 📱 Mobile App Demo
1. Open Expo Go on your phone
2. Scan the QR code from terminal (should be visible)
3. Flow: Aadhaar verify → Camera → Submit → See AI results

## 🌐 Web Dashboard Demo
- **Nearby Issues**: http://localhost:3000
- **Municipal Admin**: http://localhost:3000/admin

## 🔧 API Endpoints (Test with curl)
```bash
# Verify Aadhaar (demo)
curl -X POST http://127.0.0.1:4000/auth/aadhaar/verify-otp \
  -H 'content-type: application/json' \
  -d '{"aadhaar":"123456789012","otp":"123456"}'

# Submit issue
curl -X POST http://127.0.0.1:4000/issues \
  -H 'Authorization: Bearer demo_123456789012_token' \
  -F lat=28.6139 -F lng=77.2090 -F note='Test' \
  -F image=@/Users/rishuraj/Desktop/Civic-Lens/tmp_test.png

# View nearby issues
curl http://127.0.0.1:4000/issues/nearby?lat=28.614&lng=77.209&radiusKm=7

# Upvote (within 7km geofence)
curl -X POST 'http://127.0.0.1:4000/issues/{issue_id}/upvote?lat=28.6139&lng=77.2090' \
  -H 'Authorization: Bearer demo_123456789012_token'

# Admin top issues
curl http://127.0.0.1:4000/admin/top
```

## 🎯 Demo Features
- **AI Integration**: BLIP captioning + your 3 classifiers (.pth models)
- **Geofencing**: 7km radius for upvotes, 300m deduplication
- **Persistence**: Supabase database with issues and upvotes
- **Real-time**: Web dashboards show live data
- **Mobile-first**: Camera capture with geolocation

## 🔒 Security Notes
- Aadhaar verification is demo-only (stub)
- Supabase anon key should be rotated after demo
- No rate limiting in demo (add for production)

## 📊 Database Schema
- `issues`: id, lat, lng, note, ai (jsonb), created_at
- `upvotes`: issue_id, user_key, created_at (unique constraint)

## 🚀 Production Deployment
- **AI Service**: Railway/Render (container)
- **API**: Railway/Render (Node.js)
- **Web**: Vercel (Next.js)
- **Mobile**: Expo build for Android
- **Database**: Supabase (already configured)

## 🎉 Hackathon Ready!
Your Civic Lens is fully functional for demo. All core features work:
- Image capture → AI analysis → Database storage → Geofenced upvotes → Admin dashboard 