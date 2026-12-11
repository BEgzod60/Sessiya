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
| `GEMINI_MODEL` / `GEMINI_FALLBACK_MODELS` | Asosiy va ixtiyoriy zaxira Gemini modellari (`503`/`429` bo'lganda avtomatik qayta urinadi; eskirgan modellarni yozmang) |
| `GEMINI_MAX_RETRIES` | Har bir model uchun qayta urinishlar soni (default `4`) |
| `GEMINI_CHUNK_MAX_CHARS` | Katta matn bo'linadigan maksimal hajm (default `8000` belgi) |
| `GEMINI_MAX_OUTPUT_TOKENS` | Har bir bo'lak uchun javob token limiti (default `32768`) |
| `GEMINI_CHUNK_INTERVAL_SECONDS` | Bo'laklar orasidagi pauza, RPM/TPM limitini kamaytiradi (default `1.0`) |
| `GEMINI_RETRY_BASE_SECONDS` / `GEMINI_RETRY_MAX_DELAY_SECONDS` | Retry backoff chegaralari (default `2` / `15` soniya) |
| `FRONTEND_URL` | CORS uchun frontend manzili |
| `NEXT_PUBLIC_API_URL` | Frontenddan backendga murojaat manzili (build vaqtida inlined) |
| `DEFAULT_ADMIN_USERNAME` / `DEFAULT_ADMIN_PASSWORD` | Birinchi ishga tushishda yaratiladigan admin |

## Savollarni javoblari bilan import qilish
AI matndagi ko'rsatilgan to'g'ri javobni o'zgartirmaydi — faqat javob ko'rsatilmagan savollarni o'zi yechadi. Quyidagi formatlar qo'llab-quvvatlanadi:

```text
1. Savol matni?
A) Variant 1
B) Variant 2      ← to'g'ri javob
C) Variant 3
Javob: B

# yoki variant yonida belgi:
✓ B) Variant 2

# yoki matn oxirida kalit:
Javoblar kaliti:
1-B 2-C 3-A
```

- DOCX'da qalin (bold), tagi chizilgan yoki highlight qilingan variant avtomatik to'g'ri deb olinadi.
- `Javob: ...` (matn yoki harf), `To'g'ri javob: ...`, `*`, `✓`, `✔`, `✅`, `(to'g'ri)` belgilari ishlaydi.
- Kalit `1-B, 2-C` yoki `1. B` ko'rinishida ham bo'lishi mumkin.
- Katta PDF/DOCX bo'laklarga bo'linib yuboriladi; savollar tartibi saqlanadi va bo'laklar takrorlanmaydi.
- `429` daqiqalik limit bo'lsa serverdagi `retryDelay` bilan qayta uriniladi. Kunlik limit tugasa AI to'xtaydi, qolgan bo'laklar oddiy tahlil qilinadi va admin'ga aniq o'zbekcha ogohlantirish ko'rsatiladi.
- AI ishlamasa ham savollar yo'qolmaydi: import qo'lda tahrirlash uchun ochiladi.

### Gemini limitlari va diagnostika
- `gemini-3.5-flash-lite` API ma'lumotiga ko'ra: input limiti `1 048 576` token, output limiti `65 536` token.
- `8000` belgili bo'lak taxminan `3 900` input token bo'ladi; 40 ta savol uchun output `9 000–12 000` tokengacha yetishi mumkin. Shu sabab `GEMINI_MAX_OUTPUT_TOKENS=32768` qilib qo'yilgan (eski `8192` limitda JSON kesilib qolardi).
- Har bo'lak uchun log: `Gemini chunk 1/3: 7971 chars, prompt_tokens=3875, output_tokens=9697, finish=FinishReason.STOP`.
- `finish=FinishReason.MAX_TOKENS` bo'lsa, o'sha bo'lak oddiy tahlilga o'tadi va admin'ga ogohlantirish beriladi.

## Render'da deploy qilish (render.yaml)
1. [Render Dashboard](https://dashboard.render.com/) → **New +** → **Blueprint**.
2. GitHub repo'ni (`BEgzod60/Sessiya`) tanlang. Render `render.yaml` asosida PostgreSQL, backend va frontendni yaratadi.
3. Faqat ikkita maxfiy qiymat so'raladi:
   - `GEMINI_API_KEY`
   - `DEFAULT_ADMIN_PASSWORD` (standart `12345678` parolni o'zgartiring)

   `FRONTEND_URL` va `NEXT_PUBLIC_API_URL` qo'lda kiritilmaydi: `render.yaml` ularni `fromService` + `RENDER_EXTERNAL_URL` orqali avtomatik oladi. Shu sababli frontend backend URL'ini build vaqtida to'g'ri oladi va CORS ham avtomatik sozlanadi.
4. Backend `$PORT` (Render default `10000`) da tinglaydi — Dockerfile buni avtomatik qo'llaydi, health check: `/health`.
5. Deploy tugagach `https://students-test-frontend.onrender.com` manzilini ochib, admin login bilan tekshiring. Custom domen qo'shsangiz, backend'dagi `FRONTEND_URL` ni dashboard'da o'sha domenga yangilang (aks holda CORS ishlamaydi).

> Eslatma: Render'ning bepul PostgreSQL bazasi 30 kundan keyin o'chiriladi, bepul web service'lar esa ~15 daqiqa harakatsizlikdan keyin uxlaydi (birinchi so'rov sekinroq bo'ladi). Doimiy ishlatish uchun pullik plan tanlang.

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

## Logo va ikonkalar
Bir xil logotip barcha joyda ishlatiladi:

| Joy | Fayl |
|---|---|
| Brauzer tab (favicon) | `frontend/src/app/icon.png` (512×512) |
| iOS "Add to Home Screen" | `frontend/src/app/apple-icon.png` (180×180) |
| PWA / o'rnatilgan ilova ikonkasi | `frontend/public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (`manifest.json`) |
| Sayt sarlavhasidagi logo | `frontend/public/icons/icon-192.png` |
| Android APK launcher ikonkasi | `frontend/resources/icon.png` (1024×1024) |

Logotipni almashtirsangiz, shu fayllarni yangilang va `manifest.json` dagi ikonkalar nomini o'zgartirmang.

## Android APK (Capacitor)

APK alohida veb-nusxa saqlamaydi: `frontend/capacitor.config.ts` dagi `server.url` production frontend'ni (`https://students-test-frontend.onrender.com`) ko'rsatadi, ilova WebView orqali shu saytni yuklaydi. Natijada:

- **APK avtomatik yangilanadi.** Admin panelda (`/admin`) qo'shilgan testlar, savollar va saytdagi har qanday o'zgarish APK'ni qayta yig'masdan darhol ko'rinadi — Play Store'ga yangi versiya yuklash shart emas.
- **Ma'lumotlar saqlanadi.** Savollar, sessiyalar va natijalar Render PostgreSQL bazasida turadi, APK faqat login tokenini saqlaydi. Ilovani yopib-ochish yoki yangilash ma'lumotlarni o'chirmaydi.
- **APK faqat shu hollarda qayta yig'iladi:** ilova nomi/ikona/`appId` o'zgarsa yoki frontend servisining domeni o'zgarsa (u holda `capacitor.config.ts` dagi `PRODUCTION_URL` ni yangilang).

Yig'ish:
```bash
cd frontend
npm ci
npx cap add android   # faqat birinchi marta; android/ papkasi git'ga kirmaydi
npx @capacitor/assets generate --android   # resources/icon.png dan launcher ikonkalar
npm run cap:sync      # out/ yaratib, konfiguratsiyani android loyihaga ko'chiradi
npx cap open android  # Android Studio → Build → Build APK(s)
```

Lokal backend/frontend bilan sinash uchun URL'ni bering:
```bash
NEXT_PUBLIC_APP_URL=http://192.168.1.10:3000 npm run cap:sync
```

> Render'ning bepul web service'i ~15 daqiqa harakatsizlikdan keyin uxlaydi, shuning uchun ilova birinchi ochilishda 30–60 soniya kutishi mumkin; keyingi so'rovlar tez javob beradi.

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
