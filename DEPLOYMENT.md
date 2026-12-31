# Deployment Guide — Atulyam PG Management Website

This guide covers deploying the full stack (**React Frontend + Spring Boot 3.5 API + PostgreSQL 17 with `pgvector`**) and hooking up **Google OAuth2** for `anups241207@gmail.com` after deployment.

---

## 1. Production Secrets Checklist

Before starting any host, prepare these environment variables:

| Variable | Value / How to Generate |
| :--- | :--- |
| `OWNER_EMAIL` | `anups241207@gmail.com` |
| `GOOGLE_CLIENT_ID` | From Google Cloud Console → OAuth Client ID (Web app) |
| `GOOGLE_CLIENT_SECRET` | From Google Cloud Console → OAuth Client ID |
| `FRONTEND_URL` | Your live HTTPS URL (e.g. `https://atulyampg.com`) |
| `DB_PASSWORD` | Strong random password |
| `ID_STORAGE_ENCRYPTION_KEY` | **32-byte Base64 key**: `openssl rand -base64 32` |
| `MAIL_HOST` / `MAIL_PORT` / `MAIL_USERNAME` / `MAIL_PASSWORD` | Real SMTP (e.g. Gmail App Password, Brevo, or Resend SMTP) |
| `SPRING_PROFILES_ACTIVE` | `default` (live DB AI fallback) or `ai-gemini` (with `GEMINI_API_KEY`) |

> **Security:** Never commit `.env` or share `ID_STORAGE_ENCRYPTION_KEY` / `GOOGLE_CLIENT_SECRET` publicly. Losing `ID_STORAGE_ENCRYPTION_KEY` makes existing encrypted ID proofs unreadable!

---

## 2. Option A — VPS / Any Server with Docker (Recommended)

Because Nginx serves the React frontend **and** reverse-proxies `/api`, `/oauth2`, `/login/oauth2`, and `/ws` on the same domain, cookies, CSRF tokens, and WebSockets work seamlessly without cross-domain issues.

```bash
# 1. Clone repo onto your server and create .env
cp .env.example .env
nano .env   # Fill in production secrets above

# 2. Build & start Postgres + Backend + Frontend
docker compose -f docker-compose.prod.yml up -d --build

# 3. Verify health
docker compose -f docker-compose.prod.yml ps
curl http://localhost/actuator/health
```

Put a TLS reverse proxy (Caddy, Nginx + Certbot, or Cloudflare Tunnel) in front of port `80` so all traffic uses **HTTPS (`NFR-01`)**.

### Daily PostgreSQL Backup (`NFR-07`)
Add this cron entry (`crontab -e`) for automated daily backups:
```cron
0 2 * * * docker exec atulyam-prod-postgres pg_dump -U postgres pgdb | gzip > /backups/atulyam_$(date +\%F).sql.gz
```

---

## 3. Option B — Render (Blueprint)

1. Push the project to a private GitHub repository.
2. In **Render → Blueprints → New Blueprint Instance**, select your repo (reads `render.yaml`).
3. Create a managed PostgreSQL database (with `pgvector` enabled) or use **Neon** / **Supabase** (both support `pgvector`).
4. Set all `sync: false` env vars inside Render Dashboard.
5. Note: if hosting frontend as a separate **Static Site**, configure Render rewrite rules (or point frontend API base URL via a custom reverse proxy) so `/api/*`, `/oauth2/*`, `/login/oauth2/*`, and `/ws/*` forward to your `atulyam-backend` URL.

---

## 4. Option C — Railway

1. Create a new Railway project and add:
   - **PostgreSQL (`pgvector` template)**
   - **Backend service** (Root Directory: `backend`, Dockerfile: `backend/Dockerfile`) with a persistent volume mounted at `/data`
   - **Frontend service** (Root Directory: `frontend`, Dockerfile: `frontend/Dockerfile`)
2. Set the same production env vars on the backend service.
3. Verify `/actuator/health` returns `{"status":"UP"}`.

---

## 5. Final Step After Deploy — Enable Owner Google Sign-In

Once your live HTTPS domain is active (for example `https://atulyampg.com`):

1. Open [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials).
2. Configure **OAuth consent screen** (App name: `Atulyam PG`, support email: `anups241207@gmail.com`).
3. Create an **OAuth Client ID** (*Web application*):
   - **Authorized JavaScript origins:**
     ```text
     https://atulyampg.com
     ```
   - **Authorized redirect URIs:**
     ```text
     https://atulyampg.com/login/oauth2/code/google
     ```
4. Paste `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` into your host's environment variables and redeploy/restart the backend.
5. Click **Login → Continue with Google (Owner)** with `anups241207@gmail.com` to open `/owner`.
6. Inside **Owner Portal**:
   - Set exact rent prices & `Available` / `Not Available` for **Room 1–Room 5**.
   - Upload your **real UPI QR code** and UPI ID under **Rent Ledger**.
   - Publish your final **Terms & Conditions** under **Terms & AI**.
