# 🎬 CineScope UI 🎬

**CineScope** is a video streaming catalog comparison web application.<br>
With it, users can:<br>
- ☑️ compare video streaming platforms across single or combined genres (Horror, Thriller, Documentary, Action, Adventure, etc.).<br>
- ☑️ rank platforms by total available subscription titles (`flatrate`) and average rating of popular highlights.<br>
- ☑️ filter by region (`BR` / `US`) and media format (`All`, `Movies`, `Series`) while inspecting top 5 title posters.<br>

Streaming platforms are rendered dynamically from the backend API response (e.g. Netflix, Amazon Prime Video, Disney+, HBO Max, and any newly added providers).

🚨 **_This repository contains the Web Frontend UI. The Backend API repository is located at `/CineScope/API` and live on Railway._** 🚨

## 🚀 Stack 🚀
- **HTML5 & CSS3** (Glassmorphic Dark Theme, Cinema Accents, Responsive Layout)
- **TypeScript** (Strict DTO typing, ES Modules, Fetch API)
- **Vite 5** (Fast dev server with dynamic local/prod reverse proxy & production bundler)
- **Vercel** (Configured with `/v1/*` and `/health` rewrites to avoid CORS)

## 📖 Getting Started 📖

### Prerequisites
- Node.js (v18+ recommended)
- npm

### Installation
```bash
npm install
```

### Running Locally
By default, the frontend connects to the **Production API on Railway** (`https://cinescope.up.railway.app`):

- **Default / Production Backend (Railway):**
  ```bash
  npm run dev
  # or explicitly:
  npm run dev:prod
  ```
- **Local Backend for Debugging (`localhost:8080`):**
  ```bash
  npm run dev:local
  ```

The application will be available at `http://localhost:8081`.

### Production Build & Type Check
```bash
npm run typecheck
npm run build
```

### Deploy on Vercel
The project is preconfigured for Vercel via `vercel.json` (Vite build + reverse proxy rewrites for `/v1/*` and `/health` to `https://cinescope.up.railway.app`):
1. Import the repository on [vercel.com](https://vercel.com) (**Add New... → Project**).
2. Vercel detects Vite automatically (`buildCommand: npm run build`, `outputDirectory: dist`).
3. Click **Deploy** — no extra environment variables are required.

## 🔗 Backend API Integration 🔗
- **Live API Host (Railway):** `https://cinescope.up.railway.app`
- **Swagger-UI:** `https://cinescope.up.railway.app/swagger-ui/index.html`
- **OpenAPI 3.0 Contract:** `https://cinescope.up.railway.app/swagger.json`
- **Endpoints consumed:**
  - `GET /v1/categorias`
  - `GET /v1/streamings?categorias=HORROR,THRILLER&regiao=BR&tipo=TODOS&operador=OU`
  - `GET /health`
