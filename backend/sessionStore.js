const MAX_EVENTS_PER_SESSION = 50;

/** @type {Map<string, Array<{ category?: string, event_type: string, dwell_time_ms?: number, product_id?: string, timestamp: number }>>} */
const sessions = new Map();

export function appendEvent(sessionId, event) {
  const history = sessions.get(sessionId) ?? [];
  history.push({
    category: event.category,
    event_type: event.event_type,
    dwell_time_ms: event.dwell_time_ms ?? 0,
    product_id: event.product_id,
    timestamp: Date.now(),
  });

  if (history.length > MAX_EVENTS_PER_SESSION) {
    history.splice(0, history.length - MAX_EVENTS_PER_SESSION);
  }

  sessions.set(sessionId, history);
}

export function getSessionEvents(sessionId) {
  return sessions.get(sessionId) ?? [];
}

export function toMlPayload(events) {
  return events.map(({ category, event_type, dwell_time_ms }) => ({
    category,
    event_type,
    dwell_time_ms: dwell_time_ms ?? 0,
  }));
}
