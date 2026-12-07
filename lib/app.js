// Shared request handler, used by server.js (local) and api/index.js (Vercel).
// Sessions are stateless signed cookies, so they work on serverless platforms
// where each request may run in a different instance.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const SESSION_COOKIE = 'pc_admin';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const attempts = new Map(); // ip -> { count, resetAt } (best effort per instance)

// Only these files are ever served locally. On Vercel, public/ is served as static files.
const PUBLIC_FILES = { '/': 'index.html', '/index.html': 'index.html', '/admin.html': 'admin.html', '/admin': 'admin.html' };

function config() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  // Changing the admin email/password (or SESSION_SECRET) logs out every session.
  const secret = crypto.createHash('sha256')
    .update(`${process.env.SESSION_SECRET || ''}|${email}|${password}`).digest();
  return { email, password, secret };
}

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function sign(value, secret) {
  return crypto.createHmac('sha256', secret).update(value).digest('hex');
}

function makeToken(secret) {
  const exp = String(Date.now() + SESSION_TTL_MS);
  return `${exp}.${sign(exp, secret)}`;
}

function getCookie(req, name) {
  const m = (req.headers.cookie || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  return m ? decodeURIComponent(m[1]) : null;
}

function isLoggedIn(req) {
  const { email, password, secret } = config();
  if (!email || !password) return false;
  const token = getCookie(req, SESSION_COOKIE);
  if (!token) return false;
  const [exp, sig] = token.split('.');
  if (!exp || !sig || !safeEqual(sig, sign(exp, secret))) return false;
  return Number(exp) > Date.now();
}

function cookieAttrs(req) {
  const https = req.headers['x-forwarded-proto'] === 'https';
  return `HttpOnly; SameSite=Strict; Path=/${https ? '; Secure' : ''}`;
}

function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()
    || req.socket?.remoteAddress || 'unknown';
}

function sendJSON(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
}

async function readJSON(req) {
  // Vercel pre-parses the body into req.body; a plain Node server does not.
  if (req.body !== undefined) {
    if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
    if (Buffer.isBuffer(req.body)) return JSON.parse(req.body.toString() || '{}');
    return req.body || {};
  }
  const data = await new Promise((resolve, reject) => {
    let d = '';
    req.on('data', c => { d += c; if (d.length > 10_000) { reject(new Error('too large')); req.destroy(); } });
    req.on('end', () => resolve(d));
    req.on('error', reject);
  });
  return JSON.parse(data || '{}');
}

function tooManyAttempts(ip) {
  const now = Date.now();
  const a = attempts.get(ip);
  if (!a || a.resetAt < now) { attempts.set(ip, { count: 0, resetAt: now + 15 * 60 * 1000 }); return false; }
  return a.count >= 10;
}

async function handleLogin(req, res) {
  const { email: adminEmail, password: adminPassword, secret } = config();
  if (!adminEmail || !adminPassword) {
    return sendJSON(res, 500, { ok: false, error: 'Server is missing ADMIN_EMAIL or ADMIN_PASSWORD.' });
  }
  const ip = clientIp(req);
  if (tooManyAttempts(ip)) return sendJSON(res, 429, { ok: false, error: 'Too many attempts. Please try again in 15 minutes.' });
  let body;
  try { body = await readJSON(req); } catch { return sendJSON(res, 400, { ok: false, error: 'Invalid request.' }); }
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const ok = safeEqual(email, adminEmail) & safeEqual(password, adminPassword);
  if (!ok) {
    attempts.get(ip).count++;
    return sendJSON(res, 401, { ok: false, error: 'Incorrect email or password.' });
  }
  attempts.delete(ip);
  sendJSON(res, 200, { ok: true }, {
    'Set-Cookie': `${SESSION_COOKIE}=${makeToken(secret)}; ${cookieAttrs(req)}; Max-Age=${SESSION_TTL_MS / 1000}`
  });
}

function handleLogout(req, res) {
  sendJSON(res, 200, { ok: true }, { 'Set-Cookie': `${SESSION_COOKIE}=; ${cookieAttrs(req)}; Max-Age=0` });
}

function serveFile(req, res, p) {
  const file = PUBLIC_FILES[p];
  if (!file || (req.method !== 'GET' && req.method !== 'HEAD')) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    return res.end('Not found');
  }
  fs.readFile(path.join(PUBLIC_DIR, file), (err, data) => {
    if (err) { res.writeHead(500); return res.end('Server error'); }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

async function handler(req, res) {
  const p = new URL(req.url, 'http://localhost').pathname;
  if (p === '/api/login' && req.method === 'POST') return handleLogin(req, res);
  if (p === '/api/logout' && req.method === 'POST') return handleLogout(req, res);
  if (p === '/api/session' && req.method === 'GET') return sendJSON(res, 200, { loggedIn: isLoggedIn(req) });
  if (p.startsWith('/api/')) return sendJSON(res, 404, { ok: false, error: 'Not found' });
  return serveFile(req, res, p);
}

module.exports = { handler };
