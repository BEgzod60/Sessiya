# Students Test

O'quvchilar va talabalar uchun zamonaviy, tezkor va qulay onlayn test platformasi (O'zbek tilida).

## Texnologiyalar
- **Frontend:** Next.js 15, TypeScript, Tailwind CSS, Framer Motion, Lucide React
- **Backend:** Python FastAPI, SQLAlchemy, Alembic, JWT
- **Ma'lumotlar bazasi:** PostgreSQL
- **AI:** Google Gemini API (`google-genai`)
- **Mobil:** PWA (Manifest, Service Worker, Install Prompt) + Capacitor tayyor konfiguratsiya
- **Deploy:** Docker, Docker Compose, Render (Blueprint), Vercel (frontend)

## Loyiha tuzilishi
```
├── backend/            # FastAPI + SQLAlchemy + Alembic + Gemini AI
├── frontend/           # Next.js + Tailwind + PWA + Capacitor
├── docker-compose.yml  # PostgreSQL + Backend + Frontend
├── render.yaml         # Render Blueprint (DB + Backend + Frontend)
└── .env.example        # Muhit o'zgaruvchilari namunasi
```

## Lokal ishga tushirish (Docker Compose)
1. `.env.example` faylidan `.env` yarating va qiymatlarni to'ldiring:
   ```bash
   cp .env.example .env
   ```
2. Konteynerlarni yig'ib ishga tushiring:
   ```bash
   docker compose up --build -d
   ```
3. Manzillar:
   - Frontend: `http://localhost:3002`
   - Backend API: `http://localhost:8002`
   - Swagger Docs: `http://localhost:8002/docs`
   - Health check: `http://localhost:8002/health`
   - Standart admin: `admin` / `12345678` (birinchi kirishdan so'ng almashtiring)

Loglarni ko'rish: `docker compose logs -f`.
To'xtatish: `docker compose down` (ma'lumotlar bazasi `postgres_data` volume'da saqlanadi).

## Muhit o'zgaruvchilari
| Kalit | Tavsif |
|---|---|
| `DATABASE_URL` | PostgreSQL ulanish satri (`postgresql+psycopg2://...`) |
| `JWT_SECRET_KEY` | JWT imzolash kaliti (production'da kuchli qiymat) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Token amal qilish muddati (daqiqa) |
| `GEMINI_API_KEY` | Google Gemini API kaliti (import uchun) |
| `FRONTEND_URL` | CORS uchun frontend manzili |
| `NEXT_PUBLIC_API_URL` | Frontenddan backendga murojaat manzili (build vaqtida inlined) |
| `DEFAULT_ADMIN_USERNAME` / `DEFAULT_ADMIN_PASSWORD` | Birinchi ishga tushishda yaratiladigan admin |

## Render'da deploy qilish (render.yaml)
1. [Render Dashboard](https://dashboard.render.com/) → **New +** → **Blueprint**.
2. GitHub repo'ni (`BEgzod60/Sessiya`) tanlang. Render `render.yaml` asosida PostgreSQL, backend va frontendni yaratadi.
3. So'ralgan qiymatlarni kiriting:
   - `GEMINI_API_KEY`
   - `DEFAULT_ADMIN_PASSWORD` (standart parolni o'zgartiring)
   - `FRONTEND_URL` — frontend deploy bo'lgach, uning URL'ini kiriting (masalan `https://students-test-frontend.onrender.com`)
   - `NEXT_PUBLIC_API_URL` — backend URL'ini kiriting (masalan `https://students-test-backend.onrender.com`). **Bu qiymat build vaqtida kerak**, shuning uchun avval backendni deploy qilib, keyin frontendni qayta deploy qiling.
4. Backend `$PORT` (Render default `10000`) da tinglaydi — Dockerfile buni avtomatik qo'llaydi, health check: `/health`.
5. Deploy tugagach: frontend URL → backend `FRONTEND_URL`, backend URL → frontend `NEXT_PUBLIC_API_URL` qilib yangilang va ikkalasini redeploy qiling.

> Eslatma: Render'ning bepul PostgreSQL bazasi 30 kundan keyin o'chiriladi. Doimiy ishlatish uchun pullik plan tanlang.

## VPS'da deploy qilish (Docker)
1. Serverda Docker va Docker Compose o'rnatilgan bo'lsin.
2. Repo'ni klonlang va production `.env` yarating:
   ```bash
   git clone https://github.com/BEgzod60/Sessiya.git
   cd Sessiya
   cp .env.example .env
   ```
3. `.env` ichida `JWT_SECRET_KEY`, `DEFAULT_ADMIN_PASSWORD`, `GEMINI_API_KEY`, `FRONTEND_URL`, `NEXT_PUBLIC_API_URL` ni domeningizga moslang (masalan `https://test.example.com`).
4. Ishga tushiring:
   ```bash
   docker compose up --build -d
   ```
5. Oldinga reverse proxy (Nginx/Caddy) qo'yib, TLS (HTTPS) ni yoqing. Frontend `3002`, backend `8002` portlarida ishlaydi.

## Vercel'da frontend deploy (ixtiyoriy)
- **Root Directory:** `frontend`
- **Environment Variable:** `NEXT_PUBLIC_API_URL=https://<backend-url>`
- Backend'ni Render yoki VPS'da qoldiring va uning `FRONTEND_URL` qiymatiga Vercel domenini yozing.

## Testlar
```bash
docker compose exec backend pytest -q
```

## Android APK (Capacitor)
`frontend/capacitor.config.ts` tayyorlangan. Android APK yig'ish uchun:
```bash
cd frontend
npx cap add android
npx cap sync
npx cap open android
```

## CI/CD (GitHub Actions)
Workflow'lar `.github/workflows/` ichida:

| Workflow | Trigger | Vazifa |
|---|---|---|
| `CI` (`ci.yml`) | `main`ga push va PR | Backend testlari (`pytest`) + frontend build (`npm ci && npm run build`) |
| `Deploy` (`deploy.yml`) | CI muvaffaqiyatli tugagach yoki qo'lda | Backend/frontend Docker image'larini GHCR'ga push qiladi va Render deploy hook'larini chaqiradi |

### Sozlash
1. **Render deploy hook'lari:** Render Dashboard → har bir service → **Settings** → **Deploy Hook** → URL'ni nusxalang.
2. **GitHub sozlamalari:** repo → **Settings** → **Secrets and variables** → **Actions**:
   - Secrets:
     - `RENDER_BACKEND_DEPLOY_HOOK` — backend deploy hook URL'i
     - `RENDER_FRONTEND_DEPLOY_HOOK` — frontend deploy hook URL'i
   - Variables:
     - `NEXT_PUBLIC_API_URL` — GHCR uchun build qilinadigan frontend image'ga backend URL'i
3. Agar hook'lar sozlanmasa, `Deploy` workflow faqat Docker image'larni GHCR'ga push qiladi (deploy bosqichi o'tkazib yuboriladi).

Yig'ilgan image'lar:
```bash
docker pull ghcr.io/begzod60/students-test-backend:latest
docker pull ghcr.io/begzod60/students-test-frontend:latest
```

> GHCR image'lari `main`ga har bir muvaffaqiyatli push'da `latest` va commit SHA teg bilan yangilanadi. `Deploy` workflow'ni qo'lda ishga tushirish: **Actions → Deploy → Run workflow**.

## Production checklist
- [ ] `JWT_SECRET_KEY` kuchli va unikal qiymatga almashtirilgan
- [ ] `DEFAULT_ADMIN_PASSWORD` o'zgartirilgan
- [ ] `GEMINI_API_KEY` o'rnatilgan
- [ ] `FRONTEND_URL` haqiqiy frontend domeniga teng (CORS)
- [ ] `NEXT_PUBLIC_API_URL` haqiqiy backend domeniga teng (build vaqtida)
- [ ] HTTPS yoqilgan
- [ ] Ma'lumotlar bazasi zaxira nusxasi (backup) sozlangan
