<div align="center">

# ✈️ Trip Split — Group Travel Expense & UPI Settlement Platform

**Travel Together. Split Smarter.**  
*A full-stack MERN application that tracks shared trip bills in exact integer paise, finds the mathematically fewest UPI payments, syncs live across devices, and includes a free-tier AI financial assistant.*

[![Live Frontend](https://img.shields.io/badge/Frontend-Vercel-000000?style=for-the-badge&logo=vercel)](https://trip-split-three-gamma.vercel.app)
[![Live API Health](https://img.shields.io/badge/Backend-Render-46E3B7?style=for-the-badge&logo=render)](https://trip-split-e4dv.onrender.com/api/health)
[![MongoDB Atlas](https://img.shields.io/badge/Database-MongoDB_Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/atlas)
[![React 18](https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Node.js & Express](https://img.shields.io/badge/Express-4.21-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://expressjs.com/)

</div>

---

## 📖 Table of Contents

1. [What Is Trip Split? (In Simple Words)](#-what-is-trip-split-in-simple-words)
2. [How the Whole App Is Laid Out (Screen-by-Screen)](#-how-the-whole-app-is-laid-out-screen-by-screen)
3. [System Architecture & Data Flow](#-system-architecture--data-flow)
4. [Key Features Explained Simply](#-key-features-explained-simply)
5. [Technologies Used (And Why Each One Exists)](#-technologies-used-and-why-each-one-exists)
6. [Complete Folder & File Structure](#-complete-folder--file-structure)
7. [Database Models & Relationships](#-database-models--relationships)
8. [REST API Endpoints Overview](#-rest-api-endpoints-overview)
9. [How to Run Locally Step-by-Step](#-how-to-run-locally-step-by-step)
10. [Testing & Verification](#-testing--verification)
11. [Production Deployment (Vercel + Render + Free Email Relay)](#-production-deployment-vercel--render--free-email-relay)
12. [Author](#-author)

---

## 💡 What Is Trip Split? (In Simple Words)

When friends travel together, one person pays for the hotel, someone else pays for cabs, and another person pays for dinner. Tracking all of this in chats or spreadsheets causes confusion and rounding mistakes.

**Trip Split** solves this cleanly:
- **You plan your own trip** (Trip Split never forces itineraries or tourist suggestions—it focuses purely on shared money).
- **Every rupee is stored as integer paise** (`₹100.50 = 10050 paise`) so JavaScript decimals never lose a single paisa.
- **Balances always sum to zero** (`sum(all member net balances) === 0`).
- **Minimum settlement math** calculates the **fewest possible UPI transfers** needed to square everyone up.
- **Real-time updates** refresh expenses, settlements, and notifications automatically for everyone in the trip.

---

## 🖥️ How the Whole App Is Laid Out (Screen-by-Screen)

Trip Split uses a **responsive travel-fintech layout** designed to fit comfortably on both laptops (`1366px+`) and mobile phones (`320px–480px`):

```text
┌───────────────────────────────────────────────────────────────────────────────┐
│ LAPTOP VIEW (AppShell)                                                        │
│ ┌──────────────────────┬────────────────────────────────────────────────────┐ │
│ │ Left Sidebar         │ Top Header Bar                                     │ │
│ │ • Trip Split Logo    │   Page Title + Subtitle   [Action] [🔔 Bell] [User]│ │
│ │ • + Add Expense CTA  ├────────────────────────────────────────────────────┤ │
│ │ • Live Sync Status   │                                                    │ │
│ │ • Navigation Links:  │ Main Content Area                                  │ │
│ │   - Dashboard        │   • Trip Cards / Metrics / Charts / Expense Rows   │ │
│ │   - My Trips         │   • Settlement Queues / QR Modal / AI Chat         │ │
│ │   - Expenses         │                                                    │ │
│ │   - Settlements      │                                                    │ │
│ │   - Analytics        │                                                    │ │
│ │   - TripMate AI      │                                                    │ │
│ │   - Profile/Settings │                                                    │ │
│ │ • User Card & Logout │                                                    │ │
│ └──────────────────────┴────────────────────────────────────────────────────┘ │
└───────────────────────────────────────────────────────────────────────────────┘

┌───────────────────────────────┐
│ MOBILE VIEW (≤ 980px)         │
│ ┌───────────────────────────┐ │
│ │ [☰] Page Title   [🔔] [TS]│ │  <-- Slide-out drawer opens on [☰]
│ ├───────────────────────────┤ │
│ │                           │ │
│ │ Stacked 1-Column Cards    │ │  <-- Zero horizontal overflow
│ │                           │ │
│ ├───────────────────────────┤ │
│ │ [🏠] [🗺️] [🧾] [⇄] [ + ]   │ │  <-- Floating Mobile Bottom Bar
│ └───────────────────────────┘ │
└───────────────────────────────┘
```

### Every Page & Route in the Application

| Route | Page Component | Who Can Access | What It Does |
|---|---|---|---|
| `/` | `LandingPage` | Public | Hero banner with travel visuals, zero-sum metric strip, 3-step overview, feature bento cards, and SaaS footer |
| `/login` | `AuthPage` (`login`) | Public | Email + password login with HTTP-only JWT cookie session |
| `/signup` | `AuthPage` (`signup`) | Public | Account creation with name, email, UPI ID format check, and bcrypt password hashing |
| `/forgot-password` | `AuthPage` (`forgot`) | Public | Sends a 30-minute, single-use reset link to the user's email |
| `/reset-password/:token` | `AuthPage` (`forgot`) | Public | Validates token hash & expiry and sets a new password (invalidating old sessions) |
| `/invite/:token` | `JoinTripPage` | Public preview / Auth join | Verifies HMAC-SHA256 trip invite links and lets signed-in users join safely |
| `/dashboard` | `DashboardPage` | Protected | Welcome banner, live spend KPIs, group budget bar, active/completed trips, recent timeline, settlement queue, category chart, and TripMate AI card |
| `/trips` | `MyTripsPage` | Protected | Create shared trips (destination label optional), set group budgets & currency, filter/search trips, copy invite links |
| `/trips/:tripId` | `TripDetailsPage` | Protected (Trip Members) | Panoramic trip cover, owner edit/delete/member controls, invite rotation/disable, budget status, expense list, member ledger, and full settlement history |
| `/trips/:tripId/summary` | `TripSummaryPage` | Protected (Trip Members) | Shareable financial ledger summary, print view, and **PDF / CSV report download** |
| `/expenses` | `ExpensesPage` | Protected | Search/filter by trip, category, payer, or split mode; sort by date/amount; plus **AI natural-language expense search** |
| `/settlements` | `SettlementsPage` | Protected | Pending minimum transfers, **Pay via UPI** (mobile deep link vs. desktop QR modal), one-click Copy ID/Amount, polite payment reminders, and verification log |
| `/analytics` | `AnalyticsPage` | Protected | Interactive category donut chart, trip comparison bars, Paid vs. Fair Share chart, 7-day trend, and statistical insights |
| `/assistant` | `TripMateAiPage` | Protected | **TripMate AI** conversational ledger assistant, spending advisor, and AI trip summary generator with Markdown tables & code formatting |
| `/profile` | `ProfileSettingsPage` | Protected | Edit profile & avatar color, verify UPI ID, manage notification toggles, change password, export account JSON, or delete account |
| `/privacy`, `/terms`, `/support` | `LegalPages` | Public | Privacy policy, terms of service, and help/FAQ center |

---

## ⚙️ System Architecture & Data Flow

```mermaid
flowchart LR
    User["User Browser / Mobile"] -->|"React 18 + Vite SPA (Vercel)"| UI["Pages & TripContext"]
    UI -->|"HTTPS REST + Cookies (Axios)"| Express["Express.js API (Render)"]
    UI <-->|"Real-Time WebSockets (Socket.IO)"| SocketServer["Socket.IO Rooms (trip:id / user:id)"]
    Express -->|"Auth + RBAC + Zod Validation"| Controllers["Controllers & Business Logic"]
    Controllers -->|"Integer Paise & Bitmask DP"| Ledger["Settlement Solver & Reports"]
    Controllers -->|"Mongoose ODM"| MongoDB[("MongoDB Atlas")]
    Controllers -->|"HTTPS Webhook (Port 443)"| Mailer["Google Apps Script Relay (Free Email)"]
    Controllers -->|"Free-Tier AI APIs"| AI["Groq / Gemini / Ollama"]
    Controllers -->|"WASM OCR Worker"| OCR["Tesseract.js Receipt Scanner"]
```

### How One Action Flows End-to-End (Example: Adding an Expense)
1. **User submits `AddExpenseModal`** → Converts entered rupees (or foreign currency) into **integer paise** and verifies equal or custom splits sum to the exact total.
2. **Axios (`api.js`)** sends `POST /api/expenses` with credentials (`HTTP-only JWT cookie`).
3. **Express Middleware** checks authentication (`requireAuth`), trip membership (`requireTripMember`), and request schema (`Zod`).
4. **MongoDB (`Expense` + `Trip`)** saves the expense inside a safe update (with optimistic `__v` version locking on edits and budget warning checks).
5. **Socket.IO (`emitToTrip`)** broadcasts `expense:created` + `notification:new` to everyone currently viewing that trip so all tabs update instantly without refreshing.

---

## 🌟 Key Features Explained Simply

### 1. Exact Financial Math (Zero Floating-Point Bugs)
In normal JavaScript, `0.1 + 0.2 === 0.30000000000000004`. Trip Split **never** uses decimal floats for balances:
- Every rupee is converted to **integer paise** (`100 paise = ₹1`).
- **Equal splits** divide using `Math.floor(total / count)` and give leftover `1 paise` pieces deterministically to the first `total % count` members so `sum(splits) === totalPaise` always holds.
- **Custom splits** are rejected if their sum does not equal the exact expense total.
- **8 Currencies Supported:** `INR`, `USD`, `EUR`, `GBP`, `THB`, `AED`, `SGD`, `JPY` with explicit exchange rates converted cleanly into integer INR paise.

### 2. Minimum-Settlement Algorithm (`server/src/utils/settlementSolver.js`)
Instead of asking every friend to pay multiple people back and forth:
1. Net balances are computed (`totalPaid - fairShare + settlementsPaid - settlementsReceived`), strictly guaranteeing `sum(balances) === 0`.
2. **Exact opposite pairs** (e.g., Rahul owes `-₹500` and Priya is owed `+₹500`) are matched first in **O(K)** time.
3. For up to **16 remaining members** with non-zero balances, **Exact Bitmask Dynamic Programming** (`O(3^N)`) partitions the group into the maximum number of zero-sum subsets, producing the **mathematically fewest possible transfers** (e.g., two independent 3-person debt cycles settle in 4 transfers instead of 5).
4. Groups larger than 16 fall back safely to a pair-reduced greedy solver and explicitly flag that exact minimality is not guaranteed beyond 16 non-zero balances.

### 3. Honest P2P UPI Payment Flow & Settlement Verification
Because Indian P2P `upi://pay` deep links with pre-filled amounts are not universally supported across every bank/app, Trip Split handles payments honestly:
- **On Mobile:** Tapping **Pay via UPI** launches a URL-encoded `upi://pay?pa=...&pn=...&am=...&cu=INR&tn=TRIP_SETTLEMENT` OS app handoff, with automatic Copy UPI ID / Copy Amount fallbacks if no UPI app opens.
- **On Laptop / Desktop:** Clicking **Pay via UPI** opens a **Dynamic UPI QR Modal** (`qrcode.react`) built from the same UPI URI so you can scan with Google Pay, PhonePe, Paytm, or BHIM.
- **Manual Confirmation Lifecycle:** Opening a UPI app never marks a bill paid automatically. Settlements follow a safe audit workflow:  
  `Initiate (Pending)` → `Submit UTR/Reference (Awaiting Verification)` → Recipient `Verify (Confirmed)` or `Dispute` (or `Cancel`). Only **Confirmed** settlements reduce balances.

### 4. Real-Time Collaboration, Payment Reminders & Notifications
- Authenticated **Socket.IO** sockets join `user:<userId>` and `trip:<tripId>` rooms using the same JWT cookie.
- Creditors or trip owners can send polite in-app **Payment Reminders** protected by a **6-hour cooldown** to prevent spam.
- The **Notification Center** bell displays unread badges, category filters (`Reminders`, `Settlements`, `Activity`, `Budgets`), and mark-read actions.

### 5. TripMate AI Assistant & Receipt OCR (100% Free-Tier Stack)
- **TripMate AI (`client/src/pages/TripMateAiPage.jsx`):** Answers trip questions using *only* real MongoDB figures calculated by the backend, renders GitHub-flavored Markdown tables & syntax-highlighted code blocks, suggests titles/categories while adding expenses, supports natural-language expense search, and generates trip financial narratives using **Groq**, **Google Gemini**, or local **Ollama** (never falling back to paid APIs).
- **Receipt OCR (`server/src/utils/receiptParser.js`):** Uploads PNG/JPEG/WebP receipts (`Multer` + magic-byte validation + `Tesseract.js` OCR) to extract merchant title, date, currency, category, and total amount. Protected by an in-flight OCR lock so concurrent scans don't overload Render's 512 MB RAM.

### 6. Downloadable PDF & Formula-Safe CSV Reports
- **Zero-dependency PDF 1.4 generator (`pdfReport.js`):** Generates clean multi-page A4 trip reports with trip overview, category totals, member balances, expenses, and settlement history.
- **CSV exporter (`csvReport.js`):** Sanitizes leading `=`, `+`, `-`, `@` characters to protect Excel/Sheets users from CSV formula injection.

### 7. Free Password Reset & Production Crash Guards
- **Free Password Reset Email Relay (`server/scripts/googleAppsScriptMailer.gs`):** Since Render Free Tier blocks outbound SMTP ports (`25`/`465`/`587`) and Resend sandbox restricts recipients, Trip Split includes a copy-pasteable Google Apps Script Web App (`EMAIL_WEBHOOK_URL` + `EMAIL_WEBHOOK_SECRET`) that sends HTML reset emails over HTTPS port `443` to *any* registered user for free (alongside optional SMTP and Resend support).
- **Stability Guards:** Lazy route chunk auto-reload (`lazyWithRetry`), Axios timeout + cold-start `GET` retries, automatic `401` session cleanup, null/date-safe normalizers, Mongoose disconnect/error listeners, and Node `uncaughtException` / `unhandledRejection` safety.

---

## 🛠️ Technologies Used (And Why Each One Exists)

### Frontend (`client/`)
| Technology | Version | Purpose in Trip Split |
|---|---|---|
| **React** | `^18.3.1` | Component-based UI and state management via hooks and `TripContext` |
| **Vite** | `^6.0.6` | Fast dev server, API/WebSocket proxy, and optimized production bundler |
| **React Router DOM** | `^6.28.0` | Client-side routing (`/dashboard`, `/trips/:tripId`, `/invite/:token`, `/reset-password/:token`, etc.) |
| **Axios** | `^1.22.0` | HTTP requests with `withCredentials: true`, cold-start `GET` retries, and `401` expiry detection |
| **Socket.IO Client** | `^4.8.4` | Live real-time expense, settlement, and notification updates |
| **Framer Motion** | `^11.15.0` | Smooth transitions, modals, counters, and parallax landing animations (`MotionConfig reducedMotion="user"`) |
| **Lucide React** | `^0.468.0` | Crisp, consistent vector UI icons across desktop and mobile |
| **qrcode.react** | `^4.2.0` | Generates live scannable UPI QR codes on desktop/laptop screens |
| **react-markdown / remark-gfm / rehype-highlight** | `^10.1.0` / `^4.0.1` / `^7.0.2` | Renders TripMate AI responses with tables, headings, lists, and syntax-highlighted code blocks |

### Backend (`server/`)
| Technology | Version | Purpose in Trip Split |
|---|---|---|
| **Node.js** | `20+` (ESM) | JavaScript runtime powering the REST API and Socket.IO server |
| **Express.js** | `^4.21.2` | Modular REST API router, controllers, and centralized error middleware |
| **MongoDB & Mongoose** | `^8.9.3` | Document database schemas, references, indexing, and optimistic `__v` concurrency control |
| **JSON Web Token (`jsonwebtoken`)** | `^9.0.3` | Signed session tokens stored inside HTTP-only cookies |
| **bcryptjs** | `^3.0.3` | Secure salted password hashing |
| **Zod** | `^3.24.1` | Strict runtime validation for every request body, query param, and URL ID |
| **Socket.IO** | `^4.8.4` | Authenticated WebSocket server managing trip & user rooms |
| **Helmet / CORS / express-rate-limit / cookie-parser** | `^9.0.0` / `^2.8.5` / `^8.7.6` / `^1.4.7` | Security headers, strict Vercel/localhost CORS origin allowlist, CSRF origin guard, and API rate limiters |
| **Multer + Tesseract.js** | `^2.5.0` / `^7.0.0` | In-memory receipt image upload + OCR text extraction |
| **Nodemailer** | `^11.4.1` | SMTP email transport option alongside the free Google Apps Script HTTPS webhook relay |
| **Morgan** | `^1.10.0` | Clean HTTP request logging in development |

### Testing & Infrastructure
| Tool | Version / Platform | Purpose |
|---|---|---|
| **Vitest** | `^2.1.8` | Unified test runner for both frontend (`jsdom`) and backend suites |
| **Supertest + mongodb-memory-server** | `^7.0.0` / `^10.1.2` | Full HTTP & Socket.IO API integration tests against an isolated in-memory MongoDB |
| **React Testing Library + User Event** | `^16.1.0` / `^14.5.2` | UI behavior, accessibility, and multi-page user flow tests |
| **Vercel + Render + MongoDB Atlas + Docker** | Cloud & Containers | Zero-cost cloud hosting (`client/vercel.json`, `render.yaml`) and local containerized stack (`docker-compose.yml`) |

---

## 📁 Complete Folder & File Structure

```text
tripsplit/
├── README.md                          # Project documentation (this file)
├── render.yaml                        # Render Blueprint configuration for backend deployment
├── docker-compose.yml                 # Local multi-container setup (mongo + server + client)
│
├── client/                            # React + Vite Frontend
│   ├── index.html                     # Root HTML, Google Fonts (Fraunces + Plus Jakarta Sans)
│   ├── package.json                   # Frontend dependencies & scripts
│   ├── vite.config.js                 # Vite proxy (/api, /socket.io), build chunks & Vitest config
│   ├── vercel.json                    # Vercel SPA rewrite rules
│   ├── Dockerfile                     # Nginx production container for frontend
│   ├── .env.production.example        # Template for VITE_API_URL and VITE_SOCKET_URL
│   ├── public/favicon.svg             # App favicon
│   └── src/
│       ├── main.jsx                   # React DOM entry point
│       ├── App.jsx                    # Routes, ProtectedRoute wrapping & lazyWithRetry recovery
│       ├── setupTests.js              # Vitest + Testing Library setup
│       ├── styles/
│       │   ├── tokens.css             # Color palette, typography, shadows & spacing CSS variables
│       │   └── global.css             # Responsive layouts, mobile bottom bar, 3D cards & AI markdown CSS
│       ├── context/
│       │   └── TripContext.jsx        # Global Auth, Trips, Expenses, Settlements, Notifications & Socket sync
│       ├── services/
│       │   ├── api.js                 # Axios client, GET retries, 401 expiry events & typed API endpoints
│       │   └── socket.js              # Reconnecting Socket.IO client wrapper
│       ├── utils/
│       │   ├── currency.js            # Integer paise helpers, equal/custom split validation & FX conversion
│       │   ├── settlements.js         # Zero-sum balance calculator, DP solver & UPI payload validator
│       │   ├── normalizers.js         # Null-safe API document normalizers for React state
│       │   └── device.js              # Mobile vs. desktop detection & OS UPI deep link launcher
│       ├── components/
│       │   ├── layout/AppShell.jsx    # Sidebar, top bar, mobile drawer & floating mobile nav
│       │   ├── auth/ProtectedRoute.jsx# Auth route guard + open-redirect protection
│       │   ├── expenses/              # AddExpenseModal.jsx, ExpenseTimelineRow.jsx
│       │   ├── settlements/           # SettlementHistoryPanel.jsx, UpiQrModal.jsx
│       │   ├── ai/                    # AiMarkdownMessage.jsx (GFM tables + syntax highlighting)
│       │   ├── trips/                 # TripCard.jsx
│       │   ├── illustrations/         # TravelIllustrations.jsx, TravelSkyDecor.jsx
│       │   └── ui/                    # ErrorBoundary, NotificationCenter, SmartImage, StateViews, AnimatedCounter
│       ├── pages/                     # All 13 page views (Landing, Auth, Dashboard, Trips, Expenses, Settlements, Analytics, AI, Profile, Legal, Join, Summary)
│       └── __tests__/                 # 10 frontend test suites (50 tests)
│
├── server/                            # Node.js + Express + MongoDB Backend
│   ├── package.json                   # Backend dependencies & scripts
│   ├── vitest.config.js               # Backend Vitest config
│   ├── Dockerfile                     # Node production container for backend
│   ├── .env.example                   # Local environment template
│   ├── .env.production.example        # Production environment template
│   ├── scripts/
│   │   └── googleAppsScriptMailer.gs  # 100% free Gmail HTTPS email relay for Render Free Tier
│   └── src/
│       ├── server.js                  # HTTP + Socket.IO boot, graceful shutdown & crash guards
│       ├── app.js                     # Express middleware, Helmet, CORS, CSRF, rate limiters & routes
│       ├── config/
│       │   ├── env.js                 # Environment parsing, CORS allowlist & prod env validator
│       │   └── db.js                  # Atlas-safe URI normalizer, connection listeners & index cleanup
│       ├── models/                    # Mongoose schemas: User, Trip, TripMember, Expense, Settlement, Notification, AiConversation
│       ├── routes/                    # Modular Express routers mounted under /api
│       ├── controllers/               # Request handlers for auth, users, trips, expenses, invites, settlements, analytics, notifications, ai, health
│       ├── middleware/                # requireAuth, RBAC membership checks, Zod validate, Multer upload & errorHandler
│       ├── validators/                # Zod input schemas for every domain
│       ├── socket/                    # Authenticated Socket.IO handshake & room helpers
│       ├── utils/                     # settlementSolver, money, currencies, tripLedger, receiptParser, pdfReport, csvReport, mailer, aiProvider, aiContextBuilder, aiService, notifications, auth
│       └── __tests__/                 # 11 backend API, algorithm, Socket.IO & security test suites (53 tests)
│
└── docs/
    ├── API.md                         # Detailed REST & Socket.IO payload reference
    ├── PRODUCTION_READINESS_REPORT.md # Security & engineering audit notes
    └── TEST_REPORT.md                 # End-to-end verification summary
```

---

## 🗄️ Database Models & Relationships

Trip Split uses **7 Mongoose collections** in MongoDB:

1. **`User`** — Account profile (`name`, `email`, bcrypt `passwordHash`), `upiId` & verification metadata, notification toggles, `tokenVersion` (for instant session invalidation on password reset/change), and hashed `passwordResetTokenHash` + `passwordResetExpiresAt`.
2. **`Trip`** — Trip metadata (`title`, optional `location`, `budgetPaise`, `currency`, `dateRange`, `category`, `status`), `createdBy`, `inviteCode`, `inviteVersion`, `inviteEnabled`, and `settlementVersion` (optimistic concurrency lock).
3. **`TripMember`** — Links `userId` ↔ `tripId` with `role` (`organizer` or `member`) and `status` (`active` or `left`, keeping historical ledgers intact when a member leaves).
4. **`Expense`** — Belongs to `tripId` (`paidBy`, `createdBy`), stores `amountPaise`, optional `originalCurrency` / `originalAmountMinor` / `exchangeRateToInr`, `splitMode` (`equal` or `custom`), `splits[]`, chronological `auditTrail[]`, and Mongoose `__v` optimistic lock.
5. **`Settlement`** — Tracks transfer lifecycle (`fromUserId`, `toUserId`, `amountPaise`, `status`: `pending` / `awaiting_verification` / `completed` / `disputed` / `cancelled`, `upiRef`, `disputeReason`, timestamps, and `auditTrail[]`).
6. **`Notification`** — Private per-user notifications (`payment_reminder`, `settlement_requested`, `settlement_confirmed`, `settlement_disputed`, `budget_warning`, `member_joined`, `expense_added`, `expense_edited`) with read tracking.
7. **`AiConversation`** — Stores TripMate AI chat messages and latest generated trip summary per `(tripId, userId)`.

---

## 🔌 REST API Endpoints Overview

All routes are mounted under `/api` (full payload specs are in [docs/API.md](docs/API.md)):

| Group | Base Path | Highlights |
|---|---|---|
| **Health** | `/api/health` | Service status + MongoDB connection check |
| **Auth** | `/api/auth` | `POST /register`, `POST /login`, `POST /logout`, `GET /me`, `POST /forgot-password`, `POST /reset-password` |
| **Users** | `/api/users` | `GET /me`, `PATCH /me`, `POST /me/upi/verify`, `POST /me/password`, `GET /me/export`, `DELETE /me` |
| **Trips & Reports** | `/api/trips` | CRUD trips, `POST /:tripId/members`, `DELETE /:tripId/members/:userId`, `POST /:tripId/invite`, `GET /:tripId/settlement-plan`, `GET /:tripId/summary`, `GET /:tripId/report.pdf`, `GET /:tripId/report.csv` |
| **Invites** | `/api/invites` | `GET /:token` (preview), `POST /:token/join` (HMAC-verified join) |
| **Expenses & OCR** | `/api/expenses` | CRUD expenses (with `__v` conflict checks), filter/sort, `POST /parse-receipt` (OCR) |
| **Settlements** | `/api/settlements` | `GET /`, `POST /initiate`, `PATCH /:id/submit`, `PATCH /:id/verify`, `PATCH /:id/cancel`, `POST /confirm`, `POST /remind` |
| **Analytics** | `/api/analytics` | `GET /` (category totals, trip totals, member shares, daily spend trend, insights) |
| **Notifications** | `/api/notifications` | `GET /`, `PATCH /:id/read`, `PATCH /read-all` |
| **TripMate AI** | `/api/ai` | `GET /status`, `GET/DELETE /trips/:tripId/conversation`, `POST /trips/:tripId/chat`, `GET /trips/:tripId/insights`, `POST /trips/:tripId/summary`, `POST /suggest-expense`, `POST /trips/:tripId/check-duplicate`, `POST /trips/:tripId/search-expenses` |

---

## 🚀 How to Run Locally Step-by-Step

### Prerequisites
- **Node.js 20+**
- **MongoDB 7+** locally or a free **MongoDB Atlas** cluster
- **Git**

### Option A: Standard Local Setup (Recommended for Development)

1. **Clone the repository**
   ```bash
   git clone https://github.com/devanshi-beep/trip-split.git
   cd trip-split
   ```

2. **Start the Backend (`server/`)**
   ```bash
   cd server
   npm install
   cp .env.example .env
   ```
   Open `server/.env` and set your `MONGODB_URI`, `JWT_SECRET`, and `INVITE_SECRET` (plus optional `GROQ_API_KEY` / `GEMINI_API_KEY` for TripMate AI). In development mode (`NODE_ENV=development`), forgot-password reset links also log directly in the backend terminal if no email relay is configured.
   ```bash
   npm run dev
   ```
   The API and Socket.IO server starts on `http://localhost:5000`.

3. **Start the Frontend (`client/`)** *(in a second terminal)*
   ```bash
   cd client
   npm install
   npm run dev
   ```
   Open **`http://localhost:5173`**. Vite automatically proxies `/api` and `/socket.io` requests to `http://localhost:5000`.

### Option B: Run Everything with Docker Compose
```bash
docker compose up --build
```
- Frontend runs at `http://localhost:4173`
- Backend runs at `http://localhost:5000`
- MongoDB runs on port `27017`

---

## 🧪 Testing & Verification

Run the automated test suites across both packages:

```bash
# Backend integration, math, security & Socket.IO tests (11 files, 53 tests)
cd server
npm test

# Frontend UI, state, accessibility & responsive flow tests (10 files, 50 tests) + build check
cd ../client
npm test
npm run build
```

---

## ☁️ Production Deployment (Vercel + Render + Free Email Relay)

### 1. MongoDB Atlas
1. Create a free **M0** cluster and database user.
2. Allow network access for your backend service.
3. Copy your `mongodb+srv://...` URI for Render (`db.js` automatically escapes special password characters safely).

### 2. Backend on Render (`server/`)
- **Root Directory:** `server`
- **Build Command:** `npm ci --omit=dev`
- **Start Command:** `node src/server.js`
- **Health Check Path:** `/api/health`
- **Required Environment Variables:**
  ```env
  NODE_ENV=production
  PORT=5000
  MONGODB_URI=your_mongodb_atlas_connection_string
  CLIENT_ORIGIN=https://trip-split-three-gamma.vercel.app
  CLIENT_URL=https://trip-split-three-gamma.vercel.app
  JWT_SECRET=64_char_random_hex_secret
  JWT_EXPIRES_IN=7d
  COOKIE_NAME=ts_auth_token
  INVITE_SECRET=64_char_random_hmac_secret
  ```
- **Free Password-Reset Email Setup (Google Apps Script HTTPS Relay):**
  1. Open [script.google.com](https://script.google.com/) → **New project** → paste [`server/scripts/googleAppsScriptMailer.gs`](server/scripts/googleAppsScriptMailer.gs).
  2. Set a random `WEBHOOK_SECRET`, then click **Deploy → New deployment → Web app** with **Execute as: Me** and **Who has access: Anyone**.
  3. Set `EMAIL_WEBHOOK_URL` (the `/exec` URL) and `EMAIL_WEBHOOK_SECRET` (your secret) in Render Environment variables.
- **Optional Free TripMate AI Variables:**
  ```env
  AI_PROVIDER=groq
  GROQ_API_KEY=your_free_groq_key
  GROQ_MODEL=openai/gpt-oss-20b
  ```

### 3. Frontend on Vercel (`client/`)
- **Root Directory:** `client`
- **Framework Preset:** `Vite`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variables:**
  ```env
  VITE_API_URL=https://your-render-backend.onrender.com/api
  VITE_SOCKET_URL=https://your-render-backend.onrender.com
  ```

---

## 👩‍💻 Author

**Devanshi Agnihotri**  
B.Tech — Electrical Engineering  

- **GitHub:** [@devanshi-beep](https://github.com/devanshi-beep)
- **Repository:** [devanshi-beep/trip-split](https://github.com/devanshi-beep/trip-split)

---

<div align="center">
  <sub>Built to make group travel expenses simple, mathematically fair, and transparent.</sub>
</div>
