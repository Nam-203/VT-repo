# User Journeys & Sitemap

Tài liệu mô tả các luồng người dùng cốt lõi và sơ đồ toàn bộ màn hình của `apps/web` và `apps/admin`.

---

## 1. Các User Journey cốt lõi

### Journey 1 — Đăng ký, Xác minh Email OTP / Google OAuth & Onboarding

```mermaid
sequenceDiagram
    actor U as "User (Web)"
    participant GW as "api-gateway"
    participant AS as "auth-service"
    participant SS as "social-service"
    participant WK as "worker-service"

    alt "Email & Password"
        U->>GW: "POST /api/v1/auth/register"
        GW->>AS: "TCP auth.register"
        AS->>AS: "Hash Argon2id + tao User (PENDING_VERIFY)"
        AS-->>WK: "BullMQ / Kafka: send OTP email"
        AS-->>GW: "201 Created"
        U->>GW: "POST /api/v1/auth/email/verify (OTP)"
        GW->>AS: "Verify OTP (rate limited Redis)"
        AS->>AS: "User -> ACTIVE + phat JWT HttpOnly cookies"
    else "Google OAuth"
        U->>GW: "GET /api/v1/auth/google -> callback"
        GW->>AS: "Verify Google ID Token"
        AS->>AS: "Tao/link User ACTIVE + phat cookies"
    end
    GW-->>U: "Set HttpOnly Cookies + CSRF token"
    U->>GW: "PATCH /api/v1/users/me (chon @username, avatar, so thich)"
    GW->>SS: "TCP profile.onboarding"
    SS-->>U: "Chuyen vao /home (For You / Following)"
```

---

### Journey 2 — Follow tài khoản Private & Block 2 chiều

```mermaid
flowchart TD
    A["User A mo /@userB"] --> B{"Co quan he block 2 chieu?"}
    B -- "Co" --> C["An noi dung + bao trang thai chan"]
    B -- "Khong" --> D{"User A bam Follow"}
    D --> E{"User B la Private?"}
    E -- "Co" --> F["Tao follow_requests PENDING"]
    F --> G["Thong bao User B"]
    G --> H{"User B Accept/Reject"}
    H -- "Accept" --> I["Chuyen sang user_follows + xoa request"]
    H -- "Reject" --> J["Cap nhat REJECTED"]
    E -- "Khong" --> K["Tao user_follows truc tiep"]

    L["User A bam Block User B"] --> M["DB Transaction: ghi user_blocks"]
    M --> N["Xoa user_follows & follow_requests ca 2 chieu"]
    N --> O["Cap nhat Redis block:A & block:B"]
    O --> P["Kafka user.blocked -> Realtime chan DM/Call 1:1"]
```

---

### Journey 3 — Đăng Post / Short-Form Video (Reels) → HLS → Feed

```mermaid
sequenceDiagram
    actor U as "Creator (Web)"
    participant GW as "api-gateway"
    participant SS as "social-service"
    participant S3 as "MinIO / S3"
    participant WK as "worker-service (VideoAdapter)"

    U->>GW: "POST /api/v1/media/upload-url (type, mime, size)"
    GW->>SS: "Validate system_settings + tao media_asset PENDING"
    SS-->>U: "Presigned PUT URL + mediaAssetId"
    U->>S3: "PUT file video 9:16 truc tiep len Object Storage"
    U->>GW: "POST /api/v1/media/:id/confirm"
    GW->>SS: "Verify object ton tai + kich thuoc thuc te"
    SS-->>WK: "BullMQ job: media.transcode.video"
    WK->>S3: "Tai file goc -> kiem tra magic bytes / duration"
    WK->>WK: "FFmpeg transcode HLS (480p/720p/1080p) + poster WebP"
    WK->>S3: "Upload manifest.m3u8, .ts segments, poster.webp"
    WK->>SS: "Cap nhat media_assets -> READY + media_variants"
    U->>GW: "POST /api/v1/posts (type=REEL, mediaIds=[id])"
    SS-->>U: "201 Created (hien thi tren /reels va /home)"
```

---

### Journey 4 — Nhắn tin Direct/Group (Persist-Before-Deliver & Gap Sync)

```mermaid
sequenceDiagram
    actor A as "User A"
    actor B as "User B"
    participant RT as "realtime-service (Socket.IO)"
    participant PG as "PostgreSQL (realtime)"
    participant MG as "MongoDB (messages)"
    participant RD as "Redis"

    A->>RT: "emit message:send (conversationId, clientMessageId, content)"
    RT->>PG: "Check membership + 2-way block status"
    RT->>MG: "Insert message (unique clientMessageId idempotency)"
    MG-->>RT: "Saved messageId + createdAt"
    RT->>PG: "Update conversations.lastMessageId & lastMessageAt"
    RT-->>A: "ACK message:delivered (serverId, sentAt)"
    RT->>RD: "Redis Adapter broadcast den room conv:{id}"
    RT-->>B: "emit message:new (chi thanh vien trong room)"
    B->>RT: "emit message:read (messageId)"
    RT->>PG: "Cap nhat conversation_members.lastReadMessageId"
    RT->>MG: "Ghi message_receipts"
    RT-->>A: "emit message:read"
    Note over B,RT: "Khi mat mang & reconnect: goi GET /conversations/:id/messages?afterId=lastSeenId"
```

---

### Journey 5 — Cuộc gọi thoại / video / nhóm (LiveKit WebRTC SFU)

```mermaid
sequenceDiagram
    actor A as "Caller (User A)"
    actor B as "Callee (User B)"
    participant GW as "api-gateway"
    participant RT as "realtime-service"
    participant LK as "LiveKit SFU"

    A->>GW: "POST /api/v1/calls (conversationId, type=VIDEO)"
    GW->>RT: "Verify membership, block, max_group_participants"
    RT->>RT: "Tao calls (RINGING) + Redis TTL 45s"
    RT-->>B: "WS call:incoming (callId, caller, type)"
    B->>GW: "POST /api/v1/calls/:id/accept"
    RT->>RT: "Check call con RINGING -> ACTIVE + sinh LiveKit Token TTL ngan"
    RT-->>A: "WS call:accepted + LiveKit token"
    RT-->>B: "200 OK + LiveKit token"
    A->>LK: "Connect WSS + publish audio/video (DTLS-SRTP / TURN fallback)"
    B->>LK: "Connect WSS + subscribe & publish"
    LK->>GW: "POST /api/v1/webhooks/livekit (signed webhook)"
    A->>GW: "POST /api/v1/calls/:id/end"
    RT->>RT: "Cap nhat ENDED + tinh duration -> luu call_events"
    RT-->>B: "WS call:ended"
```

---

### Journey 6 — Báo cáo vi phạm → Admin Ban → Thu hồi phiên tức thời (0s)

```mermaid
flowchart LR
    A["User A report Post/User vi pham"] --> B["Luu social.reports (OPEN)"]
    B --> C["Admin mo /reports tren apps/admin"]
    C --> D["Admin chon Ban / Suspend User B + ly do"]
    D --> E["api-gateway check Admin RBAC permission"]
    E --> F["auth-service cap nhat User -> BANNED"]
    F --> G["Revoke RefreshToken trong Postgres + SET Redis revocation (0s)"]
    G --> H["Kafka user.banned -> realtime-service ngat socket User B"]
    G --> I["Ghi immutable audit_logs tren MongoDB"]
    I --> J["User B bi logout ngay lap tuc tren moi thiet bi"]
```

---

## 2. Sitemap — `apps/web` (Người dùng cuối)

| Nhóm | Route | Mô tả / Trạng thái chính | Auth |
|---|---|---|---|
| **Public / Auth** | `/` | Landing page (tự redirect sang `/home` nếu đã đăng nhập) | Public |
| | `/login` | Đăng nhập Email/Password + Google OAuth + 2FA challenge | Public |
| | `/register` | Đăng ký tài khoản mới | Public |
| | `/verify-email` | Xác minh OTP email (resend có cooldown) | Semi-auth |
| | `/forgot-password` | Quên mật khẩu / đặt lại mật khẩu bằng OTP/token | Public |
| | `/onboarding` | Chọn `@username`, display name, avatar, chủ đề quan tâm | Auth (lần đầu) |
| **Core Feed & Discovery** | `/home` | Home Feed (Tab: `Dành cho bạn` / `Đang theo dõi`), Inline composer | Auth |
| | `/explore` | Trang Khám phá, Trending Việt Nam, chủ đề, tài khoản nổi bật | Public/Auth |
| | `/search` | Tìm kiếm `?q=...&type=posts\|users\|hashtags\|communities\|reels` | Public/Auth |
| | `/trending` | Bảng xếp hạng xu hướng toàn quốc / theo khu vực tự chọn | Public/Auth |
| | `/hashtag/[tag]` | Chi tiết bài viết & Reels theo hashtag | Public/Auth |
| **Short-Form Video** | `/reels` | Feed video dọc full-screen (scroll-snap, preload, like/reply/share/bookmark) | Public/Auth |
| | `/reels/[id]` | Chi tiết 1 video Reel + panel bình luận | Public/Auth |
| **Content & Profile** | `/post/[id]` | Chi tiết bài viết + Thread view + Replies | Public/Auth |
| | `/[username]` | Profile người dùng (Tabs: `Bài viết`, `Trả lời`, `Reels`, `Media`, `Thích`) | Public/Auth |
| | `/[username]/followers` | Danh sách người theo dõi | Public/Auth |
| | `/[username]/following` | Danh sách đang theo dõi | Public/Auth |
| | `/bookmarks` | Bài viết & Reels đã lưu | Auth |
| **Realtime** | `/notifications` | Tất cả / Đề cập / Yêu cầu theo dõi / Hệ thống | Auth |
| | `/messages` | Hộp thư DM & Group Chat (layout 2 cột desktop, full-screen mobile) | Auth |
| | `/messages/[conversationId]` | Chi tiết cuộc trò chuyện + nút gọi thoại/video | Auth |
| | `/calls/[callId]` | Giao diện cuộc gọi Audio / Video / Group (có overlay incoming call toàn cục) | Auth |
| **Communities** | `/communities` | Danh sách cộng đồng gợi ý & đã tham gia | Public/Auth |
| | `/communities/[slug]` | Chi tiết cộng đồng, bài viết, nội quy, danh sách thành viên | Public/Auth |
| **Settings** | `/settings/profile` | Chỉnh sửa hồ sơ, avatar, cover, bio, website, location | Auth |
| | `/settings/privacy` | Tài khoản riêng tư, quyền DM/mention, danh sách Blocked & Muted | Auth |
| | `/settings/security` | Đổi mật khẩu, 2FA (TOTP/PIN), Passkeys (Phase 10), khóa/xóa tài khoản | Auth |
| | `/settings/sessions` | Danh sách phiên & thiết bị đang đăng nhập, đăng xuất từ xa / tất cả | Auth |
| | `/settings/notifications` | Tùy chỉnh kênh & loại thông báo | Auth |
| | `/settings/appearance` | Light / Dark / System mode, ngôn ngữ (`vi` / `en`) | Auth |

---

## 3. Sitemap — `apps/admin` (Quản trị & Kiểm duyệt)

Tách biệt hoàn toàn origin/subdomain (vd `admin.domain.vn`), yêu cầu role nội bộ (`SUPER_ADMIN`, `ADMIN`, `MODERATOR`) và xác thực 2FA.

| Route | Mục đích | Đợt triển khai |
|---|---|---|
| `/login` | Đăng nhập quản trị (bắt buộc 2FA đối với role Admin) | **Admin MVP (sau Phase 2)** |
| `/` | Tổng quan hệ thống (users active/banned, signups, reports open, trạng thái services/queues) | **Admin MVP (sau Phase 2)** |
| `/users` | Bảng tìm kiếm, lọc theo trạng thái (`ACTIVE`, `SUSPENDED`, `BANNED`, `LOCKED_TEMP`), phân trang | **Admin MVP (sau Phase 2)** |
| `/users/[id]` | Chi tiết tài khoản, lịch sử phiên, hành vi, nút **Suspend / Ban / Unban / Unlock / Revoke All Sessions** | **Admin MVP (sau Phase 2)** |
| `/roles` | Quản lý Role & Permission (RBAC) | **Admin MVP (sau Phase 2)** |
| `/settings` | Chỉnh sửa runtime `system_settings` (giới hạn ký tự post, Reels duration/size, group call max, feed weights) | **Admin MVP (sau Phase 2)** |
| `/audit-logs` | Tra cứu `audit_logs` bất biến (ai làm gì, khi nào, lý do, IP, target) | **Admin MVP (sau Phase 2)** |
| `/reports` | Hàng đợi báo cáo User / Post / Reel / Message / Community (phân loại, lọc mức độ ưu tiên, xử lý) | Phase 9 |
| `/appeals` | Hàng đợi khiếu nại từ tài khoản bị Suspend/Ban hoặc gỡ bài | Phase 9 |
| `/communities` | Quản lý, khóa hoặc chuyển quyền sở hữu cộng đồng vi phạm | Phase 9 |
