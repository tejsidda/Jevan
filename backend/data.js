import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CSV_PATH = path.resolve(__dirname, '../ml-service/data_products.csv');

/** @type {Array<{ id: string, name: string, category: string, brand: string, price: number, rating: number, imageColor: string }>} */
let products = [];

function parseCsvLine(line) {
  const values = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      values.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  values.push(current);
  return values;
}

function colorFromId(id) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  const hue = hash % 360;
  return `hsl(${hue}, 12%, 88%)`;
}

export function loadProducts() {
  if (!fs.existsSync(CSV_PATH)) {
    throw new Error(
      `Product catalog not found at ${CSV_PATH}. Run "python train_model.py" in ml-service/ first.`
    );
  }

  const raw = fs.readFileSync(CSV_PATH, 'utf-8').trim();
  const lines = raw.split(/\r?\n/);
  const headers = parseCsvLine(lines[0]);

  products = lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    const row = Object.fromEntries(headers.map((h, i) => [h, cols[i]]));
    const id = String(row.product_id);

    return {
      id,
      name: row.name,
      category: row.category,
      brand: row.brand,
      price: Number(row.price),
      rating: Number(row.rating),
      imageColor: colorFromId(id),
    };
  });

  return products.length;
}

export function queryProducts({ category, search, page = 1, limit = 24 }) {
  let filtered = products;

  if (category && category !== 'All') {
    filtered = filtered.filter((p) => p.category === category);
  }

  if (search) {
    const q = search.toLowerCase();
    filtered = filtered.filter(
      (p) => p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q)
    );
  }

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(Math.max(page, 1), totalPages);
  const start = (safePage - 1) * limit;

  return {
    products: filtered.slice(start, start + limit),
    total,
    page: safePage,
    totalPages,
  };
}
