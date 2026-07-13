# Friends Luxury PG — Hostel Management System

> **Deploying this for a real hostel owner?**
> - No budget → [`FREE_DEPLOYMENT.md`](./FREE_DEPLOYMENT.md) (Render + Vercel + Neon, ₹0/month)
> - Ready to pay for reliability → [`DEPLOYMENT.md`](./DEPLOYMENT.md) (Docker on a VPS, ~₹500–800/month)
>
> This README covers local development.

A full-stack tenant/admin management app for "Friends Luxury PG Accommodation for Men's" (KPHB, Hyderabad), built from the guest information sheet and rules & regulations form.

- **Backend:** FastAPI + SQLAlchemy + JWT auth with role-based access control (admin / tenant), SQLite by default (swap to Postgres for production in one line).
- **Frontend:** React 18 (Vite) + Tailwind CSS.
- **Aadhar card photos** are uploaded from the browser, resized/compressed server-side with Pillow, stored on disk, and served only to the tenant themself or an admin via an authenticated endpoint (never a public URL).

---

## 1. What's included

| Feature | Where |
|---|---|
| Admin login + tenant logins (JWT) | `backend/app/routers/auth.py` |
| Buildings & rooms inventory, live vacancy by building/room/beds | `backend/app/routers/buildings.py` + Admin "Buildings & Vacancies" tab |
| Tenant CRUD — every field required, no partial records | `backend/app/routers/tenants.py`, enforced in `schemas.py` and the add-tenant form |
| Aadhar photo upload / view / delete (also required per tenant) | `backend/app/routers/photos.py` |
| Late fee calculation (₹100/day after 4-day grace, per house rules) | `backend/app/fee_logic.py` |
| Daily "fee not paid" list | Admin Overview tab |
| Vacate notice (advance warning) + same-day vacate confirmation that frees the bed | Tenant self-service + Admin "Vacate notices" tab |
| Permanent archive — vacated tenants are never deleted, searchable by name anytime | `GET /tenants/search`, Admin "Search all records" |
| Admin dashboard (Overview / Tenants / Buildings & Vacancies / Fees / Notices) | `frontend/src/pages/AdminDashboard.jsx` |
| Tenant self-service dashboard | `frontend/src/pages/TenantDashboard.jsx` |
| Forced password change on first login | `frontend/src/pages/ChangePassword.jsx` |

---

## 2. Prerequisites

- Python 3.10+
- Node.js 18+
- (Optional, production) PostgreSQL

---

## 3. Backend setup

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

pip install -r requirements.txt

cp .env.example .env            # edit SECRET_KEY, admin phone/password
python seed.py                  # creates the database + the admin account

uvicorn app.main:app --reload --port 8000
```

The API is now live at `http://localhost:8000`. Interactive docs (Swagger UI) at `http://localhost:8000/docs` — useful for testing endpoints directly.

**Default admin login** (from `.env`): phone `9999999999`, password `admin123` — change these in `.env` before running `seed.py`, and change the password again after first login in any real deployment.

---

## 4. Frontend setup

Open a second terminal:

```bash
cd frontend
npm install

cp .env.example .env            # VITE_API_BASE=http://localhost:8000

npm run dev
```

Visit `http://localhost:5173`. Log in as admin with the credentials above.

---

## 5. How tenant accounts work

0. **First time only:** go to **Buildings & Vacancies** and add your buildings (e.g. "Building A", "Building B") and their rooms with bed counts. You need at least one room before you can add a tenant.
1. Admin adds a tenant from **Tenants → +** — every field is required (Aadhar No., building & room, joining date, father's details, permanent address, qualification, guardian, deposit, fee, rules agreement, and the Aadhar photo). The form blocks saving and lists exactly what's missing if anything is left blank.
2. A login is created automatically: **username = phone number**, **default password = last 6 digits of the phone number** (or a password the admin sets explicitly).
3. The tenant logs in at the same URL, is immediately prompted to set their own password, and lands on their personal dashboard: fee status, deposit/refund, their own Aadhar photo, and a place to give vacate notice.
4. **When a tenant actually leaves:** either the tenant or the admin confirms it (tenant dashboard → "I'm vacating", or admin → tenant detail → "Mark as vacated"). This immediately frees their bed — it shows as vacant in Buildings & Vacancies — and removes them from the active tenant list and daily fee-due list. Their full record is never deleted; it's archived and always reachable via **Tenants → Search all records** by typing their name.

---

## 6. Aadhar photo storage — how it's actually handled

- Uploaded via `POST /tenants/{id}/aadhar-photo` (multipart), admin-only.
- The server resizes the image (longest side capped, default 1400px) and re-saves it as a compressed JPEG using Pillow — a typical phone photo (3–8MB) becomes a few hundred KB.
- The compressed bytes are stored **directly in the Postgres database** (not the filesystem), specifically so the app works unmodified on free hosts with ephemeral disks (see `FREE_DEPLOYMENT.md`) — one database backup covers tenant data and photos together.
- Retrieval is via `GET /tenants/{id}/aadhar-photo`, which requires a valid JWT belonging to that tenant or an admin — there is no static/public file URL, so photos can't be scraped or linked externally.
- Deleting a tenant deletes their stored photo along with the rest of their record.

---

## 7. Project structure

```
friends-pg/
├── backend/
│   ├── app/
│   │   ├── main.py            FastAPI app + CORS + router registration
│   │   ├── config.py          Settings (reads .env)
│   │   ├── database.py        SQLAlchemy engine/session
│   │   ├── models.py          User, TenantProfile, Payment, LateEntry
│   │   ├── schemas.py         Pydantic request/response models
│   │   ├── security.py        JWT + bcrypt password hashing
│   │   ├── deps.py            Auth dependencies (get_current_user, require_admin)
│   │   ├── fee_logic.py       Due-date/late-fine calculation
│   │   └── routers/
│   │       ├── auth.py
│   │       ├── tenants.py
│   │       └── photos.py
│   ├── seed.py                 Creates tables + default admin
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── api/client.js        Axios instance + all API calls
    │   ├── context/AuthContext.jsx
    │   ├── components/          Shared UI atoms, TenantForm, AadharPhotoViewer
    │   ├── pages/                Login, ChangePassword, AdminDashboard, TenantDashboard
    │   ├── App.jsx                Routing + protected routes
    │   └── main.jsx
    ├── package.json
    └── .env.example
```

---

## 8. Capacity notes (tested reasoning, not benchmarks)

- **Aadhar photos:** compressed to ~150–400KB each on upload. 500 tenants ≈ 150MB on disk — trivial.
- **SQLite:** now runs in WAL mode (`app/database.py`), which lets reads proceed during a write instead of locking the whole file. Comfortable for a single hostel's staff + 500 tenants hitting the API. If you ever run multiple app servers behind a load balancer, move to Postgres first — SQLite is a single-file, single-machine database.
- **Tenant list endpoint** currently returns all tenants in one response. At 500 rows this is still a small payload (well under 1MB) and the admin UI renders it without trouble. If you later grow well past that (multiple properties, thousands of tenants), add pagination to `GET /tenants` and the admin table.

## 9. Moving this to production

This MVP is fully functional but deliberately simple. Before putting real tenant data (Aadhar numbers, photos) on it:

1. **Switch to Postgres** — change `DATABASE_URL` in `.env` to a `postgresql://...` URL and `pip install -r requirements-postgres.txt`. The app auto-detects the URL and needs no other code changes (see `app/config.py`).
2. **Move the JWT out of localStorage** — use an httpOnly, secure cookie instead, to reduce XSS exposure for a token that can read Aadhar data.
3. **HTTPS everywhere** — required if this ever leaves localhost, especially given the personal data involved.
4. **Rate-limit `/auth/login`** — to slow down password guessing (e.g. `slowapi`).
5. **Encrypt Aadhar numbers at rest** — column-level encryption (e.g. `sqlalchemy-utils` `EncryptedType`) rather than plain text.
6. **Object storage for photos** — S3 (or S3-compatible) with signed URLs instead of local disk, once you're off a single server.
7. **Backups** — scheduled DB dumps; local disk uploads should be included in the backup too, or migrated to object storage first.
8. **Admin audit log** — who viewed/edited/deleted which tenant record and when, given the sensitivity of the data.
9. **Password reset flow** — currently only an admin can effectively reset a tenant's access (by editing their phone/creating fresh); add a proper reset-via-OTP flow if tenants need self-service.

This backend/frontend split (FastAPI + JWT/RBAC + React) mirrors the stack from your task and knowledge management project, so most of the production-hardening steps above are the same patterns you've already used there.
