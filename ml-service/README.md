# ML Service

Offline/online hybrid recommendation service for the Jevan storefront.

## Dataset

Uses the real Kaggle dataset [`zara2099/e-commerce-personalized-recommendation-dataset`](https://www.kaggle.com/datasets/zara2099/e-commerce-personalized-recommendation-dataset) (~1000 user-product interaction rows).

Interaction strength is derived from existing labels — not invented view/cart weights:

```
weight = Recommended * 5 + Purchase_Probability * 5
```

## Small-data caveat (important)

This is a **real but tiny** training set. There are only ~1000 interactions and a few hundred unique `User_ID`s. NMF is trained honestly on that data, but **almost every live demo visitor will be a cold-start user** whose `user_id` does not appear in training. In practice, the **online session signal dominates ranking** during the live demo. That is expected behavior with this dataset size — not a bug.

## Setup

```bash
cd ml-service
pip install -r requirements.txt
python train_model.py
python inference_service.py
```

The inference service listens on **http://localhost:8000**.

## Artifacts

After training:

| File | Purpose |
|------|---------|
| `artifacts/user_factors.npy` | NMF user latent vectors |
| `artifacts/item_factors.npy` | NMF item latent vectors |
| `artifacts/user_index.json` | Kaggle `User_ID` → matrix row |
| `artifacts/product_index.json` | Kaggle `Product_ID` → matrix column |
| `artifacts/category_popularity.json` | Cold-start fallback by category |
| `data_products.csv` | Derived product catalog for the Node backend |

## Endpoints

### `GET /health`

```json
{
  "status": "ok",
  "n_products": 300,
  "n_users_with_history": 400
}
```

*(Counts vary with the downloaded dataset.)*

### `POST /rank`

Request:

```json
{
  "user_id": 42,
  "session_events": [
    { "category": "Electronics", "event_type": "view_item", "dwell_time_ms": 3200 },
    { "category": "Electronics", "event_type": "add_to_cart", "dwell_time_ms": 0 }
  ],
  "top_n": 12
}
```

Response:

```json
{
  "recommendations": [
    {
      "product_id": 101,
      "name": "BrandX Electronics",
      "category": "Electronics",
      "brand": "BrandX",
      "price": 49.99,
      "rating": 4.2,
      "score": 0.87
    }
  ],
  "online_signal": {
    "category_affinities": { "Electronics": 1.0 },
    "event_count": 2,
    "cold_start_user": true
  }
}
```

Scoring: `final = 0.6 * offline + 0.4 * online`.
