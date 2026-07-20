# Free Deployment Guide — ₹0/month

This is the path to get Friends Luxury PG live and usable by a real hostel
owner for **free**, no credit card, no VPS bill. It trades away two things
compared to the paid VPS path in `DEPLOYMENT.md`: the backend goes to sleep
after 15 minutes of no traffic (first visit after that takes ~30–60 seconds
to wake up), and the whole stack lives across three companies' free tiers
instead of a server you fully control. Everything else — the app, the
features, the data — is identical.

**The stack:**
- **Neon** — free Postgres, permanent, no card, no time limit (500MB storage)
- **Render** — free backend hosting, no card (sleeps when idle)
- **Vercel** — free frontend hosting, no card, never sleeps (it's just static files)

Aadhar photos are stored **inside Postgres** (not on disk), specifically so
Render's free tier — which wipes local files on every restart — can't lose
them. This is already built into the code you have.

---

## 1. Put the code on GitHub

If you haven't already:
```bash
cd friends-pg
git init
git add .
git commit -m "Friends Luxury PG MVP"
```
Create a **private** repository on GitHub (free) and push this to it. Render and Vercel both deploy directly from a GitHub repo.

---

## 2. Database — Neon (5 minutes)

1. Go to neon.tech → sign up (email is enough, no card).
2. Create a project, e.g. `friends-pg`.
3. On the project dashboard, copy the **connection string** — it looks like:
   `postgresql://user:password@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require`
4. Keep this tab open — you'll paste it into Render next.

---

## 3. Backend — Render (10 minutes)

1. Go to render.com → sign up with GitHub (no card needed for the free tier).
2. **New +** → **Web Service** → connect your `friends-pg` repo.
3. Settings:
   - **Root Directory:** `backend`
   - **Runtime:** Python 3
   - **Build Command:** `pip install -r requirements.txt -r requirements-postgres.txt`
   - **Start Command:** `python seed.py && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Instance Type:** Free
4. Add environment variables (Render dashboard → Environment):

   | Key | Value |
   |---|---|
   | `DATABASE_URL` | the Neon connection string from step 2 |
   | `SECRET_KEY` | output of `python3 -c "import secrets; print(secrets.token_urlsafe(48))"` |
   | `ADMIN_PHONE` | e.g. `9999999999` |
   | `ADMIN_PASSWORD` | a real password, not `admin123` |
   | `ADMIN_NAME` | `Hostel Admin` |
   | `ALLOWED_ORIGINS` | leave blank for now — you'll fill this in after step 4 |

5. Deploy. Once it's live, copy the Render URL (e.g. `https://friends-pg-api.onrender.com`).

---

## 4. Frontend — Vercel (5 minutes)

1. Go to vercel.com → sign up with GitHub (no card).
2. **Add New** → **Project** → import the same repo.
3. Settings:
   - **Root Directory:** `frontend`
   - **Framework Preset:** Vite (auto-detected)
4. Environment variable:
   - `VITE_API_BASE` = your Render URL from step 3 (e.g. `https://friends-pg-api.onrender.com`)
5. Deploy. Copy the Vercel URL (e.g. `https://friends-pg.vercel.app`).

---

## 5. Connect the two (2 minutes)

Go back to Render → Environment → set:
```
ALLOWED_ORIGINS=https://friends-pg.vercel.app
```
Save — Render redeploys automatically. Now the backend will accept requests from your live frontend.

---

## 6. Test it

Visit your Vercel URL. Log in with the admin phone/password you set in step 3. Add a test tenant, upload a photo, mark a fee paid, then delete the test tenant. If the first login takes 30–60 seconds to respond, that's Render waking up — normal on the free tier.

---

## 7. Optional: avoid the cold-start delay

Render's free tier includes 750 hours of compute per month — enough to keep one service running continuously all month. A free uptime pinger keeps it awake instead of letting it sleep:

1. Sign up at **UptimeRobot** or **cron-job.org** (both free, no card).
2. Add a monitor that hits `https://your-render-app.onrender.com/` every 10 minutes.

This keeps the backend warm so the owner never sees a slow first load. It's an unofficial workaround, not an official "always-on" feature — if Render changes their free-tier policy, you'd feel it here first.

---

## 8. Handing this to the owner

Same as the paid path: give them the Vercel URL, their admin phone + temporary password (forced change on first login is already built in), and a 5-minute walkthrough of setting up buildings & rooms, adding a tenant, uploading an Aadhar photo, marking fees paid, and confirming a vacate.

Be upfront with them about one thing: this is running on free infrastructure. It's genuinely fine for validating whether they actually want and use this — real tenants, real data, real workflow — but if it becomes something they depend on daily, moving to the paid VPS path (`DEPLOYMENT.md`, ~₹500–800/month) removes the sleep delay and puts you in full control of backups and uptime. That's the natural "if it succeeds" upgrade you already have in mind — and because both paths use the same Postgres database and the same codebase, moving from free to paid later is a data export/import, not a rebuild.

---

## 9. A note on backups (still matters, even for free)

Neon's free tier doesn't guarantee against you accidentally deleting data. Once a week, export a backup to your own laptop:

```bash
# needs the Postgres client tools (psql) installed locally
pg_dump "<your Neon connection string>" | gzip > friends-pg-backup-$(date +%F).sql.gz
```
Keep a few of these somewhere safe (your own Google Drive is fine). It costs nothing and it's the difference between "annoying" and "lost a hostel's tenant records" if something goes wrong.

npm install framer-motion recharts react-hot-toast
npm install framer-motion react-icons