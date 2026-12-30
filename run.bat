@echo off
REM CampusOS - one-click setup & run (Windows)
cd /d "%~dp0"

echo ==^> [1/6] Checking Node.js ...
where node >nul 2>nul || (echo Node.js nahi mila. https://nodejs.org se LTS install karo. & pause & exit /b 1)

REM --- .env ------------------------------------------------------------------
if not exist .env (
  echo ==^> [2/6] .env bana raha hoon ...
  copy .env.example .env >nul
) else (
  echo ==^> [2/6] .env already hai.
)

REM Fill in a real JWT_SECRET when the template left it blank.
for /f "tokens=2 delims==" %%S in ('findstr /b /c:"JWT_SECRET=" .env') do set EXISTING_SECRET=%%S
if "%EXISTING_SECRET%"=="" (
  for /f %%S in ('node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"') do set NEW_SECRET=%%S
  powershell -NoProfile -Command "(Get-Content .env) -replace '^JWT_SECRET=.*', 'JWT_SECRET=%NEW_SECRET%' | Set-Content .env"
  echo     JWT_SECRET generate kar diya.
)

echo ==^> [3/6] PostgreSQL check ...
where docker >nul 2>nul && (
  echo     Docker mila - local Postgres start kar raha hoon ...
  docker compose up -d db
) || (
  echo     Docker nahi hai. Postgres chalu hona chahiye aur .env ka DATABASE_URL sahi hona chahiye.
)

echo ==^> [4/6] Dependencies ...
if not exist node_modules npm install

echo ==^> [5/6] Database tables ...
call npm run db:push
echo     Schema verify kar raha hoon ...
call node scripts/db-verify.mjs
if errorlevel 1 (
  echo.
  echo ^>^>^> Database setup poora nahi hua. Upar wala error dekho.
  echo ^>^>^> Sabse aam wajah: PostgreSQL chal nahi raha, ya .env ka DATABASE_URL galat hai.
  pause
  exit /b 1
)

echo ==^> [6/6] Build + Start ...
call npm run build
echo.
echo ^>^>^> CampusOS chalu: http://localhost:3000   (band karne ke liye Ctrl+C)
call npm start
