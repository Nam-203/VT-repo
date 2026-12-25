# System Architecture

Tài liệu đặc tả kiến trúc kỹ thuật tổng thể của **Social Network Platform**, mở rộng trực tiếp từ repository `nestjs-micro-base` (Nx Monorepo).

---

## 1. Sơ đồ kiến trúc tổng thể

```mermaid
flowchart TB
    Internet["Internet (Web / Mobile Browser)"] --> Edge["CDN / WAF / NGINX Reverse Proxy (TLS)"]

    Edge --> Web["apps/web (Next.js App Router)"]
    Edge --> Admin["apps/admin (Next.js Admin Dashboard)"]
    Edge --> GW["apps/api-gateway (REST /api/v1, Swagger, Guards)"]
    Edge --> RT["apps/realtime-service (Socket.IO WSS)"]
    Edge --> LK["LiveKit SFU + Coturn (STUN/TURN)"]

    Web --> GW
    Web --> RT
    Web --> LK
    Admin --> GW

    GW -- "TCP RPC" --> AS["apps/auth-service (Auth, RBAC, Sessions)"]
    GW -- "TCP RPC" --> SS["apps/social-service (Profile, Social, Post, Reels, Feed, Moderation)"]
    GW -- "TCP RPC" --> RT

    AS --> PG["PostgreSQL (schemas: auth, social, realtime)"]
    SS --> PG
    RT --> PG

    SS --> MG["MongoDB (messages, notifications, audit_logs, watch_events)"]
    RT --> MG
    AS --> MG

    AS --> RD["Redis (Revocation, Cache, Sets, ZSET, Rate Limit, Adapter, BullMQ)"]
    SS --> RD
    RT --> RD
    WK["apps/worker-service (BullMQ Workers & Crons)"] --> RD

    AS -. "Domain Events" .-> KF["Apache Kafka"]
    SS -. "Domain Events" .-> KF
    RT -. "Domain Events" .-> KF
    KF -. "Consume" .-> RT
    KF -. "Consume" .-> WK
    KF -. "Consume" .-> SS

    SS --> S3["MinIO (local) / S3 or Cloudflare R2 (prod)"]
    WK --> S3
    WK --> PG
    WK --> MG
    WK --> Mail["Mailpit (local) / SMTP (prod)"]

    subgraph Obs["Observability"]
        OTEL["OpenTelemetry + Prometheus + Grafana + Sentry + Pino"]
    end
```

---

## 2. Phân vai từng ứng dụng (5 Backend + 2 Frontend)

| App | Giao thức / Port mặc định | Trách nhiệm chính | Dữ liệu sở hữu |
|---|---|---|---|
| `apps/api-gateway` | HTTP `3000` (`/api/v1`) | Điểm vào REST duy nhất: CORS allowlist, Helmet, CSRF, Rate limit (`ThrottlerGuard`), `JwtAuthGuard`, `PermissionsGuard`, ValidationPipe, Swagger (non-prod), BFF response aggregation, LiveKit webhook verification | Stateless (đọc Redis revocation `MGET`) |
| `apps/auth-service` *(đã có)* | TCP `3001` / Metrics `3101` | Đăng ký/Đăng nhập, Email OTP, Refresh Token Rotation + Family Reuse Detection, 2FA TOTP/PIN, Google OAuth, Passkeys/WebAuthn, Account Status (Ban/Suspend/Lock/Restore), RBAC (`Role`/`Permission`), Admin User API | Postgres `auth` schema; ghi `audit_logs` MongoDB |
| `apps/social-service` | TCP `3002` / Metrics `3102` | User Profile, Settings, Social Graph (Follow, Request, 2-way Block, Mute, Lists), Posts/Threads/Polls, Reels metadata, Feeds (Following/For You), SearchPort, Vietnamese Trending, Media presigned URL, Communities, Reports/Moderation/Appeals, `system_settings` | Postgres `social` schema; đọc/ghi MongoDB `video_watch_events`, `audit_logs` |
| `apps/realtime-service` | HTTP/WSS `3003` + TCP `3004` | Socket.IO Gateway (Redis Adapter), Presence, Typing, Direct & Group Messaging (Persist-Before-Deliver), LiveKit Call Control & Token issuing, Realtime Notifications delivery | Postgres `realtime` schema; MongoDB `messages`, `message_receipts`, `notifications`, `notification_delivery_logs` |
| `apps/worker-service` | Worker + Metrics `3105` | BullMQ workers: Email/OTP/Notification dispatch, Image pipeline (`sharp`, strip EXIF, WebP variants), **VideoAdapter** (FFmpeg → HLS 480p/720p/1080p + poster), Trending ZSET rollup, Scheduled posts, Expired token/data cleanup crons | Đọc/ghi qua services/repositories & MinIO/S3 |
| `apps/web` | HTTP `3100` (Next.js) | Ứng dụng người dùng cuối (Vietnamese-first, i18n `vi`/`en`, Mobile-first, Reels vertical player, DM, WebRTC Call UI) | TanStack Query + Zustand |
| `apps/admin` | HTTP `3200` (Next.js) | Bảng điều khiển quản trị tách biệt (Admin MVP sau Phase 2: Users, Ban/Suspend/Restore 0s revoke, RBAC, `system_settings`, Audit Logs; Phase 9: Reports/Appeals/Communities) | TanStack Query |

---

## 3. Cấu trúc 2 Repository tách biệt (BE & FE)

Tách hoàn toàn Backend (NestJS Nx) và Frontend (Next.js 16 workspace) thành 2 Git repository độc lập:

```text
# Repo 1: Backend (NestJS Nx Microservices)
nestjs-micro-base/
├── apps/
│   ├── api-gateway/        # [Existing] HTTP gateway (/api/v1/*)
│   ├── auth-service/       # [Existing] Auth, RBAC, Sessions, Account Status
│   ├── social-service/     # [New - Phase 1] Profiles, Social, Posts, Reels, Feed, Search, Moderation
│   ├── realtime-service/   # [New - Phase 1] Socket.IO, Messaging, Calls, Notifications
│   └── worker-service/     # [New - Phase 1] BullMQ workers (Media/FFmpeg, Email, Trending, Cleanup)
├── libs/
│   ├── common/             # [Existing] Core config, guards, interceptors, Redis, Mongo, Queue, Kafka, OTel
│   └── contracts/          # [New] Pure TS DTOs, enums, TCP patterns, Kafka events, Error codes
├── infrastructure/         # Postgres init.sql, LiveKit, Coturn, NGINX, monitoring
├── deployments/kubernetes/ # [Existing]
├── docs/                   # [Phase 0] Toàn bộ tài liệu kiến trúc
├── docker-compose.yml
├── nx.json
└── package.json

# Repo 2: Frontend (Standard Next.js 16 App Router)
social-network-fe/
└── src/
    ├── app/                # User routes (/, /home, /reels, ...) + /admin/* (layout & RBAC riêng)
    ├── components/ui/      # Modern Editorial Minimal components
    ├── lib/                # api-client.ts (HttpOnly cookie + CSRF), cn.ts
    ├── providers/          # TanStack Query v5
    ├── styles/tokens.css   # Light/Dark CSS variables
    └── types/contracts.ts  # Enums, error codes, default public settings
```

> **Quy tắc phụ thuộc:**
> - Backend `apps/*` chỉ import từ `libs/*`; **cấm** import chéo trực tiếp giữa các `apps/*`.
> - Không cài bất kỳ dependency React/Next.js/Tailwind nào trong repo backend `nestjs-micro-base`.

---

## 4. Giao tiếp liên service & Xử lý bất đồng bộ

### 4.1. TCP Request-Response (qua `ClientService` trong `libs/common`)
Dùng cho thao tác đồng bộ từ `api-gateway` xuống microservice (có timeout & circuit-break/error mapping chuẩn):
- `AUTH_SERVICE`: `auth.*`, `user.*`, `role.*`, `permission.*`, `admin.users.*`, `session.*`
- `SOCIAL_SERVICE`: `profile.*`, `social.*`, `post.*`, `reel.*`, `feed.*`, `search.*`, `trending.*`, `media.*`, `community.*`, `report.*`, `settings.*`
- `REALTIME_SERVICE`: `conversation.*`, `message.*`, `call.*`, `notification.*`

### 4.2. Apache Kafka (Domain Events — At-least-once, Idempotent consumers)
Giữ `KafkaClientModule` từ `nestjs-micro-base`. Mọi event có envelope `{ eventId, eventType, version, occurredAt, correlationId, payload }`:

| Topic | Producer | Consumers | Mục đích |
|---|---|---|---|
| `auth.events` | `auth-service` | `social-service`, `realtime-service`, `worker-service` | `user.registered`, `user.verified`, `user.banned`, `user.suspended`, `user.restored`, `user.deleted` (ngắt socket, ẩn nội dung, gửi email) |
| `social.events` | `social-service` | `realtime-service`, `worker-service` | `user.followed`, `follow.requested`, `user.blocked`, `user.unblocked`, `post.created`, `post.liked`, `post.replied`, `post.reposted`, `post.quoted`, `post.mentioned`, `reel.published` |
| `media.events` | `worker-service` | `social-service`, `realtime-service` | `media.ready`, `media.failed` (thông báo author & mở khóa đăng bài) |
| `chat.events` | `realtime-service` | `worker-service` | `message.created` (gửi push nếu người nhận offline), `call.missed` |
| `moderation.events` | `social-service` | `auth-service`, `realtime-service`, `worker-service` | `report.created`, `moderation.action_applied`, `appeal.resolved` |

> **Outbox Pattern:** Các event quan trọng (như `user.banned`, `user.blocked`, `post.created`) được ghi vào bảng `social.outbox_events` (hoặc `auth.outbox_events`) trong cùng DB transaction rồi relay sang Kafka bởi `worker-service` để đảm bảo không mất event khi Kafka gián đoạn.

### 4.3. BullMQ Queues (Redis)
Tất cả job có `attempts: 3`, exponential backoff (`2s → 8s → 32s`), `removeOnComplete`, dead-letter queue (`*-dlq`) và `jobId` idempotent:

| Queue | Concurrency gợi ý | Nhiệm vụ |
|---|---:|---|
| `mail` | 10 | Gửi email OTP, reset mật khẩu, thông báo ban/khôi phục |
| `media-image` | 4 | Verify magic bytes, strip EXIF, resize + convert WebP (`thumb`, `medium`, `original`) |
| `media-video` | 2 | **VideoAdapter**: FFmpeg transcode HLS `480p`/`720p`/`1080p` + poster WebP |
| `notifications` | 10 | Deduplicate & ghi MongoDB `notifications`, gửi Web Push nếu offline |
| `trending` | 1 (cron 5p) | Tổng hợp hashtag & Reels watch score vào Redis ZSET theo cửa sổ `1h/6h/24h` |
| `scheduled-posts` | 2 (cron 1p) | Xuất bản bài viết/Reels hẹn giờ (Phase 11) |
| `cleanup` | 1 (cron 3h sáng) | Dọn expired tokens, orphaned PENDING media > 24h, tài khoản quá hạn `PENDING_DELETE` |

---

## 5. Kiến trúc Port & Adapter (Tránh Vendor Lock-in)

1. **`VideoAdapter` (`apps/worker-service` & `apps/social-service`):**
   - Interface: `prepareUpload()`, `transcode(assetId, sourceKey)`, `getPlaybackUrl(asset)`, `deleteAsset(asset)`.
   - `FfmpegHlsVideoAdapter` *(MVP/Local)*: FFmpeg transcode sang HLS adaptive (`master.m3u8` + `480p/720p/1080p` segments + `poster.webp`) lưu trên MinIO/S3.
   - `CloudflareStreamAdapter` / `MuxVideoAdapter` *(Production option)*: Chuyển đổi qua env `VIDEO_ADAPTER=cloudflare_stream` không đổi business logic.
2. **`SearchPort` (`apps/social-service`):**
   - Interface: `searchUsers()`, `searchPosts()`, `searchReels()`, `searchHashtags()`, `searchCommunities()`.
   - `PostgresUnaccentSearchAdapter` *(MVP)*: PostgreSQL FTS + `unaccent` + `pg_trgm` GIN index.
   - `MeilisearchAdapter` / `OpenSearchAdapter` *(Scale)*: Đổi qua env `SEARCH_ADAPTER`.
3. **`AIProviderPort` (`apps/social-service` / `worker-service`, Phase 11):**
   - Interface: `rewrite()`, `translate()`, `summarizeThread()`, `suggestHashtags()`, `describeImage()`.
   - `GeminiAIProvider` *(Default)*: Hoán đổi được sang OpenAI hoặc model self-hosted.

---

## 6. Kiến trúc Frontend (`apps/web` & `apps/admin`)

- **Next.js App Router:**
  - **Server Components (RSC):** Landing, SEO metadata cho `/[username]`, `/post/[id]`, `/reels/[id]`, tải cấu hình `system_settings` công khai.
  - **Client Components:** Feed tương tác, `PostComposer`, `ReelsPlayer` (`hls.js`), Chat (`socket.io-client`), Call (`livekit-client`), Forms (`react-hook-form` + `zod`).
- **Quản lý State:**
  - **TanStack Query v5:** Server state (feeds, profile, comments, notifications, conversations, admin tables), cursor infinite queries, optimistic mutations + rollback.
  - **Zustand:** Client UI state nhẹ (composer draft, active call overlay state, theme/sidebar toggle, socket connection status).
- **Bảo mật Frontend:**
  - Không lưu JWT/refresh token trong `localStorage` hoặc `sessionStorage`.
  - Mọi request mutation đính kèm `credentials: 'include'` (HttpOnly cookie) và header `X-CSRF-Token`.
  - Proxy API `/api/v1/*` qua Next.js rewrites hoặc cùng root domain (`api.domain.vn` + `domain.vn`, cookie `SameSite=Lax`, `Secure`, `HttpOnly`).
