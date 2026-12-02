# 🎬 CineScope UI 🎬

**CineScope** é uma aplicação web de comparação de catálogos de streamings de vídeo.<br>
Com ela, o usuário pode:<br>
- ☑️ comparar plataformas de streaming por categorias isoladas ou combinadas (Terror, Suspense, Documentário, Ação, Aventura, etc.).<br>
- ☑️ ranquear streamings pela quantidade de títulos incluídos na assinatura (`flatrate`) e nota média dos destaques populares.<br>
- ☑️ filtrar por região (`BR` / `US`) e formato (`Todos`, `Filmes`, `Séries`), visualizando pôsteres dos 5 principais títulos.<br>

As plataformas comparadas são renderizadas dinamicamente a partir do JSON retornado pela API (ex.: Netflix, Amazon Prime Video, Disney+, HBO Max e quaisquer novos serviços adicionados no backend).

🚨 **_Este repositório é relativo ao Frontend Web (`CineScope_UI`). A API Backend está em `CineScope/API` e publicada no Railway._** 🚨

## 🚀 Stack 🚀
- **HTML5 & CSS3** (Interface em Glassmorphism, Dark Theme e Design Responsivo)
- **TypeScript** (Tipagem estrita dos contratos da API, ES Modules e Fetch API)
- **Vite 5** (Servidor de desenvolvimento com proxy dinâmico Local/Prod e bundler otimizado)
- **Vercel** (Configurado com proxy reverso em `vercel.json` para evitar CORS)

## 📖 Como Executar 📖

### Pré-requisitos
- Node.js (versão 18 ou superior recomendada)
- npm

### Instalação
```bash
npm install
```

### Executando Localmente
Por padrão, o frontend já se conecta diretamente à **API em Produção no Railway** (`https://cinescope.up.railway.app`):

- **Padrão / Backend em Produção (Railway):**
  ```bash
  npm run dev
  # ou explicitamente:
  npm run dev:prod
  ```
- **Backend Local para Debug (`localhost:8080`):**
  ```bash
  npm run dev:local
  ```

A aplicação estará disponível em `http://localhost:8081`.

### Verificação de Tipos e Build para Produção
```bash
npm run typecheck
npm run build
```

Os arquivos estáticos otimizados serão gerados no diretório `dist/`.

### Deploy na Vercel
O projeto já está preparado para deploy na Vercel via `vercel.json` (build Vite + proxy reverso de `/v1/*` e `/health` para `https://cinescope.up.railway.app`):
1. Acesse [vercel.com](https://vercel.com) e clique em **Add New... → Project**.
2. Selecione o repositório `CineScope_UI` (a Vercel detecta automaticamente `npm run build` e `dist/`).
3. Clique em **Deploy** — nenhuma variável de ambiente adicional é obrigatória.

## 🔗 Integração com a API Backend 🔗
- **Host em Produção (Railway):** `https://cinescope.up.railway.app`
- **Swagger-UI Interativo:** [https://cinescope.up.railway.app/swagger-ui/index.html](https://cinescope.up.railway.app/swagger-ui/index.html)
- **Contrato OpenAPI 3.0 (JSON):** [https://cinescope.up.railway.app/swagger.json](https://cinescope.up.railway.app/swagger.json)
- **Endpoints consumidos:**
  - `GET /v1/categorias`
  - `GET /v1/streamings?categorias=TERROR,SUSPENSE&regiao=BR&tipo=TODOS&operador=OU`
  - `GET /health`
