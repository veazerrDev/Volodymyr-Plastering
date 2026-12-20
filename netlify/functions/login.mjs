import { store, json, sign, same } from './_lib.mjs';

const MAX_FAILS = 5, LOCK_MS = 15 * 60 * 1000;

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const { ADMIN_USER, ADMIN_PASSWORD, SESSION_SECRET } = process.env;
  if (!ADMIN_USER || !ADMIN_PASSWORD || !SESSION_SECRET || SESSION_SECRET.length < 16) return json({ error: 'not_configured' }, 500);

  const ip = (req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for') || 'ip').replace(/[^a-zA-Z0-9.:]/g, '');
  const st = store('auth'), key = 'f-' + ip;
  const rec = (await st.get(key, { type: 'json' })) || { n: 0, until: 0 };
  if (rec.until > Date.now()) return json({ error: 'locked', retry: Math.ceil((rec.until - Date.now()) / 1000) }, 429);

  let b = {};
  try { b = await req.json(); } catch {}
  const okUser = same(b.user ?? '', ADMIN_USER), okPass = same(b.pass ?? '', ADMIN_PASSWORD);
  if (okUser && okPass) { await st.delete(key); return json({ token: sign() }); }

  rec.n += 1;
  if (rec.n >= MAX_FAILS) { rec.n = 0; rec.until = Date.now() + LOCK_MS; }
  await st.setJSON(key, rec);
  return json({ error: 'bad_credentials' }, 401);
};
export const config = { path: '/api/login' };
