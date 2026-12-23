const QTY_PATTERN = /^(0|[1-9]\d{0,10})(\.\d{1,6})?$/;
const ZERO = BigInt(0);
const ONE = BigInt(1);
const TEN = BigInt(10);
const MAX_WHOLE = BigInt('1000000000000');

function parseScaled(raw: string): { value: bigint; scale: number } | null {
  const trimmed = raw.trim();
  if (!QTY_PATTERN.test(trimmed)) return null;
  const [whole, frac = ''] = trimmed.split('.');
  return { value: BigInt(whole + frac), scale: frac.length };
}

function toBigInt(raw: string, scale: number): bigint {
  const [whole, frac = ''] = raw.trim().split('.');
  return BigInt(whole + frac.padEnd(scale, '0'));
}

function formatScaled(value: bigint, scale: number): string {
  if (scale === 0) return value.toString();
  const str = value.toString().padStart(scale + 1, '0');
  const whole = str.slice(0, str.length - scale);
  const frac = str.slice(str.length - scale).replace(/0+$/, '');
  return frac ? whole + '.' + frac : whole;
}

function pow10(n: number): bigint {
  let out = ONE;
  for (let i = 0; i < n; i++) out *= TEN;
  return out;
}

export function validateQuantity(
  raw: string,
  minimum: string,
  step: string,
): { ok: true; normalized: string } | { ok: false; message: string } {
  const q = parseScaled(raw);
  const min = parseScaled(minimum);
  const st = parseScaled(step);
  if (!q || !min || !st || st.value <= ZERO) {
    return { ok: false, message: 'Enter a valid quantity (up to 6 decimal places).' };
  }
  const scale = Math.max(q.scale, min.scale, st.scale);
  const qv = toBigInt(raw, scale);
  const mv = toBigInt(minimum, scale);
  const sv = toBigInt(step, scale);
  const limit = MAX_WHOLE * pow10(scale);
  if (qv <= ZERO || qv < mv) {
    return { ok: false, message: 'Quantity must be at least ' + minimum + '.' };
  }
  if (qv >= limit) {
    return { ok: false, message: 'Quantity exceeds the maximum allowed limit.' };
  }
  if ((qv - mv) % sv !== ZERO) {
    return { ok: false, message: 'Use steps of ' + step + ' starting from ' + minimum + '.' };
  }
  return { ok: true, normalized: formatScaled(qv, scale) };
}

export function stepQuantity(
  raw: string,
  minimum: string,
  step: string,
  direction: 1 | -1,
): string {
  const min = parseScaled(minimum);
  const st = parseScaled(step);
  if (!min || !st || st.value <= ZERO) return minimum;
  const q = parseScaled(raw);
  const scale = Math.max(q?.scale ?? 0, min.scale, st.scale);
  const mv = toBigInt(minimum, scale);
  const sv = toBigInt(step, scale);
  if (!q) return minimum;
  const qv = toBigInt(raw, scale);
  if (direction === 1) {
    if (qv < mv) return formatScaled(mv, scale);
    const offset = qv - mv;
    const nextSteps = offset / sv + ONE;
    const candidate = mv + nextSteps * sv;
    return candidate >= MAX_WHOLE * pow10(scale)
      ? formatScaled(qv, scale)
      : formatScaled(candidate, scale);
  }
  if (qv <= mv) return formatScaled(mv, scale);
  const offset = qv - mv;
  const rem = offset % sv;
  const prev = rem === ZERO ? qv - sv : qv - rem;
  return formatScaled(prev < mv ? mv : prev, scale);
}

export function isAtMinimum(raw: string, minimum: string): boolean {
  const q = parseScaled(raw);
  const min = parseScaled(minimum);
  if (!q || !min) return false;
  const scale = Math.max(q.scale, min.scale);
  return toBigInt(raw, scale) <= toBigInt(minimum, scale);
}

/**
 * Display-only formatter that pads server-returned decimal strings to at least
 * two fractional digits without performing floating-point or arithmetic math.
 */
export function formatMoney(raw: string): string {
  const trimmed = raw.trim();
  const match = /^(-?\d+)(?:\.(\d+))?$/.exec(trimmed);
  if (!match) return raw;
  const [, whole, frac = ''] = match;
  return frac.length >= 2 ? trimmed : whole + '.' + frac.padEnd(2, '0');
}
