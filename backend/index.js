import express from 'express';
import cors from 'cors';
import { loadProducts, queryProducts } from './data.js';
import { appendEvent, getSessionEvents, toMlPayload } from './sessionStore.js';

const ML_SERVICE_URL = process.env.ML_SERVICE_URL ?? 'http://localhost:8000';
const PORT = Number(process.env.PORT ?? 3001);

const app = express();
app.use(cors());
app.use(express.json());

async function checkMlHealth() {
  const res = await fetch(`${ML_SERVICE_URL}/health`);
  if (!res.ok) {
    throw new Error(`ML health check failed with status ${res.status}`);
  }
  return res.json();
}

app.get('/api/products', (req, res) => {
  const category = req.query.category || undefined;
  const search = req.query.search || undefined;
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 24);

  const result = queryProducts({ category, search, page, limit });
  res.json(result);
});

app.post('/api/telemetry', (req, res) => {
  const { session_id, product_id, category, event_type, dwell_time_ms } = req.body ?? {};

  if (!session_id || !event_type) {
    return res.status(400).json({ ok: false, error: 'session_id and event_type are required' });
  }

  appendEvent(session_id, { product_id, category, event_type, dwell_time_ms });
  res.json({ ok: true });
});

app.get('/api/recommendations/:sessionId', async (req, res) => {
  const { sessionId } = req.params;
  const userId = req.query.user_id;
  const topN = Number(req.query.top_n ?? 12);

  if (userId === undefined || userId === '') {
    return res.status(400).json({ recommendations: [], online_signal: {}, error: true });
  }

  const sessionEvents = toMlPayload(getSessionEvents(sessionId));

  try {
    const mlRes = await fetch(`${ML_SERVICE_URL}/rank`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: String(userId),
        session_events: sessionEvents,
        top_n: topN,
      }),
    });

    if (!mlRes.ok) {
      throw new Error(`ML /rank returned ${mlRes.status}`);
    }

    const payload = await mlRes.json();
    res.json(payload);
  } catch (err) {
    console.error('Recommendations proxy error:', err.message);
    res.json({ recommendations: [], online_signal: {}, error: true });
  }
});

async function start() {
  const productCount = loadProducts();
  console.log(`Loaded ${productCount} products from ml-service/data_products.csv`);

  let mlHealth;
  try {
    mlHealth = await checkMlHealth();
  } catch (err) {
    console.error('\n❌ ML service is not reachable at', ML_SERVICE_URL);
    console.error('   Start it first: cd ml-service && python inference_service.py\n');
    process.exit(1);
  }

  console.log(
    `✓ ML service healthy — ${mlHealth.n_products} products, ${mlHealth.n_users_with_history} users with history`
  );

  app.listen(PORT, () => {
    console.log(`Backend listening on http://localhost:${PORT}`);
  });
}

start();
