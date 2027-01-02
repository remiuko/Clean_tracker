const { app } = require('@azure/functions');
const { createChapters } = require('./chapters.js');

app.http('health', {
  route: 'health',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: async () => ({
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
    jsonBody: { service: 'clean-tracker', status: 'ok', version: 1 }
  })
});

app.http('chapters', {
  route: 'chapters',
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: createChapters({ userAgent: 'manhwa-chapter-check/1.0 (+https://remiuko.github.io/Clean_tracker/)' })
});
