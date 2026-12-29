// The app against a private in-memory Postgres running the real SQL. Never touches the live database.
// node test-server.mjs  ->  http://127.0.0.1:8795/  (?user=ann|kay picks who is signed in)
import { PGlite } from '@electric-sql/pglite'; import http from 'http'; import { readFileSync } from 'fs'; import { fileURLToPath } from 'url'; import path from 'path';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), sql = path.join(root, '../crm-automation');
export const db = new PGlite();
await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$; grant usage on schema auth, public to anon, authenticated;
create table app_state (id text primary key, data jsonb, updated_at timestamptz default now()); alter table app_state enable row level security;
create table team_members (email text primary key); insert into team_members values ('ann@test'),('kay@test');
create function is_team_member() returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from team_members where email = lower(coalesce(auth.jwt()->>'email',''))) $$;
grant execute on function is_team_member() to authenticated; create policy r on app_state for select to authenticated using (is_team_member()); create policy u on app_state for update to authenticated using (is_team_member()); grant select, update on app_state to authenticated;`);
const stub = readFileSync(path.join(root, '../listings-design-options/directory/stub.js'), 'utf8'), seed = new Function(stub.slice(0, stub.indexOf('window.supabase=')) + 'return {data:{listings:L,buildings:B,updated_at:"x"},S}')();
await db.query(`insert into app_state (id, data) values ('main', $1)`, [JSON.stringify(seed.data)]);
await db.exec(readFileSync(sql + '/supabase-photos.sql', 'utf8').replace(/insert into public\.photo_owners[^;]*;/, "insert into public.photo_owners values ('ann@test');"));
await db.exec(readFileSync(sql + '/supabase-listing-saves.sql', 'utf8')); await db.exec(readFileSync(sql + '/supabase-listing-saves-lock.sql', 'utf8'));
for (const s of seed.S) await db.query('insert into photo_shoots (id,name,state,message,button,code,updated_at) values ($1,$2,$3,$4,$5,$6,$7)', [s.id, s.name, s.state, s.message, s.button, s.code, s.updated_at]);
export async function as(email, q, args = []) { return db.transaction(async tx => { await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ email })]); await tx.exec('set local role authenticated'); return (await tx.query(q, args)).rows; }); }
export const rpc = async (email, name, a) => (await as(email, `select public.${name}(${Object.keys(a).map((k, i) => `${k} => $${i + 1}`).join(',')}) v`, Object.values(a).map(v => v && typeof v === 'object' ? JSON.stringify(v) : v)))[0].v;
const T = { html: 'text/html; charset=utf-8', js: 'text/javascript', png: 'image/png', webmanifest: 'application/manifest+json' };
const session = e => ({ access_token: 'h.' + Buffer.from(JSON.stringify({ email: e, exp: 4e9 })).toString('base64url') + '.s', refresh_token: 'r', token_type: 'bearer', expires_in: 1e8, expires_at: 4e9, user: { id: e, email: e } });
let down = false, bump = ''; export const log = [];
if (process.argv[1] === fileURLToPath(import.meta.url)) http.createServer(async (q, s) => {
  const u = new URL(q.url, 'http://x'), send = (c, b, t = 'application/json') => { s.writeHead(c, { 'Content-Type': t }); s.end(t === 'application/json' ? JSON.stringify(b) : b); };
  let body = ''; for await (const c of q) body += c; const j = body ? JSON.parse(body) : {};
  if (u.pathname === '/down') { down = u.search === '?1'; return send(200, down); }
  if (u.pathname === '/bump') { bump += '<!-- new -->'; return send(200, 1); }
  if (u.pathname === '/log') { const l = log.splice(0); return send(200, l); }
  if (u.pathname === '/other') { return send(200, await rpc('kay@test', 'save_listing_changes', { p_since: 0, p_ops: j }).then(x => x.conflicts)); }
  if (u.pathname === '/tool') { await db.query(`update app_state set data = jsonb_set(data, $1::text[], $2::jsonb) where id='main'`, [j.p, JSON.stringify(j.v)]); return send(200, 1); }
  if (u.pathname === '/state') return send(200, (await db.query('select data, rev from app_state')).rows[0]);
  if (u.pathname.startsWith('/auth/') || u.pathname.startsWith('/rest/')) {
    if (down) return q.socket.destroy();
    if (u.pathname.endsWith('/otp')) return send(200, {}); if (u.pathname.endsWith('/verify')) return j.token === '123456' ? send(200, session(j.email)) : send(403, { code: 'otp_expired', msg: 'Token has expired or is invalid' });
    if (u.pathname.startsWith('/auth/')) return send(200, {});
    try { const e = JSON.parse(Buffer.from(q.headers.authorization.split('.')[1], 'base64url')).email, r = u.pathname.includes('/rpc/') ? await rpc(e, u.pathname.split('/').pop(), j) : await as(e, 'select * from photo_shoots order by updated_at desc');
      log.push([u.pathname.split('/').pop(), body.length, JSON.stringify(r).length]); return send(200, r); } catch (x) { return send(400, { code: x.code, message: x.message }); }
  }
  try { const f = u.pathname === '/' ? 'index.html' : u.pathname.slice(1).replace(/\.\./g, ''); let b = readFileSync(path.join(root, f));
    if (f === 'index.html') { b = b.toString().replace(/const SUPABASE_URL = '[^']*'/, 'const SUPABASE_URL = location.origin'); const w = u.searchParams.get('user'); if (w) b = b.replace('<script src="vendor.js">', `<script>localStorage.setItem('sb-dlemsbbvsftxdchdsztt-auth-token', ${JSON.stringify(JSON.stringify(session(w + '@test')))})</script><script src="vendor.js">`); }
    if (f === 'index.html') b += bump;
    send(200, b, T[f.split('.').pop()] || 'text/plain'); } catch { send(404, 'no', 'text/plain'); }
}).listen(8795, '127.0.0.1', () => console.log('ready'));
