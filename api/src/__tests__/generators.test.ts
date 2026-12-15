import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { createApp } from '../app';

const app = createApp();
const post = (path: string, body: unknown) =>
  request(app).post(path).send(body).set('Content-Type', 'application/json');

// ── /api/generators/uuid ──────────────────────────────────────────────────────

describe('POST /api/generators/uuid', () => {
  it('returns 1 UUID by default', async () => {
    const res = await post('/api/generators/uuid', {});
    expect(res.status).toBe(200);
    expect(res.body.uuids).toHaveLength(1);
    expect(res.body.count).toBe(1);
    expect(res.body.uuids[0]).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  it('returns requested quantity', async () => {
    const res = await post('/api/generators/uuid', { quantity: 5 });
    expect(res.status).toBe(200);
    expect(res.body.uuids).toHaveLength(5);
    expect(res.body.count).toBe(5);
  });

  it('rejects quantity > 100', async () => {
    const res = await post('/api/generators/uuid', { quantity: 999 });
    expect(res.status).toBe(400);
  });
});

// ── /api/generators/objectid ──────────────────────────────────────────────────

describe('POST /api/generators/objectid', () => {
  it('returns 1 MongoDB ObjectId by default', async () => {
    const res = await post('/api/generators/objectid', {});
    expect(res.status).toBe(200);
    expect(res.body.objectIds).toHaveLength(1);
    expect(res.body.count).toBe(1);
    expect(res.body.objectIds[0]).toMatch(/^[0-9a-f]{24}$/);
  });

  it('returns requested quantity with custom timestamp and format', async () => {
    const res = await post('/api/generators/objectid', {
      quantity: 3,
      timestamp: 1700000000,
      format: 'shell',
    });
    expect(res.status).toBe(200);
    expect(res.body.objectIds).toHaveLength(3);
    expect(res.body.count).toBe(3);
    for (const id of res.body.objectIds as string[]) {
      expect(id).toMatch(/^ObjectId\("6553f100[0-9a-f]{16}"\)$/);
    }
  });

  it('rejects quantity > 100 or invalid timestamp', async () => {
    const badQty = await post('/api/generators/objectid', { quantity: 500 });
    expect(badQty.status).toBe(400);
    const badTs = await post('/api/generators/objectid', { timestamp: 'not-a-date' });
    expect(badTs.status).toBe(400);
  });
});

describe('POST /api/generators/objectid/inspect', () => {
  it('decodes a valid ObjectId', async () => {
    const res = await post('/api/generators/objectid/inspect', {
      value: '507f1f77bcf86cd799439011',
    });
    expect(res.status).toBe(200);
    expect(res.body.valid).toBe(true);
    expect(res.body.timestampSeconds).toBe(0x507f1f77);
    expect(res.body.randomHex).toBe('bcf86cd799');
    expect(res.body.counterHex).toBe('439011');
  });

  it('returns 400 for an invalid ObjectId', async () => {
    const res = await post('/api/generators/objectid/inspect', { value: 'invalid' });
    expect(res.status).toBe(400);
    expect(res.body.valid).toBe(false);
  });
});

// ── /api/generators/password ──────────────────────────────────────────────────

describe('POST /api/generators/password', () => {
  it('returns a password with default length 16', async () => {
    const res = await post('/api/generators/password', {});
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(16);
    expect(typeof res.body.password).toBe('string');
  });

  it('respects custom length', async () => {
    const res = await post('/api/generators/password', { length: 32 });
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(32);
  });

  it('rejects length > 256', async () => {
    const res = await post('/api/generators/password', { length: 300 });
    expect(res.status).toBe(400);
  });
});

// ── /api/generators/nanoid ────────────────────────────────────────────────────

describe('POST /api/generators/nanoid', () => {
  it('returns 1 NanoID of size 21 by default', async () => {
    const res = await post('/api/generators/nanoid', {});
    expect(res.status).toBe(200);
    expect(res.body.ids).toHaveLength(1);
    expect(res.body.ids[0]).toHaveLength(21);
  });

  it('returns multiple IDs of custom size', async () => {
    const res = await post('/api/generators/nanoid', { size: 10, count: 3 });
    expect(res.status).toBe(200);
    expect(res.body.ids).toHaveLength(3);
    for (const id of res.body.ids as string[]) {
      expect(id).toHaveLength(10);
    }
  });
});

// ── /api/generators/lorem ─────────────────────────────────────────────────────

describe('POST /api/generators/lorem', () => {
  it('returns lorem ipsum text', async () => {
    const res = await post('/api/generators/lorem', { paragraphs: 2 });
    expect(res.status).toBe(200);
    expect(typeof res.body.text).toBe('string');
    expect(res.body.text.length).toBeGreaterThan(0);
    expect(res.body.paragraphs).toBe(2);
  });
});

// ── /api/generators/random-string ────────────────────────────────────────────

describe('POST /api/generators/random-string', () => {
  it('returns a random string of default length 16', async () => {
    const res = await post('/api/generators/random-string', {});
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(16);
    expect(typeof res.body.value).toBe('string');
  });

  it('returns a string of requested length', async () => {
    const res = await post('/api/generators/random-string', { length: 64 });
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(64);
  });
});
