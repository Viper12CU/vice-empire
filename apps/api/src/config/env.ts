import { randomBytes } from 'crypto';

/**
 * Configuración sensible en un único sitio (antes el secreto JWT vivía
 * duplicado en auth.service y jwt.guard, con un valor de reserva público).
 *
 * JWT_SECRET: obligatorio en producción — sin él la API no arranca
 * (fail-fast en main.ts). En desarrollo, si falta, se genera uno efímero
 * por arranque: las sesiones no sobreviven a un reinicio, pero ningún
 * despliegue puede terminar firmando tokens con un secreto conocido.
 */
const isProd = () => process.env.NODE_ENV === 'production';

let cachedSecret: string | undefined;

export function jwtSecret(): string {
  if (cachedSecret) return cachedSecret;
  const fromEnv = process.env.JWT_SECRET;
  if (fromEnv) {
    cachedSecret = fromEnv;
    return cachedSecret;
  }
  if (isProd()) {
    throw new Error('JWT_SECRET no está definido: la API no arranca en producción sin un secreto JWT propio');
  }
  cachedSecret = randomBytes(32).toString('hex');
  // eslint-disable-next-line no-console
  console.warn('[dev] JWT_SECRET no definido: usando un secreto efímero (las sesiones caducan al reiniciar)');
  return cachedSecret;
}

/**
 * El login de desarrollo (/auth/dev, impersona cualquier telegramId) solo
 * existe con esta flag explícita. Antes se activaba por la AUSENCIA de
 * TELEGRAM_BOT_TOKEN: un despliegue al que le faltara esa variable abría
 * la toma de cuentas sin darse cuenta.
 */
export function devLoginEnabled(): boolean {
  return process.env.DEV_LOGIN === '1';
}
