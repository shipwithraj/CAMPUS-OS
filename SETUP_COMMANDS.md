# CampusOS — Complete Run Commands

> Ye file `CampusOS_DATABASE_FIXED_VERIFIED.zip` ke andar bhi hai.

---

## 0. Prerequisites (ek baar check kar lo)

```bash
node -v      # 18.18+ chahiye (20.x recommended)
npm -v
```

PostgreSQL chahiye — **ya to** installed ho, **ya** Docker ho:

```bash
docker -v            # agar ye chalta hai to database ke liye kuch install karne ki zaroorat nahi
```

---

## 1. ZIP extract karo

```bash
unzip CampusOS_DATABASE_FIXED_VERIFIED.zip -d CampusOS
cd CampusOS
```

Windows par: ZIP par right-click → **Extract All** → phir Command Prompt us folder me kholo.

---

## 2. Method A — Ek hi command (aasaan tarika) ⭐

`run.sh` / `run.bat` khud hi:
`.env` banata hai → `JWT_SECRET` generate karta hai → Postgres (Docker) start karta hai →
`npm install` → tables banata hai → schema verify karta hai → build + start karta hai.

**macOS / Linux:**
```bash
bash run.sh
```

**Windows:**
```cmd
run.bat
```

Bas. Browser me kholo: **http://localhost:3000**

> Agar Docker nahi hai to pehle apna Postgres chalu rakho aur `.env` me `DATABASE_URL` sahi karo
> (Method B ke step 2–3 dekho), phir `run.sh` chalao.

---

## 3. Method B — Manual, step by step

### Step 1 — Dependencies install

```bash
npm install
```

### Step 2 — `.env` file banao

```bash
cp .env.example .env          # macOS / Linux
copy .env.example .env        # Windows
```

### Step 3 — `JWT_SECRET` generate karo aur `.env` me daalo

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Output ko copy karke `.env` me `JWT_SECRET=` ke aage paste kar do.

### Step 4 — PostgreSQL chalu karo

**Agar Docker hai (sabse aasaan):**
```bash
docker compose up -d db
```

**Agar local Postgres hai** to bas server chalu hona chahiye aur `app_db` database bana hona chahiye:

```bash
# Windows (Command Prompt)
psql -U postgres -c "CREATE DATABASE app_db;"

# macOS (Homebrew)
brew install postgresql@16
brew services start postgresql@16
createdb app_db

# Linux (Debian/Ubuntu)
sudo apt install postgresql
sudo systemctl start postgresql
sudo -u postgres psql -c "CREATE DATABASE app_db;"
```

`.env` me `DATABASE_URL` apne hisaab se set karo:
```
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db
```

### Step 5 — Tables banao (schema push)

```bash
npm run db:push
```
Ye pehle batayega ki **kaunse database me** tables bana raha hai — dhyaan se dekh lo.

### Step 6 — Verify karo ki DB sahi juda hai

```bash
npm run db:verify
```
Sab `PASS` aana chahiye:
```
PASS  all 9 required tables exist
PASS  all 10 required columns exist
PASS  write + read round-trip works
```

### Step 7 — Build + Start

```bash
npm run build
npm start
```

Ab kholo: **http://localhost:3000**

### (Alternative) Development mode — code change karte waqt

```bash
npm run dev
```
`http://localhost:3000` par hot-reload ke saath chalega.

> **Pehli baar start karne par:** khaali database khud hi demo data se bhar jayega
> (8 clubs, 160 students, 43 events, ~2580 registrations). Log me dikhega:
> `[boot] database is empty — seeding demo data`

---

## 4. Login credentials (demo)

| Role | Email | Password |
|---|---|---|
| Student | `student@campusos.in` | `Student@123` |
| Club | `club@campusos.in` | `Club@123` |
| Admin | `admin@campusos.in` | `Admin@123` |

Baaki students ka password: `Campus@123` · baaki clubs ka: `Club@123`

---

## 5. Useful commands

```bash
npm run dev          # development server (hot reload)
npm run build        # production build
npm start            # production server  → http://localhost:3000
npm run typecheck    # TypeScript check
npm run lint         # ESLint

npm run db:push      # tables banaye/update kare (DATABASE_URL wale DB me)
npm run db:verify    # DB connection + schema verify (+ write/read test)
npm run db:generate  # SQL migration files regenerate kare
npm run db:studio    # Drizzle Studio — browser me DB data dekho/edit karo

npm run seed         # demo data dobara seed karo (server chalu hona chahiye)
npm run smoke        # end-to-end test — 23 checks, sab PASS hone chahiye
```

Server chalte hue doosre terminal me:
```bash
BASE_URL=http://localhost:3000 npm run smoke
```

---

## 6. Sabse pehle yahi check karo (health)

```bash
curl http://localhost:3000/api/health
```

**Sahi output:**
```json
{ "ok": true, "reachable": true, "schemaReady": true, "missingTables": [] }
```

---

## 7. Troubleshooting

| Error / Message | Matlab | Fix |
|---|---|---|
| `DATABASE_URL is not set` | `.env` nahi hai ya usme value khaali hai | `cp .env.example .env` karke `DATABASE_URL` set karo, restart |
| `Database is reachable but missing 9 table(s)` | Tables us DB me nahi hain | `npm run db:push` |
| `relation "events" does not exist` (42P01) | Tables **kisi doosre** database me ban gaye | `.env` ka `DATABASE_URL` check karo, phir `npm run db:push` |
| `Cannot reach the database` | Postgres chal nahi raha / host-port galat | `docker compose up -d db` ya local Postgres start karo |
| `Database authentication failed` (28P01) | User/password galat | `DATABASE_URL` me credentials theek karo |
| `JWT_SECRET is not set...` (warning) | Secret nahi mila | `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` chalao aur `.env` me daalo |
| Port 3000 already in use | Koi aur process chal raha hai | `npm start -- -p 3001` |
| Tables ban gayi par app khaali | DB empty hai | Server restart karo (auto-seed hoga) ya `npm run seed` |

**Pura reset chahiye?**
```bash
sudo -u postgres psql -c "DROP DATABASE app_db;" -c "CREATE DATABASE app_db;"
npm run db:push
npm run db:verify
npm start
```

---

## 8. Cloud database (Supabase / Neon / RDS) use karna ho

```bash
# .env
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DBNAME?sslmode=require
DATABASE_SSL=no-verify      # agar TLS certificate verify fail ho
JWT_SECRET=<generated-secret>
```
Phir `npm run db:push` → `npm run db:verify` → `npm start`.
Dono (app aur migrations) wahi ek `DATABASE_URL` use karte hain, to tables sahi DB me hi banenge.
