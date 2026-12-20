import { store, json, authed } from './_lib.mjs';

const EDIT_INTERVAL_MS = 5 * 60 * 1000;   // зберігати можна раз на 5 хвилин
const MAX_BYTES = 1_500_000;

export default async (req) => {
  const st = store('site');
  if (req.method === 'GET') {
    const c = await st.get('content', { type: 'json' });
    return c ? json(c) : json({ error: 'empty' }, 404);
  }
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!authed(req)) return json({ error: 'unauthorized' }, 401);

  const meta = await st.get('meta', { type: 'json' });
  if (meta && Date.now() - meta.last < EDIT_INTERVAL_MS)
    return json({ error: 'rate_limited', retry: Math.ceil((EDIT_INTERVAL_MS - (Date.now() - meta.last)) / 1000) }, 429);

  const text = await req.text();
  if (text.length > MAX_BYTES) return json({ error: 'too_large' }, 413);
  let d;
  try { d = JSON.parse(text); } catch { return json({ error: 'bad_json' }, 400); }
  const arr = ['projects', 'services', 'prices', 'stats'];
  if (!d || typeof d !== 'object' || arr.some((k) => !Array.isArray(d[k]))) return json({ error: 'bad_shape' }, 400);

  await st.setJSON('content', d);
  await st.setJSON('meta', { last: Date.now() });
  return json({ ok: true });
};
export const config = { path: '/api/content' };
