import { describe, it, expect } from 'vitest';
import {
  generateLoremIpsum,
  countTextStats,
  validateEmail,
  formatJson,
  convertTimestamp,
  generateSql,
  convertSimpleColor,
  sanitizeHtml,
  decodeJwt,
  convertMarkdownToConfluence,
  generateObjectId,
  generateObjectIds,
  parseObjectId,
  isValidObjectId,
  formatObjectId,
  buildObjectId,
  resolveObjectIdTimestamp,
} from '../sharedTools';

describe('sharedTools', () => {
  describe('generateLoremIpsum', () => {
    it('should generate one paragraph by default', () => {
      const text = generateLoremIpsum();
      expect(text).toContain('Lorem ipsum');
      expect(text.split('\n\n')).toHaveLength(1);
    });

    it('should generate multiple paragraphs', () => {
      const text = generateLoremIpsum(3);
      expect(text.split('\n\n')).toHaveLength(3);
    });

    it('should cap at 20 paragraphs', () => {
      const text = generateLoremIpsum(50);
      expect(text.split('\n\n')).toHaveLength(20);
    });
  });

  describe('countTextStats', () => {
    it('should count characters in text', () => {
      const result = countTextStats('Hello World');
      expect(result.characters).toBe(11);
      expect(result.words).toBe(2);
    });

    it('should handle empty string', () => {
      const result = countTextStats('');
      expect(result.characters).toBe(0);
      expect(result.words).toBe(0);
      expect(result.sentences).toBe(0);
    });

    it('should count sentences', () => {
      const result = countTextStats('Hello. How are you? I am fine!');
      expect(result.sentences).toBe(3);
    });

    it('should count lines and paragraphs', () => {
      const result = countTextStats('Line 1\nLine 2\n\nParagraph 2');
      expect(result.lines).toBe(4);
      expect(result.paragraphs).toBe(2);
    });
  });

  describe('validateEmail', () => {
    it('should validate correct email', () => {
      expect(validateEmail('test@example.com')).toEqual({ valid: true });
    });

    it('should reject empty email', () => {
      const result = validateEmail('');
      expect(result.valid).toBe(false);
    });

    it('should reject invalid email', () => {
      expect(validateEmail('not-an-email').valid).toBe(false);
      expect(validateEmail('@no-local.com').valid).toBe(false);
    });
  });

  describe('formatJson', () => {
    it('should format valid JSON', () => {
      const result = formatJson('{"a":1,"b":2}');
      expect(result.valid).toBe(true);
      expect(result.formatted).toBe('{\n  "a": 1,\n  "b": 2\n}');
    });

    it('should report invalid JSON', () => {
      const result = formatJson('{invalid}');
      expect(result.valid).toBe(false);
      expect(result.error).toBeTruthy();
    });
  });

  describe('convertTimestamp', () => {
    it('should return current time when no value is given', () => {
      const result = convertTimestamp();
      expect(result.timestamp).toBeGreaterThan(0);
      expect(result.iso).toBeTruthy();
    });

    it('should convert a Unix timestamp in seconds', () => {
      const result = convertTimestamp('1700000000');
      expect(result.iso).toBe('2023-11-14T22:13:20.000Z');
    });
  });

  describe('generateSql', () => {
    it('should generate SELECT query', () => {
      const sql = generateSql({
        operation: 'SELECT',
        tableName: 'users',
        columns: ['name', 'email'],
        whereClause: 'active = 1',
      });
      expect(sql).toBe('SELECT name, email FROM users WHERE active = 1;');
    });

    it('should escape single quotes in INSERT values', () => {
      const sql = generateSql({
        operation: 'INSERT',
        tableName: 'users',
        columns: ['name'],
        values: ["O'Brien"],
      });
      expect(sql).toContain("'O''Brien'");
    });
  });

  describe('convertSimpleColor', () => {
    it('should convert hex to RGB and HSL', () => {
      const result = convertSimpleColor('#FF0000');
      expect(result.rgb).toEqual({ r: 255, g: 0, b: 0 });
      expect(result.hsl).toEqual({ h: 0, s: 100, l: 50 });
    });

    it('should convert RGB string', () => {
      const result = convertSimpleColor('rgb(0, 255, 0)');
      expect(result.hex).toBe('#00ff00');
    });

    it('should return error for invalid color', () => {
      const result = convertSimpleColor('not-a-color');
      expect(result.error).toBeTruthy();
    });
  });

  describe('sanitizeHtml', () => {
    it('should remove script tags', () => {
      const result = sanitizeHtml('<p>Hello</p><script>alert("xss")</script>');
      expect(result).toBe('<p>Hello</p>');
    });

    it('should remove event handlers', () => {
      const result = sanitizeHtml('<div onclick="alert(1)">Hello</div>');
      expect(result).toBe('<div>Hello</div>');
    });

    it('should leave safe HTML intact', () => {
      const html = '<p>Hello <strong>World</strong></p>';
      expect(sanitizeHtml(html)).toBe(html);
    });
  });

  describe('decodeJwt', () => {
    it('should decode a valid JWT', () => {
      const token =
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

      // Use atob-based decoder for browser-compatible test
      const b64Decode = (str: string): string => {
        const padded = str.replace(/-/g, '+').replace(/_/g, '/');
        return atob(padded);
      };

      const result = decodeJwt(token, b64Decode);
      expect(result.header).toEqual({ alg: 'HS256', typ: 'JWT' });
      expect(result.payload).toMatchObject({ sub: '1234567890', name: 'John Doe' });
      expect(result.signature).toBeTruthy();
      expect(result.error).toBeUndefined();
    });

    it('should report error for invalid JWT', () => {
      const result = decodeJwt('not-a-jwt', () => '');
      expect(result.error).toBeTruthy();
    });
  });

  describe('convertMarkdownToConfluence', () => {
    it('converts ATX headings', () => {
      expect(convertMarkdownToConfluence('# Heading 1')).toBe('h1. Heading 1');
      expect(convertMarkdownToConfluence('## Heading 2')).toBe('h2. Heading 2');
      expect(convertMarkdownToConfluence('### Heading 3')).toBe('h3. Heading 3');
    });

    it('converts bold text', () => {
      expect(convertMarkdownToConfluence('**bold**')).toBe('*bold*');
      expect(convertMarkdownToConfluence('__bold__')).toBe('*bold*');
    });

    it('converts italic text', () => {
      expect(convertMarkdownToConfluence('_italic_')).toBe('_italic_');
    });

    it('converts strikethrough', () => {
      expect(convertMarkdownToConfluence('~~strike~~')).toBe('-strike-');
    });

    it('converts inline code', () => {
      expect(convertMarkdownToConfluence('`code`')).toBe('{{code}}');
    });

    it('converts fenced code blocks with language', () => {
      const md = '```js\nconsole.log("hi");\n```';
      const result = convertMarkdownToConfluence(md);
      expect(result).toBe('{code:language=js}\nconsole.log("hi");\n{code}');
    });

    it('converts fenced code blocks without language', () => {
      const md = '```\nplain text\n```';
      const result = convertMarkdownToConfluence(md);
      expect(result).toBe('{code}\nplain text\n{code}');
    });

    it('converts unordered lists', () => {
      expect(convertMarkdownToConfluence('- item')).toBe('* item');
      expect(convertMarkdownToConfluence('* item')).toBe('* item');
    });

    it('converts nested unordered lists', () => {
      const md = '- parent\n  - child';
      const result = convertMarkdownToConfluence(md);
      expect(result).toBe('* parent\n** child');
    });

    it('converts ordered lists', () => {
      expect(convertMarkdownToConfluence('1. item')).toBe('# item');
    });

    it('converts nested ordered lists', () => {
      const md = '1. parent\n  1. child';
      const result = convertMarkdownToConfluence(md);
      expect(result).toBe('# parent\n## child');
    });

    it('converts links', () => {
      expect(convertMarkdownToConfluence('[text](https://example.com)')).toBe('[text|https://example.com]');
    });

    it('converts images', () => {
      expect(convertMarkdownToConfluence('![alt text](image.png)')).toBe('!image.png|alt=alt text!');
      expect(convertMarkdownToConfluence('![](image.png)')).toBe('!image.png!');
    });

    it('converts blockquotes', () => {
      const md = '> quoted line';
      const result = convertMarkdownToConfluence(md);
      expect(result).toBe('{quote}\nquoted line\n{quote}');
    });

    it('converts horizontal rules', () => {
      expect(convertMarkdownToConfluence('---')).toBe('----');
      expect(convertMarkdownToConfluence('***')).toBe('----');
    });

    it('converts GFM tables', () => {
      const md = '| Col A | Col B |\n|-------|-------|\n| val1  | val2  |';
      const result = convertMarkdownToConfluence(md);
      expect(result).toContain('|| Col A || Col B ||');
      expect(result).toContain('| val1 | val2 |');
    });

    it('handles empty string', () => {
      expect(convertMarkdownToConfluence('')).toBe('');
    });

    it('preserves plain text lines unchanged', () => {
      expect(convertMarkdownToConfluence('Just a plain sentence.')).toBe('Just a plain sentence.');
    });
  });

  describe('MongoDB ObjectId', () => {
    const OID_REGEX = /^[0-9a-f]{24}$/;

    it('generates a valid 24-char lowercase hex ObjectId by default', () => {
      const id = generateObjectId();
      expect(id).toMatch(OID_REGEX);
      expect(isValidObjectId(id)).toBe(true);
    });

    it('generates unique monotonically incrementing ObjectIds in a batch', () => {
      const ids = generateObjectIds(5, { timestamp: 1700000000 });
      expect(ids).toHaveLength(5);
      expect(new Set(ids).size).toBe(5);
      const parsed = ids.map((id) => parseObjectId(id));
      parsed.forEach((p, idx) => {
        expect(p.valid).toBe(true);
        expect(p.timestampSeconds).toBe(1700000000);
        if (idx > 0) {
          expect(p.randomHex).toBe(parsed[0].randomHex);
          expect(p.counter).toBe(((parsed[idx - 1].counter ?? 0) + 1) & 0xffffff);
        }
      });
    });

    it('supports custom ISO date, Date object, and Unix timestamp', () => {
      const iso = '2026-01-15T12:00:00.000Z';
      const expectedSec = Math.floor(Date.parse(iso) / 1000);
      const idFromIso = generateObjectId({ timestamp: iso });
      const idFromDate = generateObjectId({ timestamp: new Date(iso) });
      const idFromNum = generateObjectId({ timestamp: expectedSec });

      expect(parseObjectId(idFromIso).timestampSeconds).toBe(expectedSec);
      expect(parseObjectId(idFromDate).timestampSeconds).toBe(expectedSec);
      expect(parseObjectId(idFromNum).timestampSeconds).toBe(expectedSec);
    });

    it('caps quantity between 1 and 100', () => {
      expect(generateObjectIds(0)).toHaveLength(1);
      expect(generateObjectIds(-10)).toHaveLength(1);
      expect(generateObjectIds(250)).toHaveLength(100);
    });

    it('formats ObjectIds in hex, uppercase, and shell notation', () => {
      const raw = '507f1f77bcf86cd799439011';
      expect(formatObjectId(raw, 'hex')).toBe('507f1f77bcf86cd799439011');
      expect(formatObjectId(raw, 'uppercase')).toBe('507F1F77BCF86CD799439011');
      expect(formatObjectId(raw, 'shell')).toBe('ObjectId("507f1f77bcf86cd799439011")');
    });

    it('parses valid raw hex and ObjectId("...") shell notation', () => {
      const parsed = parseObjectId('ObjectId("507f1f77bcf86cd799439011")');
      expect(parsed.valid).toBe(true);
      expect(parsed.hex).toBe('507f1f77bcf86cd799439011');
      expect(parsed.timestampSeconds).toBe(0x507f1f77);
      expect(parsed.isoDate).toBe(new Date(0x507f1f77 * 1000).toISOString());
      expect(parsed.randomHex).toBe('bcf86cd799');
      expect(parsed.counterHex).toBe('439011');
      expect(parsed.counter).toBe(0x439011);
    });

    it('rejects invalid ObjectIds and invalid timestamps', () => {
      expect(isValidObjectId('not-an-objectid')).toBe(false);
      expect(isValidObjectId('507f1f77bcf86cd79943901')).toBe(false);
      expect(parseObjectId('zzzzzzzzzzzzzzzzzzzzzzzz').valid).toBe(false);
      expect(() => resolveObjectIdTimestamp(-1)).toThrow();
      expect(() => resolveObjectIdTimestamp(0x100000000)).toThrow();
      expect(() => resolveObjectIdTimestamp('not-a-date')).toThrow();
    });

    it('encodes exact BSON bytes including max 32-bit unsigned timestamp and 24-bit counter wrap', () => {
      const rand = new Uint8Array([0xaa, 0xbb, 0xcc, 0xdd, 0xee]);
      const hex = buildObjectId(0xffffffff, rand, 0x1000000);
      expect(hex).toBe('ffffffffaabbccddee000000');
      const parsed = parseObjectId(hex);
      expect(parsed.timestampSeconds).toBe(0xffffffff);
      expect(parsed.counter).toBe(0);
    });
  });
});
