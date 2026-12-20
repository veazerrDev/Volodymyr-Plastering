import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';

// In-memory store used only for local tests (MEM_STORE=1)
const mem = new Map();
const memStore = (n) => ({
  async get(k, o) { const v = mem.get(n + k); if (v === undefined) return null; return o && o.type === 'json' ? JSON.parse(v) : v; },
  async setJSON(k, v) { mem.set(n + k, JSON.stringify(v)); },
  async set(k, v, o) { mem.set(n + k, v); mem.set(n + k + '#m', o && o.metadata); },
  async delete(k) { mem.delete(n + k); },
  async getWithMetadata(k) { const d = mem.get(n + k); return d === undefined ? null : { data: d, metadata: mem.get(n + k + '#m') }; },
});
export const store = (n) => (process.env.MEM_STORE ? memStore(n) : getStore(n));

export const json = (o, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const sig = (p) => crypto.createHmac('sha256', process.env.SESSION_SECRET || '').update(p).digest('base64url');
export const sign = () => {
  const p = Buffer.from(JSON.stringify({ exp: Date.now() + 12 * 3600 * 1000 })).toString('base64url');
  return p + '.' + sig(p);
};
export function authed(req) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 16) return false;
  const [p, s] = (req.headers.get('authorization') || '').replace(/^Bearer /, '').split('.');
  if (!p || !s) return false;
  const e = sig(p);
  if (e.length !== s.length || !crypto.timingSafeEqual(Buffer.from(e), Buffer.from(s))) return false;
  try { return JSON.parse(Buffer.from(p, 'base64url').toString()).exp > Date.now(); } catch { return false; }
}
const h = (s) => crypto.createHash('sha256').update(String(s)).digest();
export const same = (a, b) => crypto.timingSafeEqual(h(a), h(b));
