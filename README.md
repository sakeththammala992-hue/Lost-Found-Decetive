# The Lost & Found Detective

AI-Powered Intelligent Lost & Found Platform with Computer Vision, Embedding-Based Matching, Private Ownership Verification, Automated Notifications, and a 4-Agent Collaboration Pipeline.

## Architecture
- **Frontend**: React 18 + Vite + Tailwind CSS + Framer Motion + Lucide React + Recharts (`frontend/`)
- **Backend**: Node.js + Express + Mongoose + JWT + Multer + Nodemailer (`backend/`)
- **Database**: MongoDB Atlas (`User`, `Item`, `Match`, `Verification`, `Notification`, `Recovery`, `AgentLog`)
- **AI & Multi-Agent System**:
  1. `MatchingAgent` — Vision AI feature extraction + vector embedding cosine similarity + multi-factor scoring
  2. `OwnershipVerificationAgent` — Generates private non-leaking verification challenges and scores responses
  3. `NotificationAgent` — Dispatches match, verification, and recovery alerts (in-app + optional SMTP email)
  4. `RecoveryCoordinationAgent` — Manages 6-char security pickup codes, handoff scheduling, and recovery chat

## Local Setup

### 1. Backend
```bash
cd backend
cp .env.example .env
# Edit .env with your MONGODB_URI, JWT_SECRET, and GEMINI_API_KEY (or OPENAI_API_KEY)
npm install
npm run seed:admin
npm run dev
```

### 2. Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

### 3. Tests
```bash
cd backend
npm test
```
