# ✈️ Trip Split – Smart Group Travel Expense Manager

**Trip Split** is a full-stack MERN application designed to simplify group travel expense management. It helps travelers organize trips, track shared expenses, split bills fairly, and settle payments with mathematical accuracy.

Built with a focus on **financial precision, real-time collaboration, security, and an immersive travel-inspired user experience**, Trip Split goes beyond a basic expense tracker.

From intelligent expense splitting to receipt scanning and optimized debt settlement, everything is designed to make group travel finances effortless.

---

## ✨ Key Features

### 🎨 1. Immersive Travel-Inspired UI
- Modern, responsive travel-fintech interface.
- Atmospheric travel photography and interactive visual elements.
- Smooth Framer Motion animations with reduced-motion accessibility support.
- Elegant typography using Fraunces and Plus Jakarta Sans.
- Responsive sidebar navigation and mobile bottom navigation.
- Clean dashboard with intuitive navigation and visual feedback.

### 🌍 2. Trip & Group Budget Management
- Create and manage multiple trips.
- Add optional destination labels.
- Set group budgets using precise integer-paise accounting.
- Support for multiple currencies.
- Live remaining-budget calculations.
- Visual budget indicators:
  - 80% or more: Approaching budget limit.
  - Above 100%: Budget exceeded.

### 🔐 3. Secure Authentication & Authorization
- Secure user authentication with bcrypt password hashing.
- HTTP-only JWT authentication cookies.
- Protected routes and role-based access control (RBAC).
- Separate owner and member permissions.
- Secure, HMAC-SHA256 signed and rotatable trip invitation links.
- Easy group joining through invitation URLs.

### 💸 4. Smart Expense Management
- Add, edit, delete, and track trip expenses.
- Equal expense splitting with deterministic remainder distribution.
- Custom expense splitting with exact sum validation.
- Multi-currency expense conversion into INR.
- Receipt image uploads with Tesseract.js OCR extraction.
- Expense filtering and sorting.
- Chronological audit history for created and updated expenses.
- Optimistic concurrency control with conflict recovery (HTTP 409).

### 🧮 5. Intelligent Minimum-Settlement Algorithm

One of the core technical highlights of Trip Split is its mathematically optimized debt-settlement engine.

- Maintains the strict invariant:

  `sum(balances) === 0`

- Uses integer paise to avoid floating-point financial errors.
- Eliminates exact opposite balances in O(K).
- Uses **Exact Bitmask Dynamic Programming** for up to 16 remaining non-zero balances.
- Finds the mathematically minimum number of transactions for supported cases.
- Uses a pair-reduced greedy fallback for larger cases, explicitly indicating when the minimum is not guaranteed.

**Why is this important?**

Instead of simply matching people greedily, the algorithm minimizes the number of payments required to settle group expenses.

### 📲 6. UPI Payments & Real-Time Collaboration
- UPI ID verification workflow.
- Person-to-person UPI payment guidance.
- One-click UPI ID copying with manual payment fallbacks.
- Manual settlement confirmation.
- Immutable settlement audit history.
- Real-time updates using authenticated Socket.IO connections.

### 📊 7. Analytics & Expense Insights
Understand where your group's travel budget is going through interactive visualizations.

- Expense category donut chart.
- Trip-wise spending bar chart.
- Member-wise Paid vs. Fair Share comparison.
- Daily spending trend.
- Statistical expense insights.
- Printable and shareable trip summaries.

---

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, Vite, React Router |
| Styling & UI | CSS, Framer Motion |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt |
| Real-Time Communication | Socket.IO |
| API Communication | Axios, REST APIs |
| Validation | Zod |
| Receipt Scanning | Tesseract.js OCR |
| Charts & Analytics | Interactive charts |
| Testing | Vitest, Supertest, React Testing Library |
| Deployment | Vercel, Render, Docker |
| Database Hosting | MongoDB Atlas |

---

## 📁 Project Structure

```text
trip-split/
│
├── client/                      # React frontend
│   ├── public/
│   ├── src/
│   │   ├── components/          # Reusable UI components
│   │   ├── context/             # Authentication & Trip context
│   │   ├── pages/               # Application pages
│   │   ├── services/            # API & Socket.IO services
│   │   ├── styles/              # Global styles & design tokens
│   │   └── utils/               # Financial calculations & utilities
│   ├── Dockerfile
│   └── vercel.json
│
├── server/                      # Express backend
│   ├── src/
│   │   ├── config/              # Environment & DB configuration
│   │   ├── controllers/         # Business logic
│   │   ├── middleware/          # Auth, RBAC & validation
│   │   ├── models/              # MongoDB models
│   │   ├── routes/              # REST API routes
│   │   ├── socket/              # Socket.IO configuration
│   │   ├── utils/               # Algorithms, OCR & FX utilities
│   │   └── validators/          # Zod schemas
│   └── Dockerfile
│
├── docs/
│   └── API.md                   # REST & Socket.IO documentation
│
├── docker-compose.yml
├── render.yaml
└── README.md
```

---

## 🚀 Getting Started

Follow these steps to run Trip Split locally.

### Prerequisites

Make sure you have installed:

- [Node.js 20+](https://nodejs.org/)
- [MongoDB 7+](https://www.mongodb.com/try/download/community) or a MongoDB Atlas account.
- [Git](https://git-scm.com/)

### 1. Clone the Repository

```bash
git clone https://github.com/devanshi-beep/trip-split.git

cd trip-split
```

### 2. Setup the Backend

Navigate to the server directory:

```bash
cd server
```

Install dependencies:

```bash
npm install
```

Create your environment file:

```bash
cp .env.example .env
```

Configure the required environment variables in `server/.env`:

```env
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_jwt_secret
INVITE_SECRET=your_secure_invite_secret
```

Start the backend development server:

```bash
npm run dev
```

### 3. Setup the Frontend

Open another terminal and navigate to the client directory:

```bash
cd client
```

Install dependencies:

```bash
npm install
```

Start the frontend:

```bash
npm run dev
```

### 4. Open the Application

Visit:

**http://localhost:5173**

The Vite development server automatically proxies `/api` and `/socket.io` requests to the backend running at `http://localhost:5000`.

---

## 🧪 Running Tests

Trip Split uses Vitest for testing across both frontend and backend.

### Backend Tests

Includes integration, algorithm, and Socket.IO tests using Supertest and mongodb-memory-server.

```bash
cd server
npm test
```

### Frontend Tests

Includes unit tests, page tests, and production build verification.

```bash
cd client
npm test
npm run build
```

---

## ☁️ Production Deployment

Trip Split supports deployment using **Vercel, Render, and MongoDB Atlas**.

### 1. MongoDB Atlas

1. Create a free MongoDB Atlas M0 cluster.
2. Create a database user.
3. Configure Network Access to allow your backend's outbound IP addresses.
4. Copy your MongoDB connection string.
5. Add it as `MONGODB_URI` in your Render environment variables.

### 2. Backend Deployment – Render

You can deploy the backend using:

- `render.yaml`
- `server/Dockerfile`

Configure the following environment variables in Render:

```env
NODE_ENV=production
MONGODB_URI=your_mongodb_atlas_uri
CLIENT_ORIGIN=https://your-vercel-domain.vercel.app
JWT_SECRET=your_secure_64_character_secret
INVITE_SECRET=your_secure_64_character_secret
```

**Health Check Endpoint:**

```text
GET /api/health
```

### 3. Frontend Deployment – Vercel

1. Import your GitHub repository into Vercel.
2. Set the project root directory to `client`.
3. Configure the build command:

```bash
npm run build
```

4. Set the output directory:

```text
dist
```

5. Add the following environment variables:

```env
VITE_API_URL=https://your-render-api.onrender.com/api
VITE_SOCKET_URL=https://your-render-api.onrender.com
```

6. Deploy your application.

The included `client/vercel.json` handles SPA client-side routing.

---

## 🔑 Core Technical Highlights

| Feature | Technical Implementation |
|---|---|
| Financial Accuracy | Integer-paise arithmetic |
| Minimum Settlements | Bitmask Dynamic Programming |
| Authentication | JWT + HTTP-only cookies |
| Authorization | Role-Based Access Control |
| Real-Time Updates | Socket.IO |
| Receipt Processing | Tesseract.js OCR |
| Data Validation | Zod |
| Concurrency Handling | Optimistic concurrency control |
| Currency Conversion | Explicit exchange-rate calculations |
| Testing | Vitest + Supertest |

---

## 🔮 Future Enhancements

Potential improvements for future versions:

- [ ] AI-powered expense categorization.
- [ ] Intelligent travel expense insights.
- [ ] Downloadable PDF expense reports.
- [ ] Automated currency exchange-rate updates.
- [ ] Advanced group spending predictions.
- [ ] Enhanced payment tracking and notifications.

---

## 👩‍💻 Author

**Devanshi Agnihotri**

B.Tech – Electrical Engineering

Interested in Full-Stack Development, Generative AI, and building practical technology solutions.

- **GitHub:** [@devanshi-beep](https://github.com/devanshi-beep)
- **Project Repository:** [Trip Split](https://github.com/devanshi-beep/trip-split)

---

## ⭐ Support

If you find this project interesting, consider giving it a ⭐ on GitHub!

Your support and feedback are always appreciated.

---

**Built with ❤️ to make group travel expenses simpler, smarter, and stress-free.**
