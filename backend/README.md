# Backend API

Express proxy between the Next.js storefront and the Flask ML service.

## Prerequisites

The ML service must be running first:

```bash
cd ../ml-service
python inference_service.py   # http://localhost:8000
```

## Run

```bash
npm install
npm start                     # http://localhost:3001
```

The server **exits on startup** if it cannot reach `GET http://localhost:8000/health`.

## Endpoints

### `GET /api/products`

Query params: `category`, `search`, `page` (default 1), `limit` (default 24)

```json
{
  "products": [
    {
      "id": "P0001",
      "name": "BrandD Clothing",
      "category": "Clothing",
      "brand": "BrandD",
      "price": 328.12,
      "rating": 2.17,
      "imageColor": "hsl(153, 12%, 88%)"
    }
  ],
  "total": 199,
  "page": 1,
  "totalPages": 9
}
```

### `POST /api/telemetry`

```json
{
  "session_id": "abc123",
  "user_id": "U9999",
  "product_id": "P0001",
  "category": "Electronics",
  "event_type": "view_item",
  "dwell_time_ms": 3200
}
```

Response: `{ "ok": true }`

### `GET /api/recommendations/:sessionId?user_id=U9999&top_n=12`

Proxies to Flask `/rank`. Returns ML response directly on success:

```json
{
  "recommendations": [
    {
      "product_id": "P0197",
      "name": "BrandB Books",
      "category": "Books",
      "brand": "BrandB",
      "price": 191.31,
      "rating": 2.67,
      "score": 0.6
    }
  ],
  "online_signal": {
    "category_affinities": { "Electronics": 1.0 },
    "event_count": 1,
    "cold_start_user": true
  }
}
```

On ML failure (always HTTP 200):

```json
{
  "recommendations": [],
  "online_signal": {},
  "error": true
}
```
