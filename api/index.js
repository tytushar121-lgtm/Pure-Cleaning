// Vercel serverless entry point. vercel.json rewrites /api/* here.
const { handler } = require('../lib/app');

module.exports = handler;
