import { useState, useCallback, useMemo } from 'react';
import { Button, Container } from 'react-bootstrap';
import CopyWithToast from '../CopyWithToast.tsx';
import {
  generateObjectIds,
  formatObjectId,
  parseObjectId,
  resolveObjectIdTimestamp,
  type ObjectIdFormat,
} from '../../utils/sharedTools';

const FORMAT_META: Record<ObjectIdFormat, { label: string; desc: string; color: string }> = {
  hex: {
    label: '24-char Hex',
    desc: 'Standard lowercase 24-character BSON hex string',
    color: 'var(--primary)',
  },
  uppercase: {
    label: 'UPPERCASE',
    desc: 'Uppercase 24-character hexadecimal string',
    color: 'var(--accent-violet)',
  },
  shell: {
    label: 'ObjectId("...")',
    desc: 'Ready to paste into mongosh / MongoDB queries',
    color: '#10b981',
  },
};

const SEGMENT_COLORS = {
  timestamp: '#60a5fa',
  random: '#34d399',
  counter: '#f59e0b',
};

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export const ObjectIdGenerator = () => {
  const [format, setFormat] = useState<ObjectIdFormat>('hex');
  const [count, setCount] = useState(1);
  const [useCustomTimestamp, setUseCustomTimestamp] = useState(false);
  const [customTimestampInput, setCustomTimestampInput] = useState(() =>
    toLocalDateTimeInputValue(new Date()),
  );
  const [timestampError, setTimestampError] = useState<string | null>(null);
  const [rawIds, setRawIds] = useState<string[]>(() => generateObjectIds(1));
  const [inspectInput, setInspectInput] = useState<string>('');

  const generate = useCallback(() => {
    try {
      let timestampArg: string | number | undefined;
      if (useCustomTimestamp) {
        const trimmed = customTimestampInput.trim();
        if (!trimmed) {
          setTimestampError('Enter a date/time, ISO-8601 string, or Unix timestamp in seconds.');
          return;
        }
        // Validate eagerly so we can surface a clear error without clobbering existing IDs
        resolveObjectIdTimestamp(trimmed);
        timestampArg = trimmed;
      }
      setTimestampError(null);
      setRawIds(generateObjectIds(count, { timestamp: timestampArg, format: 'hex' }));
    } catch (err) {
      setTimestampError(err instanceof Error ? err.message : 'Invalid timestamp');
    }
  }, [count, useCustomTimestamp, customTimestampInput]);

  const formattedIds = useMemo(
    () => rawIds.map((hex) => formatObjectId(hex, format)),
    [rawIds, format],
  );

  const allText = useMemo(() => formattedIds.join('\n'), [formattedIds]);

  const inspectedInfo = useMemo(() => {
    const trimmed = inspectInput.trim();
    if (!trimmed) return null;
    return parseObjectId(trimmed);
  }, [inspectInput]);

  const handleInspectRow = useCallback((hex: string) => {
    setInspectInput(hex);
  }, []);

  const handleUseNow = useCallback(() => {
    setCustomTimestampInput(toLocalDateTimeInputValue(new Date()));
    setTimestampError(null);
  }, []);

  return (
    <Container className="py-4">
      <div className="tool-header">
        <div className="tool-header-icon" aria-hidden="true">🍃</div>
        <div className="tool-header-content">
          <h1 className="tool-header-title">MongoDB ObjectId Generator</h1>
          <p className="tool-header-desc">
            Generate spec-compliant 12-byte BSON ObjectIds and inspect embedded creation timestamps.
          </p>
        </div>
        <span className="tool-badge tool-badge-info" style={{ flexShrink: 0 }}>
          {rawIds.length} ObjectId{rawIds.length > 1 ? 's' : ''}
        </span>
      </div>

      {/* Options Card */}
      <div className="tool-card mb-4">
        <div className="tool-card-header">⚙️ Options</div>
        <div className="tool-card-body">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', alignItems: 'flex-end' }}>
            <div>
              <div
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: 'var(--muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                  marginBottom: '0.5rem',
                }}
              >
                Output Format
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }} role="group" aria-label="ObjectId output format">
                {(['hex', 'uppercase', 'shell'] as const).map((f) => {
                  const active = format === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFormat(f)}
                      style={{
                        padding: '0.45rem 1rem',
                        borderRadius: 'var(--radius-sm)',
                        border: `1px solid ${active ? FORMAT_META[f].color : 'var(--border-color)'}`,
                        background: active
                          ? `color-mix(in srgb, ${FORMAT_META[f].color} 12%, transparent)`
                          : 'transparent',
                        color: active ? FORMAT_META[f].color : 'var(--text)',
                        fontWeight: 600,
                        fontSize: '0.83rem',
                        cursor: 'pointer',
                        minHeight: '44px',
                        transition: 'all var(--duration) var(--ease)',
                      }}
                    >
                      {FORMAT_META[f].label}
                    </button>
                  );
                })}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--muted)', marginTop: '0.35rem' }}>
                {FORMAT_META[format].desc}
              </div>
            </div>

            <div style={{ flex: 1, minWidth: '180px', maxWidth: '260px' }}>
              <label
                htmlFor="objectid-quantity"
                style={{
                  display: 'block',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: 'var(--muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                  marginBottom: '0.5rem',
                }}
              >
                Quantity: {count}
              </label>
              <input
                id="objectid-quantity"
                type="range"
                min={1}
                max={20}
                value={count}
                aria-label="Quantity of ObjectIds to generate"
                onChange={(e) => setCount(Number(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--primary)' }}
              />
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.68rem',
                  color: 'var(--muted)',
                  marginTop: '0.15rem',
                }}
              >
                <span>1</span>
                <span>20</span>
              </div>
            </div>

            <Button
              variant="primary"
              onClick={generate}
              aria-label="Generate MongoDB ObjectIds"
              style={{ whiteSpace: 'nowrap', minHeight: '44px' }}
            >
              ⟳ Generate
            </Button>
          </div>

          {/* Custom Timestamp Option */}
          <div
            style={{
              marginTop: '1.25rem',
              paddingTop: '1rem',
              borderTop: '1px solid var(--border-color)',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  color: 'var(--text)',
                  cursor: 'pointer',
                  margin: 0,
                }}
              >
                <input
                  type="checkbox"
                  checked={useCustomTimestamp}
                  onChange={(e) => {
                    setUseCustomTimestamp(e.target.checked);
                    setTimestampError(null);
                  }}
                  aria-label="Use custom timestamp"
                />
                Use custom timestamp
              </label>

              {useCustomTimestamp && (
                <>
                  <input
                    type="text"
                    value={customTimestampInput}
                    onChange={(e) => {
                      setCustomTimestampInput(e.target.value);
                      setTimestampError(null);
                    }}
                    aria-label="Custom timestamp (ISO-8601 date or Unix seconds)"
                    placeholder="2026-01-15T10:30:00Z or 1768473000"
                    style={{
                      flex: 1,
                      minWidth: '240px',
                      maxWidth: '340px',
                      padding: '0.45rem 0.75rem',
                      borderRadius: 'var(--radius-sm)',
                      border: `1px solid ${timestampError ? '#ef4444' : 'var(--border-color)'}`,
                      background: 'var(--bg-secondary)',
                      color: 'var(--text)',
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.82rem',
                      minHeight: '44px',
                    }}
                  />
                  <Button
                    variant="outline-secondary"
                    size="sm"
                    onClick={handleUseNow}
                    aria-label="Set custom timestamp to current time"
                    style={{ minHeight: '44px' }}
                  >
                    Now
                  </Button>
                </>
              )}
            </div>

            {useCustomTimestamp && (
              <div style={{ fontSize: '0.72rem', color: timestampError ? '#ef4444' : 'var(--muted)', marginTop: '0.35rem' }} role={timestampError ? 'alert' : undefined}>
                {timestampError ??
                  'Accepts ISO-8601 dates (e.g. 2026-01-15T00:00:00Z) or Unix epoch seconds (0–4294967295).'}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Output Card */}
      <div className="tool-card mb-4">
        <div className="tool-card-header">
          📋 Output
          <div className="tool-action-row ms-auto">
            <CopyWithToast text={allText} />
          </div>
        </div>
        <div className="tool-card-body" style={{ padding: '0.75rem' }}>
          {/* Anatomy Legend */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '1rem',
              padding: '0.45rem 0.85rem 0.75rem',
              fontSize: '0.72rem',
              color: 'var(--muted)',
              borderBottom: '1px solid var(--border-color)',
              marginBottom: '0.5rem',
            }}
          >
            <span>
              <strong style={{ color: SEGMENT_COLORS.timestamp }}>■ 8 hex</strong> Timestamp (4 bytes)
            </span>
            <span>
              <strong style={{ color: SEGMENT_COLORS.random }}>■ 10 hex</strong> Process Random (5 bytes)
            </span>
            <span>
              <strong style={{ color: SEGMENT_COLORS.counter }}>■ 6 hex</strong> Counter (3 bytes)
            </span>
          </div>

          {rawIds.map((rawHex, i) => {
            const displayHex = format === 'uppercase' ? rawHex.toUpperCase() : rawHex;
            const copyValue = formattedIds[i];
            const tsPart = displayHex.slice(0, 8);
            const randPart = displayHex.slice(8, 18);
            const counterPart = displayHex.slice(18, 24);
            const parsed = parseObjectId(rawHex);

            return (
              <div
                key={rawHex + i}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.65rem',
                  padding: '0.6rem 0.85rem',
                  borderRadius: 'var(--radius-md)',
                  background: i % 2 === 0 ? 'var(--bg-secondary)' : 'transparent',
                  marginBottom: '0.15rem',
                }}
              >
                <span
                  style={{
                    width: '22px',
                    height: '22px',
                    borderRadius: '50%',
                    background: 'var(--primary-light)',
                    border: '1px solid var(--border-hover)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.65rem',
                    fontWeight: 700,
                    color: 'var(--primary)',
                    flexShrink: 0,
                  }}
                >
                  {i + 1}
                </span>
                <code
                  style={{
                    flex: 1,
                    minWidth: '210px',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.86rem',
                    color: 'var(--text)',
                    letterSpacing: '0.5px',
                    userSelect: 'all',
                  }}
                >
                  {format === 'shell' && <span style={{ color: 'var(--muted)' }}>ObjectId(&quot;</span>}
                  <span style={{ color: SEGMENT_COLORS.timestamp }} title="4-byte Unix timestamp">
                    {tsPart}
                  </span>
                  <span style={{ color: SEGMENT_COLORS.random }} title="5-byte process random value">
                    {randPart}
                  </span>
                  <span style={{ color: SEGMENT_COLORS.counter }} title="3-byte incrementing counter">
                    {counterPart}
                  </span>
                  {format === 'shell' && <span style={{ color: 'var(--muted)' }}>&quot;)</span>}
                </code>
                {parsed.valid && parsed.isoDate && (
                  <span
                    style={{
                      fontSize: '0.72rem',
                      color: 'var(--muted)',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    {parsed.isoDate}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => handleInspectRow(rawHex)}
                  aria-label={`Inspect ObjectId ${rawHex}`}
                  style={{
                    padding: '0.25rem 0.6rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-color)',
                    background: 'transparent',
                    color: 'var(--text)',
                    fontSize: '0.74rem',
                    cursor: 'pointer',
                    minHeight: '32px',
                  }}
                >
                  Inspect
                </button>
                <CopyWithToast text={copyValue} />
              </div>
            );
          })}
        </div>
      </div>

      {/* Inspector Card */}
      <div className="tool-card">
        <div className="tool-card-header">
          🔍 ObjectId Inspector
          {inspectedInfo && (
            <span
              className={`tool-badge ms-auto ${inspectedInfo.valid ? 'tool-badge-info' : ''}`}
              style={
                !inspectedInfo.valid
                  ? {
                      background: 'color-mix(in srgb, #ef4444 15%, transparent)',
                      color: '#ef4444',
                      border: '1px solid color-mix(in srgb, #ef4444 35%, transparent)',
                    }
                  : undefined
              }
            >
              {inspectedInfo.valid ? 'Valid ObjectId' : 'Invalid ObjectId'}
            </span>
          )}
        </div>
        <div className="tool-card-body">
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
            <input
              type="text"
              value={inspectInput}
              onChange={(e) => setInspectInput(e.target.value)}
              aria-label="MongoDB ObjectId to inspect"
              placeholder='Paste an ObjectId, e.g. 507f1f77bcf86cd799439011 or ObjectId("...")'
              style={{
                flex: 1,
                minWidth: '240px',
                padding: '0.5rem 0.85rem',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-secondary)',
                color: 'var(--text)',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.84rem',
                minHeight: '44px',
              }}
            />
            {inspectInput && (
              <Button
                variant="outline-secondary"
                onClick={() => setInspectInput('')}
                aria-label="Clear ObjectId inspector"
                style={{ minHeight: '44px' }}
              >
                Clear
              </Button>
            )}
          </div>

          {inspectedInfo && !inspectedInfo.valid && (
            <div style={{ fontSize: '0.8rem', color: '#ef4444' }} role="alert">
              {inspectedInfo.error}
            </div>
          )}

          {inspectedInfo && inspectedInfo.valid && inspectedInfo.timestampSeconds !== undefined && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                gap: '0.75rem',
                marginTop: '0.5rem',
              }}
            >
              <div
                style={{
                  padding: '0.75rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: SEGMENT_COLORS.timestamp, textTransform: 'uppercase' }}>
                  Created (UTC)
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--text)', marginTop: '0.25rem' }}>
                  {inspectedInfo.isoDate}
                </div>
              </div>

              <div
                style={{
                  padding: '0.75rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: SEGMENT_COLORS.timestamp, textTransform: 'uppercase' }}>
                  Unix Timestamp (Seconds)
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--text)', marginTop: '0.25rem' }}>
                  {inspectedInfo.timestampSeconds} (0x{inspectedInfo.hex.slice(0, 8)})
                </div>
              </div>

              <div
                style={{
                  padding: '0.75rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: SEGMENT_COLORS.random, textTransform: 'uppercase' }}>
                  Random Value (5 bytes)
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--text)', marginTop: '0.25rem' }}>
                  {inspectedInfo.randomHex}
                </div>
              </div>

              <div
                style={{
                  padding: '0.75rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: SEGMENT_COLORS.counter, textTransform: 'uppercase' }}>
                  Counter (3 bytes)
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--text)', marginTop: '0.25rem' }}>
                  {inspectedInfo.counterHex} ({inspectedInfo.counter})
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </Container>
  );
};
