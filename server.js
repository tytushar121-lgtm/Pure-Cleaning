// Pure Cleaning: local server (npm start). On Vercel, api/index.js is used instead.
// Admin credentials are read from .env (ADMIN_EMAIL, ADMIN_PASSWORD).
const http = require('http');
const path = require('path');

try { process.loadEnvFile(path.join(__dirname, '.env')); } catch { /* .env optional if vars are set elsewhere */ }

const { handler } = require('./lib/app');

const PORT = Number(process.env.PORT) || 3000;
if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
  console.error('Missing ADMIN_EMAIL or ADMIN_PASSWORD in .env');
  process.exit(1);
}

const server = http.createServer(handler);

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
