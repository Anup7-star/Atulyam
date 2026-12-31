# Atulyam PG Management Website

Full-stack Paying Guest (PG) management platform implementing the **SRS v1.0** specification:
- **Frontend:** React 18 + Vite + Tailwind CSS (`frontend/`)
- **Backend:** Spring Boot 3.5 (Java 21) REST + WebSocket STOMP + Spring Security + Spring AI (`backend/`)
- **Database:** PostgreSQL 17 + `pgvector` with Flyway migrations
- **Local Services:** Docker Compose (`postgres`, `mailpit`, optional `ollama`)

---

## 1. Quick Start

### Step 1: Configure environment
```powershell
Copy-Item .env.example .env
```
Update `.env` with at least:
- `OWNER_EMAIL` — your permitted Gmail address (only this verified account can access `/api/owner/**`)
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — from Google Cloud Console (Authorized redirect URI: `http://localhost:8080/login/oauth2/code/google`)
- Optional `GEMINI_API_KEY` (Google AI Studio free tier) if activating `SPRING_PROFILES_ACTIVE=ai-gemini`

### Step 2: Start PostgreSQL (`pgvector`) & Mailpit
```powershell
docker compose up -d
```
- PostgreSQL + `pgvector`: `localhost:5432` (`pgdb`)
- Mailpit SMTP: `localhost:1025` · **Web Inbox UI:** http://localhost:8025

*(Optional 100% free local AI profile with Ollama:)*
```powershell
docker compose --profile ollama up -d
docker exec -it atulyam-ollama ollama pull gemma2:2b
docker exec -it atulyam-ollama ollama pull nomic-embed-text
```

### Step 3: Run the Spring Boot Backend
> **Note:** Since `mvn` was not installed globally on this machine, either install Maven (`winget install Apache.Maven`) or run via Docker (`maven:3.9-eclipse-temurin-21`).

```powershell
cd backend
mvn spring-boot:run
```
Backend starts at http://localhost:8080 and automatically runs Flyway migrations `V1__init_schema.sql` and `V2__seed_placeholders.sql`.

Run unit tests:
```powershell
cd backend
mvn test
```

### Step 4: Run the React Frontend
```powershell
cd frontend
npm install
npm run dev
```
Frontend starts at http://localhost:5173 (proxies `/api`, `/oauth2`, `/login/oauth2`, and `/ws` to `:8080`).

---

## 2. Switching AI Providers (Zero-Cost Options)

| Mode | Activation | Notes |
| :--- | :--- | :--- |
| **Offline Live-DB Fallback** (default) | `SPRING_PROFILES_ACTIVE=default` | Zero API key or GPU needed; answers rooms, prices, rules, joining steps, and resident-scoped rent status directly from PostgreSQL |
| **Google Gemini Free Tier** | `SPRING_PROFILES_ACTIVE=ai-gemini` + `GEMINI_API_KEY` | Cloud Flash model via Google AI Studio free tier (`$0`, rate-limited). Private resident data & ID proofs are **never** sent to cloud free tier |
| **Local Ollama + `pgvector` RAG** | `SPRING_PROFILES_ACTIVE=ai-ollama` | 100% free, unlimited, offline, fully private (`gemma2:2b` + `nomic-embed-text`) |

---

## 3. Verifying the Owner-Approval Auth Flow (Section 6 Test)

1. **Signup creates a `PENDING` user:**
   ```bash
   curl -i -X POST http://localhost:8080/api/auth/signup \
     -H "Content-Type: application/json" \
     -d '{"name":"Aarav","email":"aarav@example.com","phone":"9999999999","password":"Password123!"}'
   ```
2. **Unapproved customer gets `401` on `/api/me`:**
   ```bash
   curl -i -u aarav@example.com:Password123! http://localhost:8080/api/me
   ```
3. **Owner Google login:** Open `http://localhost:8080/oauth2/authorization/google` and sign in with `OWNER_EMAIL`. Any other Gmail is explicitly rejected and redirected to `/login?error=unauthorized_owner`.
4. **Approve with CSRF token (same owner session):**
   - `GET /api/auth/csrf` → read `token`
   - `POST /api/owner/users/1/approve` with header `X-XSRF-TOKEN: <token>`
5. **Fresh session now returns `200`:**
   ```bash
   curl -i -u aarav@example.com:Password123! http://localhost:8080/api/me
   ```

---

## 4. Customizing Open Items (SRS §7)

| Item | Where to Edit |
| :--- | :--- |
| Room types, prices, beds, deposit | Owner Console → **Rooms & Prices** (or `backend/src/main/resources/db/migration/V2__seed_placeholders.sql`) |
| Room photos | Replace SVGs in `frontend/public/images/` or update `image_urls` |
| Terms & Conditions text | `POST /api/owner/terms` (or `V2__seed_placeholders.sql`) |
| Owner Gmail address | `.env` → `OWNER_EMAIL` |
| Late fee rule | `.env` → `RENT_LATE_FEE_FLAT` |
| Razorpay live test keys | `.env` → `RAZORPAY_MOCK_ENABLED=false`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` |

---

## 5. Key Implemented Safeguards

- **Access Control (`FR-05`–`FR-08`, `NFR-02`):** Owner-approved gate enforced server-side on both Basic Auth and session login; single verified `OWNER_EMAIL` enforced on OAuth2 login.
- **QR Code Payment Confirmation (`FR-11`–`FR-12`, `V3`):** Owner uploads their UPI QR code and UPI ID in **Owner Console → Rent Ledger**. Resident scans the QR and clicks **I Have Scanned & Paid**, which transitions the bill strictly to **`CONFIRMING`** (*Payment Confirming*) and notifies the owner. Only after the owner clicks **Confirm** in the Admin Portal does the status become **`PAID`** with a receipt reference. (If not received, the owner clicks **Not Received** to revert the bill.)
- **ID Proof Vault (`FR-10`, `NFR-03`):** AES-256-GCM encryption at rest in private disk directory (`data/private-id-proofs`), Aadhaar numbers masked (`XXXX-XXXX-1234`), owner-only download with `Cache-Control: no-store`, audit logged.
- **Rent Reminders (`FR-15`–`FR-17`):** Month-end date clamping (`23 Dec → 23 Jan`, `31 Jan → 28 Feb`), daily `@Scheduled` job sends 1-day-prior idempotent email + in-app reminder to **both** resident and owner, marks overdue bills automatically.
- **AI Isolation (`NFR-04`):** Public RAG uses only public PG knowledge; resident rent/status questions resolve strictly from the authenticated `Principal`.
