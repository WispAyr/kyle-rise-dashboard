const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const path = require('path');
const routes = require('./backend/routes.cjs');
const { startCron } = require('./backend/cron.cjs');

const app = express();
const PORT = 3960;

app.use(express.json());

// CORS for VPS pushback
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// Our API
app.use('/api', routes);

// Proxy to existing Delta services (for dashboard widgets that still need them)
const proxyOpts = (target) => ({ target, changeOrigin: true, logLevel: 'warn' });
app.use('/sentry', createProxyMiddleware({ ...proxyOpts('http://localhost:3890'), pathRewrite: { '^/sentry': '' } }));
app.use('/barriers', createProxyMiddleware({ ...proxyOpts('http://localhost:3100'), pathRewrite: { '^/barriers': '' } }));
app.use('/display', createProxyMiddleware({ ...proxyOpts('http://localhost:3950'), pathRewrite: { '^/display': '' } }));

// Static frontend
app.use(express.static(path.join(__dirname, 'dist')));
app.get('/{*splat}', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'not found' });
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Kyle Rise Ops running on :${PORT}`);
  startCron();
});
