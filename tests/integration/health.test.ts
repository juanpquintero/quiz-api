import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { disconnectDatabase } from '../../src/config/database';

describe('Healthcheck & Global Pipeline Integration Tests', () => {
  const app = createApp();

  afterAll(async () => {
    await disconnectDatabase();
  });

  it('GET /health returns 200 with database status and x-request-id header', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBeTruthy();
    expect(res.body).toEqual({
      success: true,
      data: {
        status: 'ok',
        database: 'up',
      },
    });
  });

  it('returns 404 with standard error envelope and traceId for unknown routes', async () => {
    const res = await request(app).get('/api/v1/nonexistent').set('x-request-id', 'trace-404');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Ruta no encontrada',
        traceId: 'trace-404',
      },
    });
  });

  it('returns 400 with standard error envelope on malformed JSON body', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.traceId).toBeTruthy();
  });
});
