Sentinel GatewayA containerized Node.js/Express API Gateway sitting in front of two MongoDB-backed microservices (users-service and orders-service), built with Redis rate limiting, a custom Circuit Breaker, and Docker Compose orchestration.ArchitectureEvery incoming client request enters through the API Gateway on port 3000:GET /health bypasses rate limiting and immediately returns 200 UP for health checks.Rate Limiter (app.use("/api", rateLimiter)) checks a shared per-IP Redis counter (10 requests / 60s) and rejects floods with 429 Too Many Requests.Dynamic Proxy & Circuit Breaker (app.get("/api/:service")) resolves the target service URL and its dedicated CircuitBreaker instance:CLOSED → forwards request to the downstream service.OPEN (15s cooldown after 3 failures) → fails fast with 503 Service Unavailable without touching the backend.HALF_OPEN (after 15s) → allows 1 probe request through while blocking concurrent callers with 503.Axios Proxy (timeout: 2000ms) maps downstream outcomes to breaker state:2xx / 4xx → records success (resets failures / closes breaker).5xx → records failure and forwards status.Timeout (ECONNABORTED / ETIMEDOUT) → records failure → 504 Gateway Timeout.Connection refused / service down → records failure → 502 Bad Gateway.Tech StackRuntime: Node.js 22 (ESM) & Express 5Database: MongoDB (Mongoose 9)Caching / Rate Limiting: Redis 6 (Upstash Redis)HTTP Client: AxiosContainerization: Docker & Docker ComposeProject Structuresentinal-gateway/
├── src/
│   ├── db/
│   │   ├── connection.js        # MongoDB connection helper
│   │   └── seed.js              # Database seed script
│   ├── gateway/
│   │   ├── circuitBreaker.js    # Custom CLOSED -> OPEN -> HALF_OPEN state machine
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
├── .env                         # Local secrets (gitignored)
├── docker-compose.yml
├── Dockerfile
└── package.json
PrerequisitesDocker Desktop (with Docker Compose v2/v5+)Node.js 22+ (optional, only if running services locally without Docker)An Upstash Redis instance (or any reachable Redis URI)A MongoDB URI (MongoDB Atlas or remote instance recommended when running in Docker)Environment VariablesCreate a .env file in the project root (never commit this file):REDIS_URI=rediss://default:<password>@<host>:<port>
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>/<dbname>
Note: When running via Docker Compose, USERS_SERVICE_URL and ORDERS_SERVICE_URL are automatically injected as Docker DNS hostnames (http://users-service:4001 and http://orders-service:4002). Local runs fall back to http://localhost:4001 and http://localhost:4002.Running with Docker (Recommended)From the project root:docker compose up --build
This builds a single shared node:22-alpine image and launches three isolated containers on a shared Compose network:Service ContainerPortStartup Commandgateway3000node src/gateway/server.jsusers-service4001node src/services/user-services.jsorders-service4002node src/services/order-services.jsTo stop and remove the containers:docker compose down
Running Locally (Without Docker)Open three terminals from the project root and run:# Terminal 1 - Users service
node src/services/user-services.js

# Terminal 2 - Orders service
node src/services/order-services.js

# Terminal 3 - API Gateway
node src/gateway/server.js
API Endpoints (via Gateway)MethodEndpointDescriptionGET/healthGateway health check (200 UP, bypasses rate limiter)GET/api/users?role=AdminProxies to users-service (:4001)GET/api/orders?status=PENDINGProxies to orders-service (:4002)Verifying ResilienceRate LimitingSend more than 10 requests within 60 seconds to any /api/* endpoint. Requests past the limit return 429 Too Many Requests, while /health stays accessible.Circuit Breaker & Service IsolationStop only the Orders container:docker compose stop orders-service
Hit http://localhost:3000/api/orders?status=PENDING 4 times:Requests 1–3 return 502 Bad Gateway (tripping the breaker: CLOSED -> OPEN).Request 4+ fails fast with 503 Service Unavailable.Hit http://localhost:3000/api/users?role=Admin — it continues returning 200 OK (isolated breaker per service).Restart the Orders container, wait 15 seconds, and hit /api/orders?status=PENDING:docker compose start orders-service
Gateway logs transition OPEN -> HALF_OPEN -> CLOSED and the endpoint returns 200 OK.Future ImprovementsExtend app.get("/api/:service") to support POST/PUT/DELETE and nested routes (e.g., /api/orders/:id).Split package.json and Dockerfile per service for smaller production images.Add structured logging and Prometheus/Grafana metrics.