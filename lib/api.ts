import { Product } from '@/data/products';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

/** Map API shapes to internal Product — product_id and id are aliased here only. */
export function normalizeProduct(raw: Record<string, unknown>): Product {
  const id = String(raw.id ?? raw.product_id ?? '');

  const product: Product = {
    id,
    name: String(raw.name ?? ''),
    brand: String(raw.brand ?? ''),
    category: String(raw.category ?? ''),
    price: Number(raw.price ?? 0),
    rating: Number(raw.rating ?? 0),
  };

  if (raw.score != null) {
    product.score = Number(raw.score);
  }

  return product;
}

export async function fetchAllProducts(): Promise<Product[]> {
  const res = await fetch(`${API_BASE}/api/products?limit=200`);
  if (!res.ok) throw new Error(`Failed to load products (${res.status})`);

  const data = await res.json();
  return (data.products as Record<string, unknown>[]).map(normalizeProduct);
}

export function deriveCategories(products: Product[]): string[] {
  return [...new Set(products.map((p) => p.category))].sort();
}

export async function postTelemetry(event: {
  session_id: string;
  user_id: string;
  product_id?: string;
  category?: string;
  event_type: string;
  dwell_time_ms?: number;
}): Promise<void> {
  await fetch(`${API_BASE}/api/telemetry`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...event,
      product_id: event.product_id != null ? String(event.product_id) : undefined,
    }),
  });
}

export async function fetchRecommendations(
  sessionId: string,
  userId: string,
  topN = 12
): Promise<{ products: Product[]; error: boolean }> {
  const params = new URLSearchParams({
    user_id: String(userId),
    top_n: String(topN),
  });

  const res = await fetch(`${API_BASE}/api/recommendations/${sessionId}?${params}`);
  if (!res.ok) return { products: [], error: true };

  const data = await res.json();
  if (data.error) return { products: [], error: true };

  const products = (data.recommendations as Record<string, unknown>[]).map(normalizeProduct);
  return { products, error: false };
}
