# Disaster Intelligence Copilot

An AI-powered decision intelligence platform for public safety and disaster response. Built for the Google Gen AI Hackathon.

## 🚀 Features

1. **Live Hazard Map** - Real-time events from NASA EONET (wildfires, floods, storms, volcanoes) and USGS Earthquakes
2. **Citizen Report Intake** - Text + photo reports with AI triage (Gemini 1.5 Flash)
3. **RAG-Grounded Q&A Copilot** - Ask safety questions, get answers from NDMA guidelines + live data
4. **Surge Detection** - Anomaly alerts for unusual report spikes
5. **Responder Dashboard** - Triage queue with urgency sorting, acknowledgment workflow

## 🛠 Tech Stack

- **Frontend**: React 18 + Vite + Tailwind CSS + Leaflet.js
- **Backend**: Node.js + Express
- **Database/Auth/Hosting**: Firebase Spark Plan (Firestore, Auth, Hosting, Storage)
- **AI**: Google Gemini API (gemini-1.5-flash for text/vision, text-embedding-004 for RAG)
- **External APIs**: NASA EONET, USGS Earthquakes, ReliefWeb (all free, no keys)
- **Maps**: Leaflet + OpenStreetMap (free, no key)

## 🌐 Vercel Deployment

This repo is now set up for a single Vercel deployment:

- Frontend: Vite build output from `client/dist`
- Backend: Express app exposed through Vercel serverless functions under `/api/*`
- SPA routing: React Router deep links rewrite to `index.html`
- The client uses relative `/api/*` calls, so you do not need a separate `VITE_API_URL` for this setup.

Required Vercel environment variables:

- `GEMINI_API_KEY`
- `FIREBASE_SERVICE_ACCOUNT`
- Any Firebase client-side values used by `client/.env`

Recommended Vercel project settings:

1. Import the repository root as the project.
2. Keep the default branch you want to deploy from.
3. Build command: `npm run build --workspace=client`.
4. Output directory: `client/dist`.
5. Do not override the root directory unless you also move `vercel.json` and the `api/` folder.

## 📋 Prerequisites

- Node.js 18+
- Firebase CLI (`npm install -g firebase-tools`)
- Google AI Studio API Key (free, no billing account)
- Firebase Project on Spark Plan

## ⚡ Quick Start

### 1. Clone and Install

```bash
git clone <your-repo>
cd disaster-intelligence-copilot
npm install
cd client && npm install
cd ../server && npm install
```

### 2. Configure Environment

```bash
# Client
cp client/.env.example client/.env
# Edit client/.env with your Firebase config

# Server
cp server/.env.example server/.env
# Edit server/.env with your Firebase service account and Gemini API key
```

### 3. Get API Keys

**Gemini API Key** (Google AI Studio):
1. Go to https://aistudio.google.com/
2. Create API Key
3. Add to `server/.env` as `GEMINI_API_KEY`

**Firebase Service Account**:
1. Firebase Console > Project Settings > Service Accounts
2. Generate New Private Key
3. Copy entire JSON to `server/.env` as `FIREBASE_SERVICE_ACCOUNT`

**Firebase Client Config**:
1. Firebase Console > Project Settings > General > Your Apps > Web App
2. Copy config values to `client/.env`

### 4. Initialize Firebase

```bash
firebase login
firebase init
# Select: Firestore, Hosting, Storage
# Use existing project
# Hosting public directory: client/dist
```

### 5. Deploy Firestore Rules & Indexes

```bash
firebase deploy --only firestore:rules,firestore:indexes,storage
```

### 6. Run Locally

```bash
# Terminal 1 - Frontend
cd client && npm run dev

# Terminal 2 - Backend
cd server && npm run dev

# Or both together from root
npm run dev
```

Visit `http://localhost:5173` for frontend, `http://localhost:3001` for API.

### 7. Deploy to Firebase Hosting

```bash
npm run build
firebase deploy
```

### 8. Deploy to Vercel

```bash
vercel login
vercel
```

Use the repo root as the project directory. Vercel will read `vercel.json`, build the client, and serve `/api/*` through the serverless wrapper.

After the first deploy, open the Vercel project settings and add the environment variables listed above for Production, Preview, and Development as needed.

## 📁 Project Structure

```
disaster-intelligence-copilot/
├── client/                 # React + Vite frontend
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── pages/          # Page components (Map, Report, Copilot, Dashboard)
│   │   ├── services/       # API services, Firebase
│   │   ├── contexts/       # React contexts (Auth)
│   │   ├── hooks/          # Custom hooks
│   │   ├── utils/          # Utility functions
│   │   └── styles/         # Global styles, Tailwind
│   └── public/
├── server/                 # Express backend
│   └── src/
│       └── index.js        # Main server with all API routes
├── firebase.json           # Firebase config
├── firestore.rules         # Security rules
├── firestore.indexes.json  # Composite indexes
├── storage.rules           # Storage rules
└── package.json            # Root workspace config
```

## 🔑 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/events` | Fetch live hazards (EONET + USGS) |
| GET | `/api/reports` | List citizen reports |
| POST | `/api/reports` | Submit new report |
| PATCH | `/api/reports/:id` | Update report status |
| POST | `/api/reports/analyze` | AI triage analysis |
| POST | `/api/ai/summarize-event` | Generate event summary |
| POST | `/api/copilot/chat` | RAG-grounded Q&A |
| GET | `/api/alerts/surge` | Surge detection alerts |

## 🧠 AI Architecture

### Report Triage (Gemini 1.5 Flash)
- Classifies: medical_help, water, food, shelter, search_rescue, infrastructure_damage, security, other
- Urgency: low, medium, high, critical
- Vision analysis for attached photos
- Returns justification + confidence score

### RAG Pipeline (Gemini Embeddings + Firestore)
1. Ingest NDMA/data.gov.in PDFs → chunk → embed → store in Firestore
2. Query embedding → cosine similarity search (in-app, no vector DB)
3. Top-k chunks + live events → Gemini with strict system prompt
4. Answers ONLY from context, cites sources

### Surge Detection
- Rolling 1h vs 24h baseline per category/area
- Triggers alert when count > 3 AND increase > 100%

## 📊 Demo Scenarios

Pre-seeded data for judges:
1. **Flood in NYC** - High urgency infrastructure damage report
2. **Wildfire in LA** - Critical urgency with photo analysis
3. **Earthquake in SF** - Medium urgency, resolved
4. **Surge Alert** - 220% increase in infrastructure_damage reports

## 🏗 Architecture Diagram

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Client    │────▶│   Express   │────▶│  Firebase   │
│  (React)    │     │   Backend   │     │  (Firestore,│
│             │     │             │     │   Auth,     │
└─────────────┘     └──────┬──────┘     │   Storage)  │
                           │            └─────────────┘
                    ┌──────┴──────┐
                    ▼             ▼
            ┌───────────┐  ┌────────────┐
            │  Gemini   │  │  External  │
            │   API     │  │   APIs     │
            │           │  │ (EONET,    │
            │ - Text    │  │  USGS,     │
            │ - Vision  │  │  ReliefWeb)│
            │ - Embed   │  └────────────┘
            └───────────┘
```

## 🔒 Security

- Firebase Auth with custom claims (citizen/responder/admin)
- Firestore rules: citizens create/read own, responders read all/update status
- Input validation on all endpoints
- CORS restricted to frontend origin
- No secrets in client bundle

## 📈 Performance

- Lazy-loaded map components
- Marker clustering for 100+ reports
- Embedding caching in Firestore
- Cosine similarity computed in-memory (small dataset)
- Optimistic UI updates

## 🤝 Contributing

1. Fork the repo
2. Create feature branch
3. Commit changes
4. Push and open PR

## 📄 License

MIT License - see LICENSE file

## 🙏 Acknowledgments

- NASA EONET for hazard data
- USGS for earthquake data
- Google Gemini for AI capabilities
- Firebase for free hosting/backend
- OpenStreetMap for map tiles