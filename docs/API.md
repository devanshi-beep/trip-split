# Trip Split — REST & Socket.IO API Documentation

Base URL (Local): `http://localhost:5000/api`  
Authentication: HTTP-only JWT cookie (`ts_auth_token`) or `Authorization: Bearer <token>`.

---

## 1. Health
- **`GET /api/health`** — Public health check returning server & MongoDB status (`{ service, status, database, timestamp }`).

## 2. Authentication & Profile
- **`POST /api/auth/register`** — Register a new user (`{ name, email, upiId, password }`). Hashes password with bcrypt (`10` rounds) and sets `httpOnly` JWT cookie.
- **`POST /api/auth/login`** — Authenticate with `{ email, password }`. Sets `httpOnly` JWT cookie.
- **`POST /api/auth/logout`** — Clears auth cookie.
- **`GET /api/auth/me`** *(Auth required)* — Returns current user profile.
- **`GET /api/users/me`** *(Auth required)* — Returns current user profile.
- **`PATCH /api/users/me`** *(Auth required)* — Update `{ name, email, upiId, avatarColor, defaultSplitMode, notifyOnExpense, notifyOnSettlement, allowInviteLinks }`. Changing `upiId` resets `upiVerified` to `false`.
- **`POST /api/users/me/upi/verify`** *(Auth required)* — Validates UPI syntax and records user attestation (`upiVerified: true`).

## 3. Trips, Members & Secure Invites
- **`GET /api/trips`** *(Auth required)* — Lists active trips where the requester is a member.
- **`POST /api/trips`** *(Auth required)* — Creates a trip + `TripMember` records (`organizer` for creator). Accepts optional `location` (destination label, defaults to `""`), optional integer `budgetPaise` (`>= 0`), and `currency` (`INR | USD | EUR | GBP | THB | AED | SGD | JPY`).
- **`GET /api/trips/:tripId`** *(Trip member)* — Returns trip metadata (including `budgetPaise`, `currency`, optional `location`), active members, expenses, settlements, detailed member balances (`paidPaise`, `sharePaise`, `netPaise`), zero-sum check, and optimal `settlementPlan`.
- **`PATCH / PUT /api/trips/:tripId`** *(Trip owner only)* — Updates trip metadata, optional `location`, `budgetPaise`, `currency`, or `status`.
- **`DELETE /api/trips/:tripId`** *(Trip owner only)* — Deletes trip and cascades cleanup to `TripMember`, `Expense`, and `Settlement`.
- **`POST /api/trips/:tripId/members`** *(Trip owner only)* — Adds a registered user by `email` or `userId`.
- **`DELETE /api/trips/:tripId/members/:memberUserId`** *(Owner or self)* — Owner removes a member, or a non-owner member leaves the trip.
- **`POST /api/trips/:tripId/invite`** *(Trip owner only)* — Rotate (`regenerate: true`), enable/disable (`inviteEnabled`), or extend (`expiresInDays`) the HMAC-signed invitation token.
- **`GET /api/trips/:tripId/settlement-plan`** *(Trip member)* — Returns live balances and minimum-transaction settlement plan.
- **`GET /api/trips/:tripId/summary`** *(Trip member)* — Returns shareable text + structured trip summary.
- **`GET /api/invites/:token`** *(Public)* — Verifies HMAC invite token and returns safe trip preview (no member emails/UPI IDs leaked).
- **`POST /api/invites/:token/join`** *(Auth required)* — Joins the trip as `'member'`.

## 4. Expenses & OCR Receipt Extraction
- **`GET /api/expenses`** *(Auth required)* — Lists expenses across user's trips. Supports query params: `tripId`, `category`, `paidBy`, `splitMode`, `search`, `startDate`, `endDate`, `sortBy` (`date_desc`, `date_asc`, `amount_desc`, `amount_asc`).
- **`POST /api/expenses`** & **`POST /api/trips/:tripId/expenses`** *(Trip member)* — Creates an expense in integer INR paise (`amountPaise`), optional multi-currency metadata (`originalCurrency`, `originalAmountMinor`, `exchangeRateToInr`), equal or custom splits (`sum(splits) === amountPaise`), and initializes `auditTrail` (`action: 'created'`).
- **`GET /api/expenses/:expenseId`** *(Trip member)* — Fetches single expense.
- **`PATCH / PUT /api/expenses/:expenseId`** *(Owner, creator, or payer)* — Updates expense, appends an `'updated'` entry to `auditTrail`, and supports `version` (`__v`) for optimistic concurrency (`409 CONCURRENT_MODIFICATION`).
- **`DELETE /api/expenses/:expenseId`** *(Owner, creator, or payer)* — Deletes expense.
- **`POST /api/expenses/parse-receipt`** *(Auth required, `multipart/form-data` field `receipt`)* — Validates PNG/JPEG/WebP (`<= 5 MB`) and extracts title, total amount, currency, date, and suggested category via Tesseract OCR.

## 5. Settlements & Analytics
- **`GET /api/settlements`** *(Auth required)* — Lists pending optimal transfers and completed settlements with audit trails.
- **`POST /api/settlements/confirm`** *(Payer, recipient, or trip owner)* — Manually confirms a settlement with optional `upiRef`, `note`, and `expectedSettlementVersion` (`409 CONCURRENT_SETTLEMENT` on duplicate/stale click).
- **`GET /api/analytics`** *(Auth required, optional `?tripId=`)* — Returns category breakdown, trip summaries (including `budgetPaise`, `remainingBudgetPaise`, `budgetUsedPercent`, `budgetStatus`), member paid vs. share, daily spending trend, and insights.

## 6. Socket.IO Real-Time Events
- **Handshake:** Authenticates `ts_auth_token` HTTP-only cookie; automatically subscribes socket to `trip:<tripId>` rooms for active memberships.
- **Client Events:** `trip:join` (`tripId, ack`), `trip:leave` (`tripId`).
- **Server Broadcasts (to `trip:<tripId>`):** `expense:created`, `expense:updated`, `expense:deleted`, `settlement:confirmed`.
