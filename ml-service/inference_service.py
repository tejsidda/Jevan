"""
Flask inference service for hybrid offline/online product ranking.

Offline: NMF latent factors trained on ~1000 Kaggle interactions.
Online: live session telemetry from the storefront (dominates for cold-start visitors).
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd
from flask import Flask, jsonify, request

BASE_DIR = Path(__file__).resolve().parent
ARTIFACTS_DIR = BASE_DIR / "artifacts"
DATA_PRODUCTS_PATH = BASE_DIR / "data_products.csv"

EVENT_WEIGHTS = {
    "view_item": 1.0,
    "add_to_cart": 4.0,
    "purchase": 9.0,
    "category_switch": 2.0,
}

app = Flask(__name__)

user_factors: np.ndarray | None = None
item_factors: np.ndarray | None = None
user_index: dict[str, int] = {}
product_index: dict[str, int] = {}
category_popularity: dict[str, float] = {}
products_df: pd.DataFrame | None = None
index_to_product_id: dict[int, str] = {}


def load_artifacts() -> None:
    global user_factors, item_factors, user_index, product_index
    global category_popularity, products_df, index_to_product_id

    user_factors = np.load(ARTIFACTS_DIR / "user_factors.npy")
    item_factors = np.load(ARTIFACTS_DIR / "item_factors.npy")

    with open(ARTIFACTS_DIR / "user_index.json", encoding="utf-8") as f:
        user_index = json.load(f)

    with open(ARTIFACTS_DIR / "product_index.json", encoding="utf-8") as f:
        product_index = json.load(f)

    with open(ARTIFACTS_DIR / "category_popularity.json", encoding="utf-8") as f:
        category_popularity = json.load(f)

    products_df = pd.read_csv(DATA_PRODUCTS_PATH)
    index_to_product_id = {idx: str(pid) for pid, idx in product_index.items()}


def compute_online_affinities(session_events: list[dict]) -> dict[str, float]:
    affinities: dict[str, float] = {}
    if not session_events:
        return affinities

    n = len(session_events)
    for i, event in enumerate(session_events):
        category = event.get("category")
        if not category:
            continue

        event_type = event.get("event_type", "view_item")
        base_weight = EVENT_WEIGHTS.get(event_type, 1.0)

        dwell_ms = float(event.get("dwell_time_ms") or 0)
        dwell_scale = 1.0 + min(dwell_ms / 5000.0, 2.0)

        recency_scale = 1.0 + (i / max(n - 1, 1)) * 0.5

        score = base_weight * dwell_scale * recency_scale
        affinities[category] = affinities.get(category, 0.0) + score

    total = sum(affinities.values())
    if total > 0:
        affinities = {cat: val / total for cat, val in affinities.items()}

    return affinities


def offline_scores_for_user(user_id: int | str) -> np.ndarray | None:
    key = str(user_id)
    if key not in user_index or user_factors is None or item_factors is None:
        return None
    user_vec = user_factors[user_index[key]]
    return item_factors @ user_vec


def offline_scores_cold_start() -> np.ndarray:
    n_products = len(product_index)
    scores = np.zeros(n_products, dtype=np.float64)

    if products_df is None:
        return scores

    for pid_str, idx in product_index.items():
        row = products_df.loc[products_df["product_id"] == pid_str]
        if row.empty:
            continue
        category = str(row.iloc[0]["category"])
        scores[idx] = category_popularity.get(category, 0.0)

    max_score = scores.max()
    if max_score > 0:
        scores /= max_score
    return scores


def online_scores(affinities: dict[str, float]) -> np.ndarray:
    n_products = len(product_index)
    scores = np.zeros(n_products, dtype=np.float64)

    if products_df is None or not affinities:
        return scores

    for pid_str, idx in product_index.items():
        row = products_df.loc[products_df["product_id"] == pid_str]
        if row.empty:
            continue
        category = str(row.iloc[0]["category"])
        scores[idx] = affinities.get(category, 0.0)

    max_score = scores.max()
    if max_score > 0:
        scores /= max_score
    return scores


def normalize_scores(scores: np.ndarray) -> np.ndarray:
    if scores.size == 0:
        return scores
    min_s, max_s = scores.min(), scores.max()
    if max_s - min_s < 1e-9:
        return np.zeros_like(scores)
    return (scores - min_s) / (max_s - min_s)


@app.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    return response


@app.route("/health", methods=["GET"])
def health():
    return jsonify(
        {
            "status": "ok",
            "n_products": len(product_index),
            "n_users_with_history": len(user_index),
        }
    )


@app.route("/rank", methods=["POST", "OPTIONS"])
def rank():
    if request.method == "OPTIONS":
        return ("", 204)

    body = request.get_json(silent=True) or {}
    user_id = body.get("user_id")
    session_events = body.get("session_events") or []
    top_n = int(body.get("top_n") or 12)

    online_affinities = compute_online_affinities(session_events)

    offline = offline_scores_for_user(user_id)
    if offline is None:
        offline = offline_scores_cold_start()

    online = online_scores(online_affinities)

    offline_norm = normalize_scores(offline)
    online_norm = normalize_scores(online)

    final = 0.6 * offline_norm + 0.4 * online_norm

    ranked_indices = np.argsort(final)[::-1][:top_n]

    recommendations = []
    for idx in ranked_indices:
        product_id = index_to_product_id.get(int(idx))
        if product_id is None or products_df is None:
            continue
        row = products_df.loc[products_df["product_id"] == product_id]
        if row.empty:
            continue
        product = row.iloc[0]
        recommendations.append(
            {
                "product_id": product_id,
                "name": str(product["name"]),
                "category": str(product["category"]),
                "brand": str(product["brand"]),
                "price": float(product["price"]),
                "rating": float(product["rating"]),
                "score": float(final[idx]),
            }
        )

    return jsonify(
        {
            "recommendations": recommendations,
            "online_signal": {
                "category_affinities": online_affinities,
                "event_count": len(session_events),
                "cold_start_user": str(user_id) not in user_index,
            },
        }
    )


if __name__ == "__main__":
    load_artifacts()
    print(
        f"Inference service ready — {len(product_index)} products, "
        f"{len(user_index)} users with offline history"
    )
    app.run(host="0.0.0.0", port=8000, debug=False)
