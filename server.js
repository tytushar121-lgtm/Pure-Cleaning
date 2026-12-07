// Pure Cleaning: static file server + admin login (no dependencies).
// Admin credentials are read from .env (ADMIN_EMAIL, ADMIN_PASSWORD).
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
try { process.loadEnvFile(path.join(ROOT, '.env')); } catch { /* .env optional if vars are set elsewhere */ }

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const PORT = Number(process.env.PORT) || 3000;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Missing ADMIN_EMAIL or ADMIN_PASSWORD in .env');
  process.exit(1);
}

const SESSION_COOKIE = 'pc_admin';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const sessions = new Map(); // token -> expiry time
const attempts = new Map(); // ip -> { count, resetAt }

// Only these files are ever served. .env, server.js etc. are never exposed.
const PUBLIC_FILES = { '/': 'index.html', '/index.html': 'index.html', '/admin.html': 'admin.html', '/admin': 'admin.html' };
const TYPES = { '.html': 'text/html; charset=utf-8' };

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function getCookie(req, name) {
  const m = (req.headers.cookie || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  return m ? decodeURIComponent(m[1]) : null;
}

function isLoggedIn(req) {
  const token = getCookie(req, SESSION_COOKIE);
  const exp = token && sessions.get(token);
  if (!exp) return false;
  if (exp < Date.now()) { sessions.delete(token); return false; }
  return true;
}

function sendJSON(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 10_000) { reject(new Error('too large')); req.destroy(); } });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

function tooManyAttempts(ip) {
  const now = Date.now();
  const a = attempts.get(ip);
  if (!a || a.resetAt < now) { attempts.set(ip, { count: 0, resetAt: now + 15 * 60 * 1000 }); return false; }
  return a.count >= 10;
}

async function handleLogin(req, res) {
  const ip = req.socket.remoteAddress || 'unknown';
  if (tooManyAttempts(ip)) return sendJSON(res, 429, { ok: false, error: 'Too many attempts. Please try again in 15 minutes.' });
  let body;
  try { body = JSON.parse(await readBody(req) || '{}'); } catch { return sendJSON(res, 400, { ok: false, error: 'Invalid request.' }); }
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const ok = safeEqual(email, ADMIN_EMAIL) & safeEqual(password, ADMIN_PASSWORD);
  if (!ok) {
    attempts.get(ip).count++;
    return sendJSON(res, 401, { ok: false, error: 'Incorrect email or password.' });
  }
  attempts.delete(ip);
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, Date.now() + SESSION_TTL_MS);
  sendJSON(res, 200, { ok: true }, {
    'Set-Cookie': `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_MS / 1000}`
  });
}

function handleLogout(req, res) {
  const token = getCookie(req, SESSION_COOKIE);
  if (token) sessions.delete(token);
  sendJSON(res, 200, { ok: true }, { 'Set-Cookie': `${SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0` });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;

  if (p === '/api/login' && req.method === 'POST') return handleLogin(req, res);
  if (p === '/api/logout' && req.method === 'POST') return handleLogout(req, res);
  if (p === '/api/session' && req.method === 'GET') return sendJSON(res, 200, { loggedIn: isLoggedIn(req) });

  const file = PUBLIC_FILES[p];
  if (!file || (req.method !== 'GET' && req.method !== 'HEAD')) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    return res.end('Not found');
  }
  fs.readFile(path.join(ROOT, file), (err, data) => {
    if (err) { res.writeHead(500); return res.end('Server error'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
});

server.on('error', err => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Another copy of this server may already be running at http://localhost:${PORT}/admin.html`);
    console.error('Stop it first, or change PORT in .env.');
    process.exit(1);
  }
  throw err;
});

server.listen(PORT, () => {
  console.log(`Pure Cleaning running at http://localhost:${PORT}`);
  console.log(`Admin dashboard:      http://localhost:${PORT}/admin.html`);
});
