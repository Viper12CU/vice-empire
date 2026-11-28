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
cp .env.example .env        # rellena las variables (guía completa más abajo)
docker compose up --build
# Web:  http://localhost:8080
# API:  http://localhost:3000/api
```

La API aplica las **migraciones versionadas** de Prisma al arrancar (`prisma migrate deploy`; los cambios de esquema se generan con `prisma migrate dev` y se versionan en `apps/api/prisma/migrations`). La base de datos y Redis no publican puertos: solo se alcanzan dentro de la red de compose (para entrar a mano: `docker compose exec db psql -U vice vice_empire`).

## Desarrollo sin Docker

```bash
npm install
npm run build:config
# Base de datos: tu PostgreSQL local (el de compose ya no publica el puerto 5432)
cp .env.example .env        # ajusta DATABASE_URL y pon DEV_LOGIN=1 para el login de desarrollo
npm run dev:api             # NestJS en :3000 (con watch)
npm run dev:web             # Vite en :5173, proxya /api a :3000
```

## Login

- **En Telegram:** el frontend envía el `initData` de `Telegram.WebApp` a `POST /api/auth/telegram`; la API lo valida con HMAC-SHA256 contra `TELEGRAM_BOT_TOKEN` y emite un JWT.
- **En el navegador (desarrollo):** con la API arrancada con `DEV_LOGIN=1`, aparece el botón «Entrar (modo desarrollo)» (`POST /api/auth/dev`). Sin esa flag explícita el endpoint está desactivado siempre, aunque falte el token de Telegram. Y sin `JWT_SECRET` la API no arranca en producción (en desarrollo genera uno efímero por arranque).

## Configuración del compose (variables de entorno)

El compose no trae **ninguna contraseña escrita**: las lee de un archivo `.env` que vive junto al `docker-compose.yml`. Sin ese archivo, el arranque se detiene a propósito.

### Paso 1: crea tu `.env`

```bash
cp .env.example .env
```

Y rellena las variables según esta tabla:

| Variable | ¿Obligatoria? | Para qué sirve y cómo se obtiene |
|---|---|---|
| `JWT_SECRET` | **Sí** | Firma las sesiones de los jugadores. Sin él, el compose se niega a arrancar y la API en producción tampoco. Genera uno largo y aleatorio: `openssl rand -hex 32`. Si lo cambias, todas las sesiones abiertas se invalidan. |
| `POSTGRES_PASSWORD` | **Sí** | Contraseña de la base de datos. La API la reutiliza automáticamente en su `DATABASE_URL`, así que solo se escribe aquí. Pon una contraseña fuerte (letras, números y símbolos sin espacios). |
| `TELEGRAM_BOT_TOKEN` | Para jugar desde Telegram | Token del bot, se crea hablando con [@BotFather](https://t.me/BotFather). Sin él, el login de Telegram no funciona (la web sí abre, pero nadie puede entrar salvo con `DEV_LOGIN`). |
| `DEV_LOGIN` | Solo en local | Con `DEV_LOGIN=1` la API acepta el login de desarrollo (`POST /api/auth/dev`), que impersona a cualquier jugador sin Telegram: es el modo de probar en el navegador. **Nunca lo pongas en un servidor real.** |
| `QVAPAY_APP_ID` | Para cobrar con QvaPay | ID de tu App en QvaPay (panel → Mis Aplicaciones). |
| `QVAPAY_APP_SECRET` | Para cobrar con QvaPay | Secreto de esa App (se muestra una sola vez al crearla). Con él la API crea las facturas y **verifica la firma de los webhooks** de pago. Sin credenciales, en producción los depósitos por QvaPay se rechazan; en desarrollo se autoconfirman para poder probar. |
| `TON_DEPOSIT_ADDRESS` | Para depósitos cripto | Dirección TON **del operador** a la que los jugadores envían sus depósitos. Si queda vacía se usa una dirección de demostración y los depósitos no deben tratarse como reales. |

`DATABASE_URL`, `REDIS_URL` y `PORT` **no** van en el `.env` cuando se usa compose: el propio compose los fija apuntando a la red interna (`db:5432`, `redis:6379`).

### Ejemplo completo de `.env` (valores de ejemplo, cámbialos todos)

```dotenv
JWT_SECRET=9f2c1ab4e7d340f5a1c2b3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718
POSTGRES_PASSWORD=UnaClaveFuerte!2026
TELEGRAM_BOT_TOKEN=123456789:AAExxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
DEV_LOGIN=
QVAPAY_APP_ID=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
QVAPAY_APP_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TON_DEPOSIT_ADDRESS=UQxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

Para una **prueba local rápida** basta con rellenar `JWT_SECRET` y `POSTGRES_PASSWORD` y poner `DEV_LOGIN=1` (sin token de Telegram ni QvaPay): entras desde el navegador con el botón de desarrollo y los depósitos se autoconfirman.

### Paso 2: arranca

```bash
docker compose up --build
```

Al arrancar, la API aplica las migraciones pendientes y luego escucha. Si algo falta, compose se detiene con un mensaje que nombra la variable (`Define JWT_SECRET en un archivo .env…`): es el comportamiento buscado, no un error del proyecto.

### Problemas frecuentes

- **Cambiaste `POSTGRES_PASSWORD` y la API ya no conecta:** Postgres solo aplica la contraseña al crear el volumen la primera vez. O la cambias dentro de la BD (`docker compose exec db psql -U vice -c "ALTER USER vice PASSWORD 'la-nueva'"`) o recreas el volumen con `docker compose down -v` (**borra todos los datos**) y vuelves a arrancar.
- **La API sale con «JWT_SECRET no está definido»** al correrla sin compose con `NODE_ENV=production`: es el fail-fast de seguridad; define la variable en el entorno.
- **Puerto 8080 o 3000 ocupado:** cambia solo el número de la izquierda en el mapeo de puertos del servicio (`web` o `api`) en `docker-compose.yml`.
- **El `.env` nunca se sube al repo:** está en `.gitignore`. No lo fuerces: contiene las llaves de las sesiones y de los pagos.

## Reglas de economía implementadas

- Dos saldos sin conversión: **efectivo** (juego, nunca retirable) y **saldo retirable** (milli = $0.001), que solo nace de acciones con tope: puzzle $0.005, misiones $0.003 c/u, anuncio $0.001 (máx. 5/día) — y un **tope global de $0.020/día** aplicado en el servidor (`EconomyService.addEarned`).
- Los planes VIP se compran con el **saldo de depósitos** y nunca suben la ganancia en USDT.
- Depósitos: cripto (intención + dirección TON; en desarrollo se autoconfirma) y **QvaPay** (`create_invoice`; la confirmación real llega por el **webhook**, idempotente). El webhook verifica la firma HMAC-SHA256 de QvaPay (`x-qvapay-signature` sobre el cuerpo crudo, con `x-qvapay-timestamp` en ventana de ±300 s) contra `QVAPAY_APP_SECRET`; sin secreto configurado, en producción se rechaza.
- Retiros: quedan `REQUESTED` (el pago lo firma el operador en el lote semanal). Mínimos: cripto según plan ($5/$3/$1), QvaPay $1.
- La bolsa es ficticia: precios en servidor (paseo aleatorio) con **spread del 2 %**; sus ganancias son efectivo del juego, jamás saldo retirable.
- Todo movimiento de saldo pasa por el **ledger** (`LedgerEntry`) en la misma transacción que el cambio de saldo.

## Estado / pendientes conocidos

- Liga global por puntos (los grupos de ~30 llegan con escala).
- Al arrancar, la API aplica las migraciones versionadas (`prisma migrate deploy`); nada de `db push` en producción.
- Los bloqueantes de la auditoría (atomicidad, firma del webhook, secretos, migraciones y puertos del compose) están cerrados; quedan los puntos altos/medios no bloqueantes (validación con DTOs, rate limiting, CORS por lista blanca, rendimiento del frontend).
- Sin tests automatizados aún.
