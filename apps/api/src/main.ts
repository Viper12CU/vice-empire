import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { jwtSecret } from './config/env';

async function bootstrap() {
  // Fail-fast: en producción sin JWT_SECRET la API no arranca (antes firmaba
  // con un valor de reserva escrito en el código, público en el repo).
  try {
    jwtSecret();
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(`Error de configuración: ${(e as Error).message}`);
    process.exit(1);
  }
  // rawBody: el webhook de QvaPay se verifica con HMAC sobre los bytes
  // exactos recibidos; un JSON re-serializado no produciría la misma firma.
  const app = await NestFactory.create(AppModule, { rawBody: true });
  app.setGlobalPrefix('api');
  app.enableCors();
  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  await app.listen(port, '0.0.0.0');
  // eslint-disable-next-line no-console
  console.log(`Vice Empire API escuchando en :${port}/api`);
}
bootstrap();
