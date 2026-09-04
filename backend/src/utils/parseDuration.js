const UNITS = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };

// Minimal "7d" / "15m" / "900000" duration parser — avoids pulling in a
// dependency just to convert a handful of env-configured durations to ms.
export const parseDurationMs = (value, fallbackMs) => {
  if (value == null || value === '') return fallbackMs;
  if (/^\d+$/.test(value)) return Number(value);

  const match = /^(\d+)(ms|s|m|h|d)$/.exec(value.trim());
  if (!match) return fallbackMs;

  const [, amount, unit] = match;
  if (unit === 'ms') return Number(amount);
  return Number(amount) * UNITS[unit];
};
