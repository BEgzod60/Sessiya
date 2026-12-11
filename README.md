# Students Test

O'quvchilar va talabalar uchun zamonaviy, tezkor va qulay onlayn test platformasi (O'zbek tilida).

## Texnologiyalar
- **Frontend:** Next.js 15, TypeScript, Tailwind CSS, Framer Motion, Lucide React
- **Backend:** Python FastAPI, SQLAlchemy, Alembic, JWT
- **Ma'lumotlar bazasi:** PostgreSQL
- **AI:** Google Gemini API (`google-genai`)
- **Mobil:** PWA (Manifest, Service Worker, Install Prompt) + Capacitor tayyor konfiguratsiya
- **Deploy:** Docker, Docker Compose, Render

## Loyiha tuzilishi
```
├── backend/            # FastAPI + SQLAlchemy + Alembic + Gemini AI
├── frontend/           # Next.js + Tailwind + PWA + Capacitor
├── docker-compose.yml  # PostgreSQL + Backend + Frontend
└── .env.example        # Muhit o'zgaruvchilari namunasi
```

## Ishga tushirish (Docker Compose)
1. `.env.example` faylidan `.env` yarating va kerakli qiymatlarni kiriting:
   ```bash
   cp .env.example .env
   ```
2. Konteynerlarni ishga tushiring:
   ```bash
   docker compose up --build
   ```
3. Ilova manzillari:
   - Frontend: `http://localhost:3000`
   - Backend API: `http://localhost:8000`
   - Swagger Docs: `http://localhost:8000/docs`
   - Standart admin: `admin` / `12345678` (kirgandan so'ng parolni almashtiring)

## Render'da deploy qilish
1. **PostgreSQL:** Render'da yangi PostgreSQL database yarating va `Internal Database URL` ni oling.
2. **Backend (Web Service):**
   - Root Directory: `backend`
   - Environment: `Docker`
   - Env vars: `DATABASE_URL`, `JWT_SECRET_KEY`, `GEMINI_API_KEY`, `FRONTEND_URL`
3. **Frontend (Web Service):**
   - Root Directory: `frontend`
   - Environment: `Docker`
   - Build Arg / Env var: `NEXT_PUBLIC_API_URL=https://your-backend.onrender.com`

## Android APK (Capacitor)
`frontend/capacitor.config.ts` tayyorlangan. Kelajakda Android APK yig'ish uchun:
```bash
cd frontend
npx cap add android
npx cap sync
npx cap open android
```
