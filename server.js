const path = require('path');
const express = require('express');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');
const ROOT = __dirname;

app.disable('x-powered-by');

// Local equivalent of the Azure Functions health endpoint (_api/src/index.js)
app.get('/api/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ service: 'clean-tracker', status: 'ok', version: 1 });
});

// Service worker should always revalidate
app.get('/sw.js', (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(path.join(ROOT, 'sw.js'));
});

// Limit the preview to public files even when the repository contains backend code.
app.use((req, res, next) => {
  let file;
  try {
    file = decodeURIComponent(req.path);
  } catch {
    return res.sendStatus(400);
  }
  if (file.includes('\\') || file.split('/').some(part => part.startsWith('.'))) {
    return res.sendStatus(404);
  }
  if (/^\/(?:assets|css|js)\//.test(file) ||
      /^\/(?:index\.html|diag\.html|manifest\.json|[^/]+\.(?:png|ico|svg))?$/.test(file)) {
    return next();
  }
  if (req.method === 'GET' && !file.startsWith('/api/') &&
      !path.extname(file) && req.accepts('html') && !/^\/(?:_|tests|node_modules)/.test(file)) {
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(path.join(ROOT, 'index.html'));
  }
  res.sendStatus(404);
});

// Serve static application files
app.use(express.static(ROOT, {
  dotfiles: 'ignore',
  index: 'index.html',
  setHeaders(res, filePath) {
    if (/\.(html|css|js)$/i.test(filePath)) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
}));

app.listen(PORT, HOST, () => {
  console.log(`Manhwa Shelf listening on http://${HOST}:${PORT}`);
});
