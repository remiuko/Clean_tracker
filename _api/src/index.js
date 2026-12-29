const { app } = require('@azure/functions');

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
