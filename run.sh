#!/usr/bin/env bash
# CampusOS — one-click setup & run (macOS / Linux)
# Usage:  bash run.sh        (build + start on http://localhost:3000)
set -e
cd "$(dirname "$0")"

echo "==> [1/6] Checking Node.js (need 18.18+) ..."
command -v node >/dev/null || { echo "Node.js nahi mila. https://nodejs.org se install karo (LTS)."; exit 1; }

# --- .env -------------------------------------------------------------------
if [ ! -f .env ]; then
  echo "==> [2/6] .env bana raha hoon (.env.example se) ..."
  cp .env.example .env
else
  echo "==> [2/6] .env already hai — theek hai."
fi

# Fill in a real JWT_SECRET when the template left it blank, so sessions are
# signed with a private key instead of the app's per-process fallback.
if grep -qE '^JWT_SECRET=\s*$' .env; then
  SECRET="$(node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))")"
  if sed --version >/dev/null 2>&1; then
    sed -i "s|^JWT_SECRET=.*|JWT_SECRET=${SECRET}|" .env
  else
    sed -i '' "s|^JWT_SECRET=.*|JWT_SECRET=${SECRET}|" .env   # BSD/macOS sed
  fi
  echo "    JWT_SECRET generate kar diya."
fi

# --- PostgreSQL -------------------------------------------------------------
echo "==> [3/6] PostgreSQL check ..."
if command -v docker >/dev/null; then
  echo "    Docker mila — local Postgres container start kar raha hoon (docker compose up -d db)"
  docker compose up -d db >/dev/null 2>&1 || true
  for i in $(seq 1 30); do
    docker exec campusos-db pg_isready -U postgres >/dev/null 2>&1 && break
    sleep 1
  done
else
  echo "    Docker nahi hai. Postgres chalu hona chahiye aur .env ka DATABASE_URL sahi hona chahiye."
fi

# --- Dependencies -----------------------------------------------------------
echo "==> [4/6] Dependencies install kar raha hoon (agar zaroorat ho) ..."
[ -d node_modules ] || npm install

# --- Schema -----------------------------------------------------------------
# drizzle-kit reads DATABASE_URL from .env, so the tables are created in exactly
# the database the app will query.
echo "==> [5/6] Database tables bana raha hoon ..."
npm run db:push
echo "    Schema verify kar raha hoon ..."
if ! node scripts/db-verify.mjs; then
  echo ""
  echo ">>> Database setup poora nahi hua. Upar wala error dekho."
  echo ">>> Sabse aam wajah: PostgreSQL chal nahi raha, ya .env ka DATABASE_URL galat hai."
  exit 1
fi

# --- Build + start ----------------------------------------------------------
echo "==> [6/6] Build + Start ..."
npm run build
echo ""
echo ">>> CampusOS chalu: http://localhost:3000  (band karne ke liye Ctrl+C)"
npm start
