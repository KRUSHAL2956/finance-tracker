const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

const TEST_MONGO_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27099/finance_tracker_phase_g3_test';

const logger = require('../utils/logger');
const errorHandler = require('../middleware/errorHandler');
const { app, connectDB } = require('../server');

test('1. Logger sanitizes control characters and redacts sensitive fields', () => {
  const sanitizedStr = logger.sanitizeString('hello\r\nFAKE_LOG_ENTRY\t!');
  assert.ok(!sanitizedStr.includes('\r'));
  assert.ok(!sanitizedStr.includes('\n'));

  const sanitizedObj = logger.sanitizeValue({
    requestId: 'req-12345678',
    password: 'MySecretPassword',
    cookie: 'session_id=abc',
    csrfToken: 'csrf-xyz',
    authorization: 'Bearer secret',
    apiKey: 'gsk_12345',
    amount: 5000,
    safeField: 'visible'
  });

  assert.equal(sanitizedObj.requestId, 'req-12345678');
  assert.equal(sanitizedObj.safeField, 'visible');
  assert.equal(sanitizedObj.password, '[REDACTED]');
  assert.equal(sanitizedObj.cookie, '[REDACTED]');
  assert.equal(sanitizedObj.csrfToken, '[REDACTED]');
  assert.equal(sanitizedObj.authorization, '[REDACTED]');
  assert.equal(sanitizedObj.apiKey, '[REDACTED]');
  assert.equal(sanitizedObj.amount, '[REDACTED]');
});

test('2. Error handler hides 500 details and stack traces in production', () => {
  const prevEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  const prevLogLevel = process.env.LOG_LEVEL;
  process.env.LOG_LEVEL = 'silent';

  let statusCode = 200;
  let body = null;
  const mockRes = {
    headersSent: false,
    status(code) { statusCode = code; return this; },
    json(payload) { body = payload; return this; }
  };
  const mockReq = {
    originalUrl: '/api/transactions?search=secret',
    method: 'GET',
    requestId: 'req-test-1234'
  };

  const err = new Error('MongoServerError: internal connection string leak');
  errorHandler(err, mockReq, mockRes, () => {});

  process.env.NODE_ENV = prevEnv;
  process.env.LOG_LEVEL = prevLogLevel;

  assert.equal(statusCode, 500);
  assert.equal(body.success, false);
  assert.equal(body.message, 'Internal Server Error');
  assert.equal(body.path, '/api/transactions');
  assert.equal(body.requestId, 'req-test-1234');
  assert.equal(body.stack, undefined);
});

test('3. Request ID header and /api/health degraded vs ok states', async () => {
  await mongoose.disconnect().catch(() => {});

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Disconnected -> 503 degraded
    const degradedRes = await fetch(`${baseUrl}/api/health`, {
      headers: { 'X-Request-Id': 'custom-req-12345' }
    });
    assert.equal(degradedRes.status, 503);
    assert.equal(degradedRes.headers.get('x-request-id'), 'custom-req-12345');
    const degradedBody = await degradedRes.json();
    assert.equal(degradedBody.status, 'degraded');
    assert.equal(degradedBody.db, 'disconnected');

    // Connected -> 200 ok
    await connectDB(TEST_MONGO_URI);
    const okRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(okRes.status, 200);
    assert.ok(okRes.headers.get('x-request-id'));
    const okBody = await okRes.json();
    assert.equal(okBody.status, 'ok');
    assert.equal(okBody.db, 'connected');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect().catch(() => {});
  }
});

