const { test } = require('node:test');
const assert = require('node:assert/strict');
const { app } = require('@azure/functions');

test('registers a public read-only health check returning only service status', async t => {
  const register = t.mock.method(app, 'http', () => {});
  require('./src/index.js');
  assert.deepEqual(register.mock.calls.map(call => call.arguments[0]), ['health', 'chapters']);
  const [, options] = register.mock.calls[0].arguments;
  assert.equal(options.route, 'health');
  assert.equal(options.authLevel, 'anonymous');
  assert.deepEqual(options.methods, ['GET']);
  const response = await options.handler();
  assert.equal(response.status, 200);
  assert.deepEqual(response.jsonBody, { service: 'clean-tracker', status: 'ok', version: 1 });
});
