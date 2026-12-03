# Smart Soil – Installation & Deployment Guide

## 1. Prerequisites
- Node.js v20+ and npm
- PostgreSQL 15+ (or use the included `server/database/startDevDb.js` for local development)

## 2. Local Installation
1. Install dependencies:
   ```bash
   npm install --prefix server
   npm install --prefix client
   ```
2. Configure environment variables:
   - Copy `server/.env.example` to `server/.env` and set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `CLIENT_URL`, and optional `SMTP_*` / `TWILIO_*` credentials.
   - Copy `client/.env.example` to `client/.env` if customizing `VITE_API_BASE_URL`.
3. Initialize PostgreSQL database:
   ```bash
   npm run db:init --prefix server
   ```
   *(Or run `node server/database/startDevDb.js` to start a local persistent PostgreSQL instance on port `5432` with schema and seed data applied.)*
4. Start development servers:
   ```bash
   npm run dev --prefix server   # http://localhost:5001
   npm run dev --prefix client   # http://localhost:5173
   ```

## 3. Running All Automated Tests
```bash
npm test --prefix server
node client/tests/i18n.test.mjs
npm run lint --prefix client && npm run build --prefix client
```

## 4. Production Deployment Checklist
1. **Database**: Provision a managed PostgreSQL database (e.g., Neon, Supabase, AWS RDS) and apply `server/database/schema.sql`.
2. **Backend (`server/`)**:
   - Set `NODE_ENV=production`, a strong `JWT_SECRET`, `CLIENT_URL` (your deployed frontend origin), `DB_*` credentials, and optional `SMTP_*` / `TWILIO_*` credentials.
   - Start with `npm start --prefix server`.
3. **Frontend (`client/`)**:
   - Set `VITE_API_BASE_URL=https://your-backend-domain/api/v1`.
   - Build static assets with `npm run build --prefix client` and deploy `client/dist/` to Vercel, Netlify, or an Nginx static host.
4. **Post-Deploy Verification**:
   - Verify `GET /api/v1/health`, login/registration, PDF download, and HTTPS/CORS headers on the live URLs.
