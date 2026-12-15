import { describe, it, expect } from 'vitest';
import {
  generateObjectId,
  generateObjectIds,
  parseObjectId,
  isValidObjectId,
  formatObjectId,
} from '../lib/tools.js';

const OBJECTID_REGEX = /^[0-9a-f]{24}$/;

describe('MongoDB ObjectId CLI tools', () => {
  it('generates a single 24-character hex ObjectId by default', () => {
    const result = generateObjectIds();
    expect(result).toHaveLength(1);
    expect(result[0]).toMatch(OBJECTID_REGEX);
    expect(isValidObjectId(result[0])).toBe(true);
  });

  it('generates multiple unique ObjectIds with custom timestamp and format', () => {
    const result = generateObjectIds(5, { timestamp: 1700000000, format: 'uppercase' });
    expect(result).toHaveLength(5);
    expect(new Set(result).size).toBe(5);
    result.forEach((id) => {
      expect(id).toMatch(/^6553F100[0-9A-F]{16}$/);
    });
  });

  it('caps output at 100 and generates at least 1', () => {
    expect(generateObjectIds(500)).toHaveLength(100);
    expect(generateObjectIds(0)).toHaveLength(1);
    expect(generateObjectIds(-5)).toHaveLength(1);
  });

  it('parses and formats MongoDB ObjectIds', () => {
    const oid = generateObjectId({ timestamp: '2026-01-15T00:00:00Z' });
    const shell = formatObjectId(oid, 'shell');
    expect(shell).toBe(`ObjectId("${oid}")`);
    const parsed = parseObjectId(shell);
    expect(parsed.valid).toBe(true);
    expect(parsed.isoDate).toBe('2026-01-15T00:00:00.000Z');
  });
});
