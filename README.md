# Sentinel Gateway

A containerized Node.js/Express API Gateway sitting in front of two MongoDB-backed microservices (`users-service` and `orders-service`), built with Redis rate limiting, a custom Circuit Breaker, and Docker Compose orchestration.

---

## Architecture

Every incoming client request enters through the API Gateway on port `3000`:

1. **Health Check (`GET /health`)** — Bypasses rate limiting and immediately returns `200 OK` (`{ "service": "api-gateway", "health": "UP" }`).
2. **Rate Limiter (`app.use("/api", rateLimiter)`)** — Checks a shared per-IP Redis counter (`10` requests / `60s`) and rejects bursts with `429 Too Many Requests` (`X-RateLimit-*` and `Retry-After` headers included). Falls back cleanly (fails open) if Redis is unavailable.
3. **Dynamic Proxy & Circuit Breaker (`GET /api/:service`)** — Resolves the target service URL and its dedicated `circuitBreaker` instance:
   - **`CLOSED`** → Forwards the request to the downstream service.
   - **`OPEN`** (`15s` cooldown after `3` failures) → Fails fast with `503 Service Unavailable` without calling the backend.
   - **`HALF-OPEN`** (after `15s`) → Allows `1` probe request through while blocking concurrent callers with `503`.
4. **Axios Proxy (`timeout: 2000ms`)** — Maps downstream outcomes to circuit breaker state:
   - **`2xx` / `4xx`** → `recordSuccess()` (resets failures / closes breaker).
   - **`5xx`** → `recordFailure()` and forwards the upstream status code.
   - **Timeout (`ECONNABORTED` / `ETIMEDOUT`)** → `recordFailure()` → `504 Gateway Timeout`.
   - **Connection refused / service down** → `recordFailure()` → `502 Bad Gateway`.

---

## Tech Stack

- **Runtime & Framework**: Node.js 22 (ESM) & Express 5
- **Database**: MongoDB (Mongoose 9)
- **Caching / Rate Limiting**: Redis 6 client (Upstash Redis over TLS)
- **HTTP Client**: Axios
- **Containerization**: Docker (`node:22-alpine`) & Docker Compose

---

## Project Structure

```text
sentinal-gateway/
├── src/
│   ├── db/
│   │   ├── connection.js        # MongoDB connection helper
│   │   └── seed.js              # Database seed script
│   ├── gateway/
│   │   ├── circuitBreaker.js    # Custom CLOSED -> OPEN -> HALF-OPEN state machine
│   │   ├── ratelimeter.js       # Redis-backed per-IP rate limiter
│   │   ├── redis.js             # Upstash Redis client setup
│   │   └── server.js            # Main Express gateway & dynamic proxy route
│   ├── models/
│   │   ├── Order.js             # Order Mongoose schema
│   │   └── User.js              # User Mongoose schema
│   └── services/
│       ├── order-services.js    # Orders microservice (:4002)
│       └── user-services.js     # Users microservice (:4001)
├── .dockerignore
├── .env                         # Local secrets (do not commit)
├── .gitignore
├── docker-compose.yml
├── Dockerfile
├── package-lock.json
├── package.json
└── README.md
```

---

## Prerequisites

- **Docker Desktop** (with Docker Compose v2+)
- **Node.js 22+** (optional, only if running services locally without Docker)
- An **Upstash Redis** instance (or any reachable Redis URL)
- A **MongoDB** URI (MongoDB Atlas or remote instance recommended when running in Docker)

---

## Environment Variables

Create a `.env` file in the project root (never commit this file):

```env
REDIS_URL=rediss://default:<password>@<host>:<port>
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>/<dbname>
```

> **Note:** When running via Docker Compose, `USERS_SERVICE_URL` and `ORDERS_SERVICE_URL` are automatically injected as Docker DNS hostnames (`http://users-service:4001` and `http://orders-service:4002`). Local runs fall back to `http://localhost:4001` and `http://localhost:4002`.

---

## Running with Docker (Recommended)

From the project root:

```bash
docker compose up --build
```

This builds a single `node:22-alpine` image and launches three containers on a shared Compose network:

| Service Container | Port | Startup Command |
| :--- | :--- | :--- |
| `gateway` | `3000` | `node src/gateway/server.js` |
| `users-service` | `4001` | `node src/services/user-services.js` |
| `orders-service` | `4002` | `node src/services/order-services.js` |

To stop and remove the containers:

```bash
docker compose down
```

---

## Running Locally (Without Docker)

Install dependencies first (`npm install`), optionally seed the database (`node src/db/seed.js`), then open three terminals from the project root:

```bash
# Terminal 1 - Users service
node src/services/user-services.js

# Terminal 2 - Orders service
node src/services/order-services.js

# Terminal 3 - API Gateway
node src/gateway/server.js
```

---

## API Endpoints (via Gateway)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Gateway health check (`200 UP`, bypasses rate limiter) |
| `GET` | `/api/users?role=Admin` | Proxies to `users-service` (`:4001`) |
| `GET` | `/api/orders?status=PENDING` | Proxies to `orders-service` (`:4002`) |

---

## Verifying Resilience

### Rate Limiting
Send more than `10` requests within `60` seconds to any `/api/*` endpoint. Requests past the limit return `429 Too Many Requests`, while `/health` remains accessible.

### Circuit Breaker & Service Isolation
1. Stop only the Orders container:
   ```bash
   docker compose stop orders-service
   ```
2. Hit `http://localhost:3000/api/orders?status=PENDING` 4 times:
   - Requests **1–3** return `502 Bad Gateway` (tripping the breaker: `CLOSED -> OPEN`).
   - Request **4+** fails fast with `503 Service Unavailable`.
3. Hit `http://localhost:3000/api/users?role=Admin` — it continues returning `200 OK` (isolated breaker per service).
4. Restart the Orders container, wait `15` seconds, and hit `/api/orders?status=PENDING`:
   ```bash
   docker compose start orders-service
   ```
   The breaker transitions `OPEN -> HALF-OPEN -> CLOSED` and the endpoint returns `200 OK`.

---

## Future Improvements

- Extend `app.get("/api/:service")` to support `POST`/`PUT`/`DELETE` and nested routes (e.g., `/api/orders/:id`).
- Split `package.json` and `Dockerfile` per service for smaller production images.
- Add structured logging and Prometheus/Grafana metrics.
