# Deployment Guide — Friends Luxury PG

This covers taking the app from your laptop to a real server the hostel owner
will use daily, storing real tenants' Aadhar numbers and photos. Follow it in
order — don't skip the "before you go live" section, since that's the
difference between a demo and something safe to hand to a paying customer.

---

## 0. Two ways to host this — pick one

| | **Docker on a VPS** (this guide) | **Managed platforms** (Render/Railway + Vercel) |
|---|---|---|
| Monthly cost | ~₹400–800 (cheapest VPS tier) | Often free to start, then similar or more |
| Setup effort | Higher, one-time | Lower, but you're learning their dashboard instead |
| Ongoing maintenance | You patch the server occasionally | Mostly automatic |
| Data control | Full — files live on a server you control | Fine, but Aadhar data sits on a third party's infra |
| Best if | You want to fully own this and reuse the skill for future clients | You want the fastest path to "live" and don't mind a platform dependency |

Given you're already comfortable with FastAPI/deployment concepts and this may
turn into a small business for you, the VPS + Docker path below is the one
worth learning properly — it's the same pattern you'll use for every future
client. If you'd rather go the managed route for this first one, the backend
deploys to Render as a standard FastAPI service (with their free Postgres),
and the frontend deploys to Vercel/Netlify as a static Vite build with
`VITE_API_BASE` pointed at the Render URL — no Docker required for that path.

---

## 1. Before you go live — non-negotiable

1. **Buy a domain** (e.g. `friendspg.in`, ~₹500–800/year from any registrar). Aadhar data over plain HTTP is not acceptable even for a small hostel.
2. **Generate a real `SECRET_KEY`:**
   ```bash
   python3 -c "import secrets; print(secrets.token_urlsafe(48))"
   ```
   Put this in your `.env`, not the placeholder from `.env.example`.
3. **Set a strong admin password** — not `admin123`. You (the developer) will hand this to the owner once, over a call or in person — not over WhatsApp/email in plain text if you can avoid it.
4. **Decide who owns the server login.** You'll be the one doing `ssh`, updates, and backups unless you train the owner or hire someone. Be upfront with the owner about this — it's an ongoing responsibility, not a one-time handoff.

---

## 2. Get a VPS

Any of these work fine for one hostel's traffic — pick based on what's easiest for you to pay for from India:
- **Hetzner** (cheapest, EU-based, works fine for India-facing traffic)
- **DigitalOcean** (good docs, slightly pricier)
- **AWS Lightsail** / **Oracle Cloud Free Tier** (if you want to stay in the free tier)

Minimum spec: 1 vCPU, 2GB RAM, Ubuntu 22.04. That comfortably handles 500 tenants.

Point your domain's DNS **A record** at the server's IP address before continuing (this can take a few minutes to a few hours to propagate).

---

## 3. Server setup (one time)

SSH into the fresh server, then:

```bash
# Docker + Compose
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
newgrp docker

# Nginx (for SSL termination) + Certbot
sudo apt update
sudo apt install -y nginx certbot python3-certbot-nginx
```

---

## 4. Deploy the app

```bash
git clone <your-repo-url> friends-pg   # or scp the folder up if not using git
cd friends-pg

cp .env.example .env
nano .env    # fill in POSTGRES_PASSWORD, SECRET_KEY, ADMIN_PHONE, ADMIN_PASSWORD, ALLOWED_ORIGINS

docker compose up -d --build
docker compose ps    # confirm db, backend, frontend are all "Up"
```

`ALLOWED_ORIGINS` in `.env` should be your real domain, e.g. `https://friendspg.in`.

The frontend container is listening on `127.0.0.1:8080` on the server (not exposed to the internet directly — that's intentional, host Nginx handles that next).

---

## 5. Put Nginx + HTTPS in front of it

```bash
sudo cp deploy/host-nginx.conf /etc/nginx/sites-available/friends-pg
sudo nano /etc/nginx/sites-available/friends-pg   # replace yourdomain.com with your real domain
sudo ln -s /etc/nginx/sites-available/friends-pg /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

# Get a free SSL certificate and auto-configure Nginx for HTTPS:
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

Certbot edits the Nginx config to redirect HTTP → HTTPS and sets up auto-renewal. Visit `https://yourdomain.com` — you should see the login page.

---

## 6. First login & handoff data

The backend runs `seed.py` automatically on startup, creating the admin account from your `.env` values. Log in once yourself to confirm everything works end-to-end: add a test tenant, upload a photo, mark a fee paid, then delete the test tenant.

---

## 7. Backups (don't skip this)

Real Aadhar data with no backup is a liability, not just an inconvenience. Aadhar photos now live inside Postgres (not on disk), so a single database dump backs up everything — tenant records and photos together. A simple daily cron job:

```bash
# /etc/cron.daily/friends-pg-backup (make executable: chmod +x)
#!/bin/bash
cd /path/to/friends-pg
mkdir -p /root/backups
docker compose exec -T db pg_dump -U friends_pg friends_pg | gzip > /root/backups/db-$(date +%F).sql.gz
find /root/backups -mtime +14 -delete   # keep 2 weeks
```
Ideally also copy these off the server periodically (e.g. to your own Google Drive or S3) so a server failure doesn't take the backups with it.

---

## 8. Updating the app later

```bash
cd friends-pg
git pull                       # or re-upload changed files
docker compose up -d --build   # rebuilds only what changed
```

---

## 9. Handoff checklist for the hostel owner

Give the owner:
- [ ] The site URL (`https://yourdomain.com`)
- [ ] Their admin phone number + a temporary password (they'll be forced to set their own on first login — this is already built in)
- [ ] A short walkthrough (in person or a 5-minute screen recording) covering: setting up buildings & rooms, adding a tenant, uploading their Aadhar photo, marking a fee paid, and how vacating works (tenant or admin confirms it, bed frees up, record stays archived and searchable by name)
- [ ] Your contact info for issues, and what you charge (if anything) for ongoing support/hosting
- [ ] A plain-language note that this stores government ID data, so they shouldn't share their login, and should tell you immediately if a phone/laptop with access is lost or stolen

One honest point worth being direct about, since you're the one deploying this: as the developer, you're taking on a real responsibility here. Aadhar numbers and photos are sensitive personal data under India's data protection law (the DPDP Act, 2023). Running this for one hostel casually is a very different thing from turning it into a product for many hostel owners — if this grows past one client, it's worth a proper conversation with someone who knows Indian data-protection compliance rather than guessing. I'm not a lawyer and this isn't legal advice, just a flag worth taking seriously given what's being stored.
