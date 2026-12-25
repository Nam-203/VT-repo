# Vòng Tròn — Social Network Platform (`VT-repo`)

> **Source-Available Showcase Only — All Rights Reserved.**  
> This repository is published strictly for portfolio showcase, architecture review, and code reading. Runtime environment files, container/Kubernetes manifests, and database bootstrap scripts (migrations/seeds/data-source) are intentionally excluded.

## Repository Structure

| Directory | Stack | Highlights |
|---|---|---|
| `nestjs-micro-base/` | NestJS 12 · Nx Monorepo · TypeScript | `api-gateway`, `auth-service`, `social-service`, `realtime-service`, `worker-service`, `libs/common`, `libs/contracts` |
| `social-network-fe/` | Next.js 16 (App Router) · React · TypeScript | Tailwind CSS, Redux Toolkit, TanStack Query, Axios Single-Flight + Cross-Tab Refresh Lock, Socket.IO Client, LiveKit Client SDK |

## Key Architecture & Features

- **Backend (`nestjs-micro-base/`)**
  - Authentication & Security: JWT HttpOnly cookie rotation + Refresh Token Reuse Detection, Argon2id, TOTP/PIN 2FA + recovery codes, WebAuthn/Passkeys, Double-Submit CSRF Guard (`timingSafeEqual`), Redis-backed RBAC permission cache & instant session revocation.
  - Core Social Platform: Profiles, Follow/Block/Mute graph (Redis block cache), Posts/Threads, Reels 9:16 video streaming (range streaming + HMAC-signed private chat media), Vietnamese search & trending.
  - Realtime & Communications: Socket.IO gateway (Redis adapter), direct/group chat, presence & typing indicators, notifications, LiveKit WebRTC audio/video calls with rate limiting.
  - Operations: Communities moderation, reports & appeals workflow, Admin Console APIs, immutable MongoDB Audit Logs, Kafka & BullMQ pipelines, OpenTelemetry & Prometheus metrics.
- **Frontend (`social-network-fe/`)**
  - Next.js 16 App Router with `src/proxy.ts` (CSP, correlation ID, CSRF cookie bootstrap, route guards) and `server-only` SSR helpers.
  - Single-flight + cross-tab token refresh (`navigator.locks` + `BroadcastChannel`), Zod + React Hook Form custom wrappers, isolated Admin Console with 2FA gate.
  - Realtime Socket.IO cache patching, Reels vertical snap scroll, lazy-loaded LiveKit call overlay, dark/light theme.

## License

Copyright (c) 2026 Nam-203. **All Rights Reserved.**  
See [`LICENSE`](./LICENSE) for full terms. You may **not** copy, modify, deploy, host, execute, or redistribute this software without prior written permission.
