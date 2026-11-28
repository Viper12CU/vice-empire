# Vice Empire

Idle de vida de millonario con estética neón (ciudad ficticia de Vice): negocios que pagan en ciclos, bolsa ficticia, lujos con multiplicador, prestigio por Influencia y un **saldo retirable en USDT con tope diario** por dos rieles (cripto TON y QvaPay). Es una sola app web con dos puertas: **Mini App de Telegram** (captación) y **navegador** (casa de los pagos).

El plan de negocio completo vive en `~/workspace/telegram-miniapp-crypto-game/plan-de-negocio-vice-empire.md` (fuera de este repo).

## Estructura (monorepo, npm workspaces)

```
vice-empire/
├── docker-compose.yml      # db (PostgreSQL) + redis + api + web, todo de una
├── packages/
│   └── game-config/        # @vice-empire/game-config: negocios, lujos, bolsa, planes,
│                           # topes de ganancia y prestigio. Única fuente de verdad.
└── apps/
    ├── api/                # NestJS + Prisma. Auth Telegram (initData HMAC), jugador,
    │                       # negocios/ciclos (devengo en servidor), ledger append-only,
    │                       # misiones/puzzle, bolsa con spread, wallet QvaPay + cripto.
    └── web/                # React + Vite + Tailwind. Sin emojis: iconos Lucide y
                            # escena con ilustraciones reales (public/scene/) que
                            # cambia según la hora local: amanecer, día, atardecer
                            # y noche, con el sol/luna recorriendo un arco.
```

## Ejecutar todo con Docker

```bash
docker compose up --build
# Web:  http://localhost:8080
# API:  http://localhost:3000/api
```

La API aplica el esquema de Prisma al arrancar (`db push`; en Fase 2 se pasa a migraciones versionadas).

## Desarrollo sin Docker

```bash
npm install
npm run build:config
# Base de datos: docker compose up db redis   (o tu PostgreSQL local)
cp .env.example .env        # ajusta DATABASE_URL
npm run dev:api             # NestJS en :3000 (con watch)
npm run dev:web             # Vite en :5173, proxya /api a :3000
```

## Login

- **En Telegram:** el frontend envía el `initData` de `Telegram.WebApp` a `POST /api/auth/telegram`; la API lo valida con HMAC-SHA256 contra `TELEGRAM_BOT_TOKEN` y emite un JWT.
- **En el navegador (desarrollo):** con la API arrancada con `DEV_LOGIN=1`, aparece el botón «Entrar (modo desarrollo)» (`POST /api/auth/dev`). Sin esa flag explícita el endpoint está desactivado siempre, aunque falte el token de Telegram. Y sin `JWT_SECRET` la API no arranca en producción (en desarrollo genera uno efímero por arranque).

## Variables de entorno

Ver `.env.example`. Las sensibles (`JWT_SECRET`, `TELEGRAM_BOT_TOKEN`, `QVAPAY_APP_ID/SECRET`) van por entorno, nunca al repo.

## Reglas de economía implementadas

- Dos saldos sin conversión: **efectivo** (juego, nunca retirable) y **saldo retirable** (milli = $0.001), que solo nace de acciones con tope: puzzle $0.005, misiones $0.003 c/u, anuncio $0.001 (máx. 5/día) — y un **tope global de $0.020/día** aplicado en el servidor (`EconomyService.addEarned`).
- Los planes VIP se compran con el **saldo de depósitos** y nunca suben la ganancia en USDT.
- Depósitos: cripto (intención + dirección TON; en desarrollo se autoconfirma) y **QvaPay** (`create_invoice`; la confirmación real llega por el **webhook**, idempotente). El webhook verifica la firma HMAC-SHA256 de QvaPay (`x-qvapay-signature` sobre el cuerpo crudo, con `x-qvapay-timestamp` en ventana de ±300 s) contra `QVAPAY_APP_SECRET`; sin secreto configurado, en producción se rechaza.
- Retiros: quedan `REQUESTED` (el pago lo firma el operador en el lote semanal). Mínimos: cripto según plan ($5/$3/$1), QvaPay $1.
- La bolsa es ficticia: precios en servidor (paseo aleatorio) con **spread del 2 %**; sus ganancias son efectivo del juego, jamás saldo retirable.
- Todo movimiento de saldo pasa por el **ledger** (`LedgerEntry`) en la misma transacción que el cambio de saldo.

## Estado / pendientes conocidos

- Liga global por puntos (los grupos de ~30 llegan con escala).
- Al arrancar, la API usa `prisma db push` (sin migraciones versionadas todavía).
- Pendientes de producción: secretos sin valores por defecto seguros, migraciones versionadas de Prisma y no publicar los puertos de BD/Redis en el compose.
- Sin tests automatizados aún.
