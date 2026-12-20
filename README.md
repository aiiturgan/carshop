# CarShop – Online Car Dealership

**Author: Jumabek** · College Final Project

**Live demo:** https://carshop-sigma.vercel.app · **Source:** https://github.com/aiiturgan/carshop

CarShop is a full-stack car dealership website: browse and filter a car catalog, save favorites, send inquiries to the seller, and manage everything from an admin dashboard. Accounts are protected with JWT authentication, e-mail verification and optional two-factor authentication (2FA).

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, React Router, Axios |
| Backend | Node.js, Express, express-validator, helmet, CORS, rate limiting |
| Database | PostgreSQL (`pg`, parameterized SQL) |
| Auth | JWT (`jsonwebtoken`), bcrypt (`bcryptjs`, 12 rounds), TOTP (`otplib`), QR codes (`qrcode`) |
| E-mail | Nodemailer (Gmail SMTP or any SMTP server) |
| DevOps | Docker, Docker Compose, nginx, Vercel (serverless) |

## Features

- **Authentication:** register, login, logout, JWT access tokens, protected routes (backend middleware + React `ProtectedRoute`), hashed passwords.
- **E-mail verification:** signed 24-hour link sent after registration; login is blocked until the account is verified; resend option.
- **Two-factor authentication (optional, enabled by the user in Profile → Account settings):**
  - authenticator app (TOTP, QR code, works with Google/Microsoft Authenticator, Authy);
  - or a 6-digit code sent by e-mail (5-minute expiry, stored as a bcrypt hash, 5 attempts max).
  - TOTP secrets are stored AES-256-GCM encrypted; used codes cannot be replayed; disabling needs the password (and a code for TOTP).
- **CRUD:** cars (admin create/update/delete), my profile (read/update/delete), my favorites, my inquiries (create/read/edit/delete). Users can only access their own data.
- **Catalog:** search, filters (brand, fuel, transmission, body, price, year), sorting, pagination, car details gallery.
- **Admin dashboard:** statistics, cars, users and roles, inquiries.
- **Security:** helmet, CORS limited to the site URL, rate limiting on auth routes, validation on every input, no secrets in the code.

```
carshop/
├── frontend/            React (Vite) + Tailwind
├── backend/             Express API (config, controllers, routes, middleware, utils, tests, scripts)
├── api/index.js         Vercel serverless entry (wraps the same Express app)
├── database/init.sql    Schema + 16 sample cars
├── docker-compose.yml   db + backend + frontend
├── vercel.json          Vercel build and routing
└── .env.example         Settings template
```

---

## 1. Run with Docker

1. Install Docker Desktop.
2. Create the settings file and edit it:
   ```bash
   cp .env.example .env        # PowerShell: copy .env.example .env
   ```
   Set at least `DB_PASSWORD`, `JWT_SECRET` (e.g. `openssl rand -hex 48`), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and the SMTP values (section 3).
3. Start:
   ```bash
   docker compose up --build
   ```
4. Open **http://localhost:3000** (API health: http://localhost:5000/api/health).

Useful: `docker compose down` (stop), `docker compose down -v` (stop and delete the database), `docker compose logs -f backend`.
Sample cars load only when the database volume is created for the first time.

## 2. Run locally without Docker

Requires Node 18+ and PostgreSQL.

```bash
createdb carshop && psql carshop -f database/init.sql
cd backend && npm install && npm run dev        # needs backend/.env (same variables as .env.example, DB_HOST=localhost)
cd frontend && npm install && npm run dev       # http://localhost:5173 (proxies /api to :5000)
```
For local development set `CLIENT_URL=http://localhost:5173` in `backend/.env`.

## 3. E-mail (verification links and 2FA codes)

Gmail example:
1. Google Account → Security → turn on **2-Step Verification**.
2. https://myaccount.google.com/apppasswords → create an app password named "CarShop" (16 characters).
3. In `.env`:
   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_USER=your.address@gmail.com
   SMTP_PASS=<the 16-character app password, no spaces>
   ```
Your normal Gmail password does not work. Never commit `.env`.
For development only, `DEV_LOG_EMAILS=true` prints links and codes in the backend log instead of sending e-mail.

## 4. First admin account

Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` before the first start; the backend (or `setup-db`, see Vercel) creates the verified admin automatically.

## 5. Deploy to Vercel (free Hobby plan)

The frontend is a static build and the Express app runs as one serverless function (`api/index.js`), so website and API share one domain (no CORS problems). Vercel has no PostgreSQL of its own: use a free hosted PostgreSQL such as **Neon** (Vercel Marketplace → Neon, free plan).

1. Push the repository to GitHub and import it in Vercel (framework preset: *Other*; `vercel.json` sets build and output).
2. Create a Neon database and copy its connection string (`DATABASE_URL`).
3. In Vercel → Project → Settings → Environment Variables add:

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` (or `CARSHOP_DATABASE_URL`) | Neon connection string (use a dedicated database for CarShop; the app refuses to initialise a database that holds another app's `users` table) |
   | `JWT_SECRET` | long random string |
   | `CLIENT_URL` | your Vercel URL, e.g. `https://carshop-sigma.vercel.app` |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | your SMTP settings |
   | `TWOFA_ENC_KEY` | long random string (encrypts 2FA secrets) |

4. Create the tables, sample cars and admin once from your computer:
   ```bash
   npm install
   DATABASE_URL="postgres://..." ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=... npm run setup-db
   ```
5. Redeploy. Open the site and check `/api/health`.

Note: serverless functions keep rate-limit counters per instance, so the IP rate limiter is weaker than on a single server; the 5-attempt limit on 2FA codes is stored in the database and stays strict.

## Car photos

The 16 sample cars use photos from Wikimedia Commons (CC BY-SA 4.0 / CC0), stored in `frontend/public/cars/`. Authors and licenses: [frontend/public/cars/CREDITS.md](frontend/public/cars/CREDITS.md). On start the backend fills only empty `image_url` values, so photos set by the admin are never overwritten.

## 6. API endpoints

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/auth/register` | public | Create account, send verification e-mail |
| GET | `/api/auth/verify-email?token=` | public | Activate account |
| POST | `/api/auth/resend-verification` | public | Send the link again |
| POST | `/api/auth/login` | public | Password check. Returns JWT, or `pending_token` if 2FA is on |
| POST | `/api/auth/verify-otp` | public | `{pending_token, code}` → JWT (2FA step 2) |
| GET | `/api/auth/me` | user | Current user |
| POST | `/api/auth/2fa/setup` · `/enable` · `/disable` | user | Manage 2FA (`method`: `totp` or `email`) |
| GET | `/api/cars` | public | List with filters, sorting, pagination |
| GET | `/api/cars/brands` · `/api/cars/:id` | public | Brands · one car |
| POST / PUT / DELETE | `/api/cars[/:id]` | admin | Create / update / delete car |
| GET / PUT / DELETE | `/api/users/:id` | self or admin | Profile read / update / delete |
| GET / POST / DELETE | `/api/favorites[/:carId]` | user | Favorites |
| POST / GET | `/api/inquiries` · `/api/inquiries/mine` | user | Send / list my inquiries |
| PUT / DELETE | `/api/inquiries/:id` | owner | Edit / delete my inquiry |
| GET | `/api/admin/stats` · `/users` · `/inquiries` | admin | Admin data |
| PATCH | `/api/admin/users/:id/role` | admin | Set role |
| DELETE | `/api/admin/inquiries/:id` | admin | Delete inquiry |

Send the JWT as `Authorization: Bearer <token>`.

## 7. Testing

Start the API (with the same `DB_*`/`JWT_SECRET` variables in your shell, and `AUTH_RATE_LIMIT=1000` on the API for repeated runs), then:
```bash
cd backend && npm install && npm test
```
24 automated tests cover registration, bcrypt hashing, e-mail verification (valid, expired, wrong-purpose tokens), JWT (forged and `alg: none` tokens), CRUD against the database, data isolation between users, TOTP and e-mail 2FA (setup, enable, login, wrong/replayed codes, brute-force lock, disable), password change, and input validation.

## 8. Final Project requirements

| # | Requirement | Implementation |
|---|---|---|
| 1 | JWT authentication, registration, login/logout, hashed passwords, protected routes, e-mail verification | `authController.js`, `middleware/auth.js`, `ProtectedRoute.jsx`, Register / Login / VerifyEmail pages |
| 2 | CRUD API connected to the frontend, own-data only, error handling | cars, users, favorites, inquiries controllers; Profile and Admin pages |
| 3 | Docker | `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml` (db + backend + frontend, env variables) |
| 4 | Backend framework | Express: auth, JWT, e-mail, CRUD, 2FA, validation, error middleware |
| 5 | Frontend framework | React + Tailwind: forms, verification flow, profile, 2FA setup/login, loading/error/success states |
| 6 | Two-factor authentication | TOTP (authenticator app) and e-mail code, enabled by the user, enforced at login |
| 7 | Database | PostgreSQL: users, hashed passwords, verification status, 2FA settings, cars, favorites, inquiries, otp (`database/init.sql`) |
| – | IaaS cloud server (AWS/Azure/GCP) | Not part of this version. The app is deployed on Vercel (free plan) instead |

---
CarShop · created by **Jumabek**
