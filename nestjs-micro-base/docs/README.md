# Social Network Platform — Phase 0 Documentation Suite

**Ngày lập:** 21/12/2026  
**Tên kỹ thuật tạm thời:** `Social Network Platform`  
**Định hướng:** Mạng xã hội Microblogging & Short-Form Video (Reels), Vietnamese-first, thiết kế nhận diện riêng (Modern Editorial Minimal).  
**Nền tảng codebase:** Mở rộng trực tiếp từ repository `nestjs-micro-base` (Nx Monorepo).

> **Trạng thái hiện tại:** Phase 0 (Product Discovery & Architecture) — Tài liệu sẵn sàng review để bước sang Phase 1 (Project Foundation), Phase 2 (Auth + Profile + Admin MVP) và Phase 3 (Social Graph).

---

## 1. Mục lục tài liệu

| # | Tài liệu | Nội dung chính |
|---|---|---|
| 1 | [product/prd.md](./product/prd.md) | Tầm nhìn, personas, ma trận tính năng (MVP → Differentiators → Advanced), đặc tả nghiệp vụ chi tiết (kèm Short-Form Video/Reels & Admin Dashboard), bảng `system_settings` và mục tiêu hiệu năng/bảo mật. |
| 2 | [product/user-journeys-and-sitemap.md](./product/user-journeys-and-sitemap.md) | 6 User Journey (Mermaid sequence/flow diagrams) và Sitemap đầy đủ cho `apps/web` (28+ màn hình) & `apps/admin` (9 màn hình). |
| 3 | [product/design-system.md](./product/design-system.md) | Định hướng **Modern Editorial Minimal**, design tokens Light/Dark mode (`Be Vietnam Pro` + `Inter`), responsive layout 3 cột / mobile bottom nav, kiến trúc component `libs/ui`, specs skeleton/empty/error & optimistic UI. |
| 4 | [architecture/system-architecture.md](./architecture/system-architecture.md) | Kiến trúc Hybrid Microservices (5 backend + 2 frontend apps), cấu trúc Nx workspace, giao tiếp TCP/Kafka/BullMQ, port/adapter (`VideoAdapter`, `SearchPort`, `AIProviderPort`), kiến trúc frontend Next.js. |
| 5 | [database/erd.md](./database/erd.md) | Thiết kế Polyglot Persistence: ERD PostgreSQL (3 schemas `auth`, `social`, `realtime`, kế thừa trực tiếp entity `nestjs-micro-base`), MongoDB collections + TTL indexes, Redis keyspace, chiến lược index & Vietnamese FTS (`unaccent` + `pg_trgm`). |
| 6 | [decisions/adr-001-technical-decisions.md](./decisions/adr-001-technical-decisions.md) | Architectural Decision Records (ADR-001 → ADR-010): bối cảnh, quyết định đã chốt, phương án bị loại bỏ và lộ trình scale. |
| 7 | [api/rest-api-contract.md](./api/rest-api-contract.md) | Chuẩn REST `/api/v1` (aligned với `ApiResponseInterceptor`), cursor pagination, CSRF, Idempotency-Key, mã lỗi chuẩn và đặc tả endpoints cho tất cả domain kể cả Reels & Admin MVP. |
| 8 | [api/websocket-and-webrtc-contract.md](./api/websocket-and-webrtc-contract.md) | Hợp đồng sự kiện Socket.IO (Client↔Server TypeScript payloads), xác thực/phân quyền room, gap-sync sau reconnect, kiến trúc LiveKit SFU & Coturn, call state machine và webhook verification. |
| 9 | [security/threat-model.md](./security/threat-model.md) | Đối chiếu OWASP ASVS Level 2, ma trận STRIDE trên 9 domain, redaction list cho Pino logger, baseline CSP/CORS/CSRF/headers và kế hoạch security testing trong CI/CD. |

---

## 2. Tóm tắt các quyết định kiến trúc đã chốt

1. **Topology — 2 Repository tách biệt (Backend & Frontend):**
   - **Backend repo (`nestjs-micro-base`):** Nx Monorepo thuần NestJS với **5 backend apps:** `api-gateway`, `auth-service` *(đã có, nâng cấp)*, `social-service`, `realtime-service`, `worker-service` + shared libs `libs/common`, `libs/contracts`.
   - **Frontend repo (`social-network-fe`):** Ứng dụng **Next.js 16** App Router chuẩn (cấu trúc phẳng `src/`, không lồng workspace), bao gồm trang người dùng (`/`, `/home`, `/reels`, ...) và khu vực quản trị `/admin/*` tách layout & bảo vệ bởi RBAC.
2. **Runtime & Async:**
   - **Express 5** + nâng cấp **NestJS** lên bản stable mới nhất tương thích trong Phase 1 (kiểm tra tương thích Nx/TypeORM/Passport trước khi nâng; không dùng beta/canary).
   - **BullMQ (Redis)** cho background jobs (media processing, email, push, trending aggregation, cleanup).
   - **Kafka** cho domain events liên service (giữ sẵn từ `nestjs-micro-base`).
   - **npm workspaces** + Nx.
3. **Polyglot Persistence:**
   - **PostgreSQL** (1 instance ở MVP, tách logic 3 schema `auth`, `social`, `realtime`): dữ liệu ACID cần join/unique constraint chặt chẽ.
   - **MongoDB** (Mongoose): dữ liệu write-heavy / schema linh hoạt (`messages`, `message_receipts`, `notifications`, `notification_delivery_logs`, `audit_logs`, `video_watch_events` có TTL).
   - **Redis**: Instant JWT/Session/Family revocation (`MGET`), Hot Feed/Counter cache, Block/Mute sets, Vietnamese Trending ZSETs, Presence, Typing, Socket.IO Adapter, BullMQ, Rate limiting, Call ringing TTL.
4. **Auth & Security (mục tiêu OWASP ASVS Level 2):**
   - Giữ cơ chế JWT HttpOnly Cookie + Atomic Refresh Token Rotation + Family Reuse Detection + Redis Instant Revocation (0s delay) của `nestjs-micro-base`.
   - Bổ sung CSRF protection, chuyển password hashing sang **Argon2id** (tương thích ngược xác thực bcrypt cũ), Account Status (`ACTIVE`, `PENDING_VERIFY`, `SUSPENDED`, `BANNED`, `LOCKED_TEMP`, `PENDING_DELETE`, `DELETED`), Google OAuth (Phase 2), Passkeys/WebAuthn (cuối Phase 2 / Phase 10).
5. **Search tiếng Việt & Trending:** PostgreSQL FTS + `unaccent` + `pg_trgm` (GIN index) cho User/Post/Hashtag/Community và MongoDB text index cho Chat ở MVP sau lớp `SearchPort` (sẵn sàng chuyển sang Meilisearch/OpenSearch khi scale).
6. **Media & Short-Form Video (Reels):** Presigned upload URL tới MinIO/S3 + `VideoAdapter` (local/MVP transcode FFmpeg → HLS adaptive 480p/720p/1080p + poster thumbnail trong `worker-service`; production chuyển Cloudflare Stream/Mux qua config). Tab **Reels** vuốt dọc scroll-snap + `hls.js` + preload video kế tiếp + tracking watch-time.
7. **Design System:** **Modern Editorial Minimal** — Warm White (`#FAFAFA`/`#FFFFFF`) / Deep Slate (`#0B0F19`/`#111827`), Primary Cobalt Indigo (`#2563EB`), Secondary Teal (`#0D9488`), font `Be Vietnam Pro` + `Inter`.
8. **Admin Dashboard MVP:** Đưa lên ngay sau Phase 2 (quản lý user, ban/suspend/restore kèm Redis revoke 0s, RBAC, audit logs, runtime `system_settings`); mở rộng hàng đợi báo cáo/moderation/appeals khi triển khai Post, Community và Chat.

---

## 3. Lộ trình triển khai điều chỉnh (Roadmap)

| Phase | Tên giai đoạn | Phạm vi chính | Mục tiêu tiến độ |
|---|---|---|---|
| **Phase 0** | Product Discovery & Architecture | Toàn bộ 9 tài liệu chuẩn + index trong `docs/` | **Hoàn thành (hôm nay)** |
| **Phase 1** | Project Foundation | Nâng NestJS stable, cấu hình multi-schema Postgres + MongoDB + Redis + MinIO + Kafka trong Docker Compose, tạo khung `social-service`, `realtime-service`, `worker-service`, `apps/web`, `apps/admin`, `libs/contracts`, `libs/ui`, CI baseline | **Hôm nay** |
| **Phase 2** | Auth, Profile & **Admin MVP** | Hardening `auth-service` (Argon2id + bcrypt fallback, CSRF, Account Status, Google OAuth, UserProfile/Settings), UI Auth/Onboarding/Profile trên `apps/web`, **Admin MVP** (Users, Ban/Suspend/Restore 0s revoke, RBAC, Audit Logs, `system_settings`) trên `apps/admin` | **Hôm nay** |
| **Phase 3** | Social Graph | Follow/Unfollow, Follow Requests (private account), 2-way Block (backend-enforced + Redis hot sets), Mute, Remove follower, Followers/Following lists, Suggestions, Mutual followers + UI đầy đủ trên `apps/web` | **Hôm nay** |
| **Phase 4** | Posts, Threads, Polls & Feeds | CRUD Post, Reply/Thread, Like/Repost/Quote/Bookmark, Mention/Hashtag, Poll, Content Warning, Following Feed & For You Feed (weighted ranking), Optimistic UI + Rollback | Tiếp theo |
| **Phase 5** | Media, **Reels (Short-Form Video)** & Search | Presigned S3/MinIO upload, Sharp image pipeline, `VideoAdapter` (FFmpeg HLS 480p/720p/1080p), Reels feed vuốt dọc + `video_watch_events`, PostgreSQL `unaccent`/`pg_trgm` SearchPort, Vietnamese Trending | Tiếp theo |
| **Phase 6** | Notifications & Realtime | MongoDB notifications, `realtime-service` Socket.IO + Redis Adapter, Presence, Realtime notifications, Unread counter | Tiếp theo |
| **Phase 7** | Direct & Group Messaging | PostgreSQL conversations/members + MongoDB messages/receipts, Persist-before-deliver, Typing, Read receipts, Reactions, Reply/Edit/Delete/Recall, Attachments, Gap-sync khi reconnect | Tiếp theo |
| **Phase 8** | WebRTC Calls (LiveKit SFU) | LiveKit self-hosted + Coturn, 1:1 Voice/Video & Group Call (tối đa 8), Screen share, Call history, Webhook verification | Tiếp theo |
| **Phase 9** | Communities & Full Moderation | Communities (Public/Private, roles, rules, posts), Report User/Post/Message/Community, Full Moderation Queue & Appeals trên `apps/admin` | Tiếp theo |
| **Phase 10** | Security & Production Hardening | Passkeys/WebAuthn hoàn thiện, rà soát OWASP ASVS L2, IDOR/BOLA/WS/WebRTC pentest, Load test, Backup/Restore, Grafana/Prometheus/Sentry alerts, Production deploy | Tiếp theo |
| **Phase 11** | Advanced Features | `AIProviderPort` (Gemini default: rewrite, dịch Việt–Anh, tóm tắt thread, gợi ý hashtag, alt-text ảnh), Custom Feeds, Creator Analytics, Scheduled Posts, PWA Push, E2EE messaging | Tương lai |

> **Nguyên tắc nghiệm thu:** Không chuyển phase khi phase hiện tại chưa pass lint, typecheck, unit/integration tests, build và Definition of Done (xem [product/prd.md](./product/prd.md)).
