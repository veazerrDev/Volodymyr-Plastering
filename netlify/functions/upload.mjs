import crypto from 'node:crypto';
import { store, json, authed } from './_lib.mjs';

const TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
const MAX = 5 * 1024 * 1024;

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!authed(req)) return json({ error: 'unauthorized' }, 401);
  const type = (req.headers.get('content-type') || '').split(';')[0].trim();
  if (!TYPES.includes(type)) return json({ error: 'bad_type' }, 415);
  const buf = await req.arrayBuffer();
  if (!buf.byteLength || buf.byteLength > MAX) return json({ error: 'bad_size' }, 413);
  const id = crypto.randomUUID();
  await store('media').set(id, buf, { metadata: { type } });
  return json({ url: '/api/media/' + id });
};
export const config = { path: '/api/upload' };
