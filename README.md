# Dynamic E-Commerce Personalization Engine

A Next.js storefront with a Node.js API layer and a Python/Flask ML inference service. The UI tracks browsing signals and re-ranks a recommendation rail in real time.

## Architecture

```
Next.js (port 3000)
    ↕ REST
Node/Express backend (port 3001)
    ↕ POST /rank, GET /health
Flask ML service (port 8000)
    ↳ NMF artifacts trained on Kaggle dataset
```

## Quick start

**Terminal 1 — train once, then serve ML:**
```bash
cd ml-service
pip install -r requirements.txt
python train_model.py          # downloads Kaggle data, saves artifacts
python inference_service.py      # http://localhost:8000
```

**Terminal 2 — backend:**
```bash
cd backend
npm install
npm start                        # http://localhost:3001
```

**Terminal 3 — frontend:**
```bash
npm install
cp .env.example .env.local   # optional — defaults to http://localhost:3001
npm run dev                      # http://localhost:3000
```

The frontend loads all products in one request (`limit=200`), filters client-side, posts telemetry to the backend, and fetches live recommendations with visible match scores on the rail.

## Small-data caveat (important)

The Kaggle training set has **~1000 interactions** across **285 users** and **199 products**. NMF is trained honestly on this data, but **almost every live demo visitor is a cold-start user** — their session `user_id` will not match a Kaggle `User_ID`. In practice, **online session telemetry dominates ranking** during the demo. That is expected with a small real dataset, not a bug.

## Project structure

```
app/              Next.js routes
components/       Storefront UI
backend/          Express API (products, telemetry, recommendations proxy)
ml-service/       Flask inference + train_model.py
```

## Frontend integration

- **`lib/api.ts`** — fetch boundary; maps `product_id` → `id` via `normalizeProduct()`
- **`lib/getImageColor.ts`** — deterministic HSL from id string (grid + rail)
- Category filter chips derived from loaded catalog, not hardcoded
- Recommendation cards show `match: 0.60` score badge on the rail

## Frontend ↔ API shape notes

All IDs are strings internally. Components only ever see `id` — the `product_id` alias is resolved at the fetch boundary in `lib/api.ts`.

| Field | Notes |
|-------|-------|
| Product ID | Kaggle strings like `"P0001"` everywhere as `id` |
| Categories | Derived from `/api/products` response at runtime |
| imageColor | Client-side via `getImageColor(id)` — not stored on Product |
| Recommendations | Include optional `score` shown on rail cards |
