import 'dotenv/config';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.NODE_ENV = 'test';

test('API connects to Supabase PostgreSQL', {
  skip: !process.env.DATABASE_URL
}, async () => {
  const { default: app } = await import('../index.js');

  const response = await request(app)
    .get('/api/health')
    .expect(200);

  assert.equal(response.body.status, 'ok');
  assert.equal(response.body.database, 'connected');
  assert.equal(response.body.service, 'assignment-api');
});
