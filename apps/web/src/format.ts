/** Números de juego abreviados: $999, $1.2K, $3.4M, $1.5B, $2T */
export function fmtN(n: number): string {
  if (!isFinite(n)) return '$0';
  if (Math.abs(n) < 1000) return '$' + Math.floor(n).toLocaleString('es-ES');
  const units: [number, string][] = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  for (const [v, s] of units) {
    if (Math.abs(n) >= v) {
      const x = n / v;
      return '$' + (x >= 100 ? x.toFixed(0) : x.toFixed(2).replace(/\.?0+$/, '')) + s;
    }
  }
  return '$' + n;
}
export const fmtUsd3 = (milli: number) => '$' + (milli / 1000).toFixed(3);
export const fmtUsd2 = (cents: number) => '$' + (cents / 100).toFixed(2);
export const fmtPrice = (n: number) => '$' + n.toFixed(2);
