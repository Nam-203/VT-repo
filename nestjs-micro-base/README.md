# NestJS Microservices Production Base (Nx)

Reusable, production-hardened **NestJS + Nx Microservices** starter template with complete **Auth**, **RBAC**, **Redis Instant Revocation**, **Kafka**, **BloomFilter**, **Docker**, **Kubernetes**, and **GitHub Actions CI/CD**.

## What's Included

- **Auth (Production-Grade)** (`apps/auth-service` + `libs/common`):
  - Register, Email OTP Activation, Login, Forgot/Reset Password, 3-Step Change Password
  - 2FA (`APP` TOTP QR code + `PIN` bcrypt hash) with single-use Redis `challengeId`
  - Multi-device session management (`logout` current, `logout-by-device`, `logout-all-devices`, active devices list)
  - **Atomic Refresh Token Rotation** in DB transaction (`affected === 1`) with SHA-256 hashed indexed storage
  - **Per-family Reuse Detection** (`familyId`) & **Instant Access Token Revocation** (0s delay via Redis `MGET`)
  - Strict JWT validation (`HS256`, `type: 'access' | 'refresh'`, `issuer`, `audience`, `jti`, HttpOnly cookies)
  - Redis verification attempt rate limiter (429) & daily 3 AM cron cleanup of expired/stale tokens
- **RBAC & Security** (`apps/api-gateway`):
  - `User`, `Role`, `Permission` CRUD + `JwtAuthGuard`, `PermissionsGuard`, `OwnershipGuard`, `@Public()`, `@CurrentUser()`
  - `helmet`, `trust proxy`, `CORS_ORIGINS` allowlist, global `ThrottlerGuard`, `enableShutdownHooks()`, Swagger disabled in production
- **Infrastructure & Observability**:
  - TypeORM + PostgreSQL (migrations-ready, `synchronize: false`), Redis, Kafka, Pino logging, Prometheus metrics, OpenTelemetry, `/api/health/liveness` & `/api/health/readiness`
- **DevEx & Deployment**:
  - `docker-compose.yml` (PostgreSQL, Redis, Zookeeper, Kafka, **Mailpit** UI at `http://localhost:8025`)
  - Non-root multi-stage `Dockerfile` with `exec` PID-1 `SIGTERM` support
  - `deployments/kubernetes/` manifests + GitHub Actions CI (`ci.yml`) & KinD smoke test (`k8s-smoke-test.yml`)

## Quick Start

```bash
# 1. Copy environment variables
cp .env.example .env.development

# 2. Start local infrastructure (Postgres, Redis, Kafka, Mailpit)
docker compose up -d

# 3. Install dependencies
npm install

# 4. Build shared library & run migrations / seed
npm run build:common
npm run migration:run
npm run seed

# 5. Start API Gateway & Auth Service
npm run start:all
```

- API Gateway: `http://localhost:3000/api`
- Swagger (non-production only): `http://localhost:3000/api-docs`
- Mailpit inbox (local OTP/2FA emails): `http://localhost:8025`

## Adding a New Microservice

1. Generate a new NestJS app under `apps/<service-name>` via Nx (`npx nx g @nx/nest:app apps/<service-name>`).
2. Add its TCP client in `libs/common/src/lib/microservice-client/microservice-client.service.ts` and route prefix in `apps/api-gateway`.
3. Add the service name to `SERVICES` and Docker matrix in `.github/workflows/ci.yml`, plus its K8s manifest under `deployments/kubernetes/apps/<service-name>/`.
