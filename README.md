# Trip Split — Group Travel Expense & UPI Settlement Platform

**Trip Split** is a full-stack MERN group travel expense management platform built around exact integer-paise accounting, a mathematically verified minimum-settlement solver, safe P2P UPI payment handoffs, OCR receipt scanning, and Socket.IO real-time collaboration.

---

## Key Features
- **Immersive Travel-Fintech UI:** Full-screen atmospheric travel photography, reduced-motion-safe Framer Motion animations (gliding plane, dotted flight paths, drifting clouds, floating hot-air balloons, suitcase & passport vector art), *Fraunces* + *Plus Jakarta Sans* editorial typography, responsive sidebar & mobile bottom navigation, and zero destination-recommendation clutter.
- **Trip & Group Budget Management:** Users control their own travel plans with optional destination labels, integer-paise group budgets (`budgetPaise`), multi-currency selectors, live remaining-budget bars, and non-blocking visual budget warnings (`>= 80%` approaching / `> 100%` exceeded).
- **Authentication & RBAC:** Bcrypt password hashing, HTTP-only JWT cookies, protected routes, owner vs. member permissions, and HMAC-SHA256 signed/rotatable trip invitation links (`/invite/:token`).
- **Expense Management & Audit Trail:** Equal splits with deterministic remainder distribution, custom splits with exact sum validation, multi-currency conversion at explicit exchange rates into integer INR paise, receipt image upload + Tesseract OCR extraction, filtering, sorting, chronological `auditTrail` history (`created` / `updated`), and optimistic concurrency (`409 Conflict` recovery).
- **Exact Minimum-Settlement Algorithm:**
  - Enforces strict `sum(balances) === 0` invariant in integer paise.
  - Cancels exact opposite pairs in $O(K)$, then solves $K_{\text{rem}} \le 16$ via **Exact Bitmask Dynamic Programming** (partitioning balances into the maximum number of disjoint zero-sum subsets), guaranteeing the true mathematical minimum (e.g., 2 independent groups of 3 settle in 4 payments instead of greedy's 5).
  - For $K_{\text{rem}} > 16$, falls back to pair-reduced greedy matching and explicitly reports `isGuaranteedMinimum: false`.
- **UPI Rules & Real-Time Sync:** UPI ID verification workflow, P2P-safe UPI guidance with one-click copy fallbacks (never falsely claiming universal prefilled-amount P2P deep-link support), manual settlement confirmation with immutable audit history, and authenticated Socket.IO live sync.
- **Analytics & Shareable Summary:** Interactive category donut chart, trip spend bars, member Paid vs. Fair Share chart, daily spend trend, statistical insights, and printable/copyable `/trips/:tripId/summary`.

---

## Project Structure
```text
tripsplit/
├── client/                 # React + Vite + React Router + Axios + Socket.IO client
│   ├── Dockerfile
│   ├── vercel.json
│   └── src/
│       ├── components/     # AppShell, TripCard, AddExpenseModal, ExpenseTimelineRow, TravelSkyDecor, SmartImage, AnimatedCounter, StateViews
│       ├── context/        # TripContext (Auth, budget metrics, API sync, Socket.IO status & listeners)
│       ├── pages/          # Landing, Auth, Dashboard, MyTrips, TripDetails, TripSummary, Expenses, Settlements, Analytics, Profile, JoinTrip
│       ├── services/       # Axios API client & Socket.IO connector
│       ├── styles/         # Design tokens & global styles
│       └── utils/          # Integer paise math, currency FX, Bitmask DP solver, normalizers
├── server/                 # Node.js + Express + Mongoose + Socket.IO API
│   ├── Dockerfile
│   └── src/
│       ├── config/         # Env & MongoDB connection
│       ├── controllers/    # Auth, User/UPI, Trip, Invite, Expense/OCR, Settlement, Analytics
│       ├── middleware/     # JWT auth, RBAC, Multer upload, Zod validation, centralized error handler
│       ├── models/         # User, Trip, TripMember, Expense, Settlement
│       ├── routes/         # REST route definitions
│       ├── socket/         # Authenticated Socket.IO rooms & emitters
│       ├── utils/          # Paise math, Bitmask DP solver, OCR receipt parser, FX converter
│       └── validators/     # Zod schemas
├── docs/
│   └── API.md              # Full REST & Socket.IO specification
├── docker-compose.yml
└── render.yaml
```

---

## Local Development Setup

### Prerequisites
- Node.js 20+ (tested on Node v24.16.0)
- MongoDB 7+ (local `mongod` or a **MongoDB Atlas** connection string)

### 1. Configure Backend (`server/.env`)
```bash
cd server
cp .env.example .env
# Edit .env and set MONGODB_URI, JWT_SECRET, INVITE_SECRET
npm install
npm run dev
```

### 2. Configure Frontend (`client/`)
```bash
cd client
npm install
npm run dev
```
Open `http://localhost:5173`. The Vite dev server automatically proxies `/api` and `/socket.io` to `http://localhost:5000`.

---

## Running Tests
Both packages use **Vitest** (plus **Supertest** & **mongodb-memory-server** on the backend, and **React Testing Library** on the frontend):

```bash
# Backend integration + algorithm + Socket.IO tests
cd server
npm test

# Frontend unit + page + production build checks
cd client
npm test
npm run build
```

---

## Production Deployment Guide

### 1. MongoDB Atlas Setup
1. Create a free M0 cluster on MongoDB Atlas and create a database user.
2. Under **Network Access**, allow your Render/cloud outbound IP (or `0.0.0.0/0` for dynamic PaaS IPs with strong credentials).
3. Copy the SRV connection string into `MONGODB_URI`.

### 2. Backend Deployment (Render / Docker)
- Use the included [render.yaml](render.yaml) or [server/Dockerfile](server/Dockerfile).
- Set environment variables from [server/.env.production.example](server/.env.production.example):
  - `NODE_ENV=production`
  - `MONGODB_URI=<your-atlas-uri>`
  - `CLIENT_ORIGIN=https://<your-vercel-domain>`
  - `JWT_SECRET` & `INVITE_SECRET` (64+ char random secrets)
- Health check endpoint: `GET /api/health`.

### 3. Frontend Deployment (Vercel / Docker)
- Deploy `client/` with build command `npm run build` and output directory `dist`.
- [client/vercel.json](client/vercel.json) handles SPA client-side routing (`/(.*) -> /index.html`).
- Set `VITE_API_URL=https://<your-render-api>/api` and `VITE_SOCKET_URL=https://<your-render-api>` from [client/.env.production.example](client/.env.production.example).

### 4. Local Docker Full-Stack Run
```bash
docker compose up --build
```
