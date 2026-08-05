"""
Train an NMF collaborative-filtering model on the Kaggle e-commerce dataset.

This dataset is small (~1000 user-product interactions). Matrix factorization
works here as a demonstration, but offline scores will be weak for most live
visitors who are not among the few hundred User_IDs seen during training.
"""

from __future__ import annotations

import json
from pathlib import Path

import kagglehub
import numpy as np
import pandas as pd
from kagglehub import KaggleDatasetAdapter
from sklearn.decomposition import NMF

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
DATA_PRODUCTS_PATH = Path(__file__).resolve().parent / "data_products.csv"
N_COMPONENTS = 18  # modest for ~1000 rows to limit overfitting


def load_dataset() -> pd.DataFrame:
    df = kagglehub.load_dataset(
        KaggleDatasetAdapter.PANDAS,
        "zara2099/e-commerce-personalized-recommendation-dataset",
        "Ecommerce_Personalized_Recommendation_Dataset.csv",
    )
    return df


def interaction_weight(row: pd.Series) -> float:
    recommended = float(row.get("Recommended", 0) or 0)
    purchase_prob = float(row.get("Purchase_Probability", 0) or 0)
    return recommended * 5.0 + purchase_prob * 5.0


def derive_product_catalog(df: pd.DataFrame) -> pd.DataFrame:
    grouped = df.groupby("Product_ID", as_index=False).agg(
        Category=("Category", "first"),
        Brand=("Brand", "first"),
        price=("Product_Price", "first"),
        rating=("User_Rating", "mean"),
    )
    grouped["name"] = grouped["Brand"].astype(str) + " " + grouped["Category"].astype(str)
    grouped = grouped.rename(columns={"Product_ID": "product_id", "Category": "category", "Brand": "brand"})
    grouped["price"] = grouped["price"].astype(float).round(2)
    grouped["rating"] = grouped["rating"].astype(float).round(2)
    return grouped[["product_id", "name", "category", "brand", "price", "rating"]]


def build_interaction_matrix(df: pd.DataFrame):
    df = df.copy()
    df["weight"] = df.apply(interaction_weight, axis=1)

    user_ids = sorted(df["User_ID"].unique())
    product_ids = sorted(df["Product_ID"].unique())

    user_index = {str(uid): idx for idx, uid in enumerate(user_ids)}
    product_index = {str(pid): idx for idx, pid in enumerate(product_ids)}

    matrix = np.zeros((len(user_ids), len(product_ids)), dtype=np.float64)

    for _, row in df.iterrows():
        u = user_index[str(row["User_ID"])]
        p = product_index[str(row["Product_ID"])]
        matrix[u, p] += row["weight"]

    n_cells = matrix.size
    n_nonzero = np.count_nonzero(matrix)
    density = n_nonzero / n_cells if n_cells else 0.0

    print(f"Interaction matrix shape: {matrix.shape}")
    print(f"Non-zero cells: {n_nonzero} / {n_cells} (density={density:.4f})")
    # ~1000 interactions across a user x product grid — expect high sparsity.

    return matrix, user_index, product_index


def build_category_popularity(df: pd.DataFrame) -> dict[str, float]:
    df = df.copy()
    df["weight"] = df.apply(interaction_weight, axis=1)
    popularity = df.groupby("Category")["weight"].sum()
    total = popularity.sum()
    if total <= 0:
        return {cat: 1.0 / len(popularity) for cat in popularity.index}
    return {str(cat): float(score / total) for cat, score in popularity.items()}


def train_and_save():
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

    print("Loading Kaggle dataset...")
    df = load_dataset()
    print(f"Loaded {len(df)} interaction rows")

    catalog = derive_product_catalog(df)
    catalog.to_csv(DATA_PRODUCTS_PATH, index=False)
    print(f"Saved product catalog ({len(catalog)} products) -> {DATA_PRODUCTS_PATH}")

    matrix, user_index, product_index = build_interaction_matrix(df)

    print(f"Training NMF (n_components={N_COMPONENTS})...")
    model = NMF(n_components=N_COMPONENTS, init="nndsvda", random_state=42, max_iter=400)
    user_factors = model.fit_transform(matrix)
    item_factors = model.components_.T

    np.save(ARTIFACTS_DIR / "user_factors.npy", user_factors)
    np.save(ARTIFACTS_DIR / "item_factors.npy", item_factors)

    with open(ARTIFACTS_DIR / "user_index.json", "w", encoding="utf-8") as f:
        json.dump({str(k): v for k, v in user_index.items()}, f)

    with open(ARTIFACTS_DIR / "product_index.json", "w", encoding="utf-8") as f:
        json.dump({str(k): v for k, v in product_index.items()}, f)

    category_popularity = build_category_popularity(df)
    with open(ARTIFACTS_DIR / "category_popularity.json", "w", encoding="utf-8") as f:
        json.dump(category_popularity, f, indent=2)

    print("Saved artifacts:")
    print(f"  user_factors.npy   {user_factors.shape}")
    print(f"  item_factors.npy   {item_factors.shape}")
    print(f"  user_index.json    {len(user_index)} users")
    print(f"  product_index.json {len(product_index)} products")
    print(f"  category_popularity.json {len(category_popularity)} categories")


if __name__ == "__main__":
    train_and_save()
