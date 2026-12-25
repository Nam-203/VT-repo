# REST API Contract (`/api/v1`)

**Base URL:** `/api/v1` (mở rộng từ global prefix `api` của `apps/api-gateway`, Swagger tại `/api-docs` ở non-production).  
**Xác thực:** HttpOnly Cookie (`access_token`, `refresh_token`) cho trình duyệt; hỗ trợ `Authorization: Bearer <token>` cho automated tests/CLI nếu cần.  
**CSRF:** Các request mutation (`POST`, `PUT`, `PATCH`, `DELETE`) từ browser phải gửi header `X-CSRF-Token` khớp cookie `csrf_token` (double-submit pattern).  
**Idempotency:** Hỗ trợ header `Idempotency-Key` cho `POST /posts`, `POST /conversations/:id/messages`, `POST /calls`, `POST /reports`.

---

## 1. Response Envelope & Pagination (Align với `ApiResponseInterceptor`)

### Thành công (`2xx`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {},
  "meta": {
    "nextCursor": "eyJjcmVhdGVkQXQiOiIyMDI2LTEyLTIxVDE0OjAwOjAwWiIsImlkIjoiLi4uIn0=",
    "hasMore": true,
    "limit": 20
  },
  "timestamp": "2026-12-21T14:25:00.000Z"
}
```

### Lỗi (`4xx` / `5xx`)
```json
{
  "success": false,
  "statusCode": 403,
  "errorCode": "SOCIAL_USER_BLOCKED",
  "message": "Bạn không thể tương tác với tài khoản này.",
  "correlationId": "req-9b3f1c2e",
  "details": [],
  "timestamp": "2026-12-21T14:25:00.000Z"
}
```

### Mã lỗi chuẩn (rút gọn)
`AUTH_INVALID_CREDENTIALS`, `AUTH_EMAIL_NOT_VERIFIED`, `AUTH_ACCOUNT_LOCKED_TEMP`, `AUTH_ACCOUNT_SUSPENDED`, `AUTH_ACCOUNT_BANNED`, `AUTH_2FA_REQUIRED`, `AUTH_TOKEN_REVOKED`, `AUTH_CSRF_INVALID`, `RATE_LIMIT_EXCEEDED`, `SOCIAL_USER_BLOCKED`, `SOCIAL_PRIVATE_ACCOUNT`, `SOCIAL_FOLLOW_REQUEST_EXISTS`, `POST_EDIT_WINDOW_EXPIRED`, `POST_CONTENT_TOO_LONG`, `MEDIA_INVALID_TYPE`, `MEDIA_NOT_READY`, `CHAT_NOT_MEMBER`, `CHAT_RECALL_WINDOW_EXPIRED`, `CALL_ROOM_FULL`, `CALL_NOT_RINGING`, `ADMIN_FORBIDDEN`, `VALIDATION_ERROR`.

---

## 2. Public Config & Health

| Method | Endpoint | Auth | Mô tả |
|---|---|---|---|
| `GET` | `/health/liveness` | Public | Liveness probe cho gateway |
| `GET` | `/health/readiness` | Public | Readiness kiểm tra Postgres, MongoDB, Redis, Kafka |
| `GET` | `/config/public` | Public | Trả các `system_settings` có `is_public = true` (max chars, Reels limits, feature flags) |

---

## 3. Authentication & Sessions (`auth-service`)

| Method | Endpoint | Auth | Ghi chú |
|---|---|---|---|
| `POST` | `/auth/register` | Public | `{ email, password, name }` → tạo user `PENDING_VERIFY`, gửi OTP |
| `POST` | `/auth/email/verify` | Public | `{ email, otp }` → `ACTIVE` + set cookies |
| `POST` | `/auth/email/resend-otp` | Public | Rate limited Redis |
| `POST` | `/auth/login` | Public | `{ email, password, deviceName? }` → set cookies hoặc `{ requires2FA, challengeId, type }` |
| `POST` | `/auth/google` | Public | `{ idToken }` → đăng nhập / liên kết tài khoản Google |
| `POST` | `/auth/2fa/verify` | Public | `{ challengeId, code }` → hoàn tất login |
| `POST` | `/auth/2fa/setup` | Auth | Sinh QR TOTP / thiết lập PIN |
| `POST` | `/auth/2fa/enable` | Auth | Xác nhận bật 2FA + trả recovery codes (chỉ hiện 1 lần) |
| `POST` | `/auth/2fa/disable` | Auth | Yêu cầu xác thực lại password/2FA |
| `POST` | `/auth/refresh` | Refresh Cookie | Atomic rotation + family reuse detection |
| `POST` | `/auth/logout` | Auth | Thu hồi phiên hiện tại (Redis 0s) |
| `POST` | `/auth/logout-all` | Auth | Thu hồi tất cả thiết bị (Redis `revoked:user:{id}`) |
| `POST` | `/auth/password/forgot` | Public | Gửi OTP/token reset (luôn trả 200 tránh user enumeration) |
| `POST` | `/auth/password/reset` | Public | Đặt lại mật khẩu + revoke toàn bộ phiên |
| `POST` | `/auth/password/change` | Auth | Đổi mật khẩu (xác minh mật khẩu cũ + revoke phiên khác) |
| `GET` | `/auth/sessions` | Auth | Danh sách thiết bị/phiên đang hoạt động |
| `DELETE` | `/auth/sessions/:id` | Auth | Đăng xuất từ xa 1 thiết bị |
| `POST` | `/auth/account/deactivate` | Auth | Tạm khóa / yêu cầu xóa (`PENDING_DELETE`, 30 ngày) |
| `POST` | `/auth/account/restore` | Public | Khôi phục trong grace period (email + OTP/password) |
| `POST` | `/auth/passkeys/register/*` | Auth | WebAuthn options & verify (cuối Phase 2 / Phase 10) |
| `POST` | `/auth/passkeys/login/*` | Public | WebAuthn login (cuối Phase 2 / Phase 10) |

---

## 4. Users, Profiles & Social Graph (`social-service`)

| Method | Endpoint | Auth | Mô tả |
|---|---|---|---|
| `GET` | `/users/me` | Auth | Hồ sơ & settings của chính mình |
| `PATCH` | `/users/me` | Auth | Cập nhật `username`, `displayName`, `bio`, `website`, `location`, `avatarMediaId`, `coverMediaId` |
| `PATCH` | `/users/me/settings` | Auth | Cập nhật `locale`, `theme`, `dmPrivacy`, `hideLikes`, `isPrivate`, `trendingRegion` |
| `GET` | `/users/suggestions` | Auth | Gợi ý tài khoản nên theo dõi (lọc block/mute/đã follow) |
| `GET` | `/users/:username` | Public/Auth | Hồ sơ công khai + trạng thái quan hệ (`isFollowing`, `isPending`, `isMuted`, `isBlocked`, `mutualCount`) |
| `GET` | `/users/:username/posts` | Public/Auth | Tab bài viết (`?tab=posts\|replies\|reels\|media\|likes&cursor=&limit=`) |
| `GET` | `/users/:username/followers` | Public/Auth | Danh sách followers (tôn trọng tài khoản private & block) |
| `GET` | `/users/:username/following` | Public/Auth | Danh sách following |
| `POST` | `/users/:id/follow` | Auth | Follow hoặc tạo `follow_requests` nếu target là private |
| `DELETE` | `/users/:id/follow` | Auth | Unfollow hoặc hủy follow request |
| `DELETE` | `/users/me/followers/:followerId` | Auth | Xóa 1 follower khỏi tài khoản mình |
| `GET` | `/social/follow-requests` | Auth | Danh sách yêu cầu đang chờ duyệt |
| `POST` | `/social/follow-requests/:id/accept` | Auth | Chấp nhận follow request |
| `POST` | `/social/follow-requests/:id/reject` | Auth | Từ chối follow request |
| `GET` | `/social/blocks` | Auth | Danh sách tài khoản đang block |
| `POST` | `/users/:id/block` | Auth | Block 2 chiều (tự động unfollow cả 2 phía + cập nhật Redis) |
| `DELETE` | `/users/:id/block` | Auth | Unblock |
| `GET` | `/social/mutes` | Auth | Danh sách tài khoản đang mute |
| `POST` | `/users/:id/mute` | Auth | Mute (`{ expiresAt? }`) |
| `DELETE` | `/users/:id/mute` | Auth | Unmute |

---

## 5. Posts, Threads, Polls & Reels (`social-service`)

| Method | Endpoint | Auth | Mô tả |
|---|---|---|---|
| `POST` | `/posts` | Auth | Tạo post / reply / quote / poll / **REEL** (`mediaAssetIds` phải ở trạng thái `READY`) |
| `GET` | `/posts/:id` | Public/Auth | Chi tiết bài viết + context cha/gốc (kiểm tra block & private) |
| `GET` | `/posts/:id/replies` | Public/Auth | Danh sách replies (cursor pagination) |
| `PATCH` | `/posts/:id` | Auth | Chỉnh sửa trong `post.edit_window_minutes` (owner only) |
| `DELETE` | `/posts/:id` | Auth | Soft delete (owner hoặc admin/mod) |
| `POST` | `/posts/:id/pin` | Auth | Ghim bài viết lên hồ sơ |
| `DELETE` | `/posts/:id/pin` | Auth | Bỏ ghim |
| `POST` / `DELETE` | `/posts/:id/like` | Auth | Like / Unlike (idempotent) |
| `POST` / `DELETE` | `/posts/:id/repost` | Auth | Repost / Unrepost |
| `POST` / `DELETE` | `/posts/:id/bookmark` | Auth | Bookmark / Unbookmark |
| `GET` | `/bookmarks` | Auth | Danh sách đã lưu (`?type=all\|reels`) |
| `POST` | `/posts/:id/poll/vote` | Auth | Bình chọn poll (`{ optionId }`) |
| `GET` | `/feed/following` | Auth | Following Feed (cursor pagination) |
| `GET` | `/feed/for-you` | Auth | For You Feed (weighted ranking + diversity) |
| `GET` | `/feed/reels` | Public/Auth | **Reels Feed** (`?mode=for-you\|following&cursor=&limit=`) — trả HLS manifest URL, poster, duration |
| `POST` | `/reels/:id/watch` | Public/Auth | Ghi nhận watch-time event vào MongoDB `video_watch_events` (rate limited, batchable) |

### Ví dụ payload `POST /api/v1/posts` (tạo Reel)
```json
{
  "postType": "REEL",
  "visibility": "PUBLIC",
  "content": "Mẹo tối ưu truy vấn PostgreSQL #laptrinh #vietnam",
  "mediaIds": ["8a2e6d1c-4e1a-4b10-9a77-8f1f3f1d0001"],
  "contentWarning": null
}
```

---

## 6. Media Presigned Upload (`social-service` + `worker-service`)

| Method | Endpoint | Auth | Mô tả |
|---|---|---|---|
| `POST` | `/media/upload-url` | Auth | `{ mediaType: "IMAGE"\|"VIDEO"\|"FILE", mimeType, sizeBytes, filename }` → `{ mediaAssetId, uploadUrl, expiresIn }` |
| `POST` | `/media/:id/confirm` | Auth | Xác minh object trên MinIO/S3 → đưa vào BullMQ (`media-image` / `media-video`) |
| `GET` | `/media/:id/status` | Auth | Poll trạng thái `PENDING \| PROCESSING \| READY \| FAILED` + URL variants/HLS |

---

## 7. Explore, Search & Vietnamese Trending (`social-service`)

| Method | Endpoint | Auth | Mô tả |
|---|---|---|---|
| `GET` | `/explore` | Public/Auth | Tổng hợp trending, bài nổi bật, Reels nổi bật, gợi ý tài khoản/cộng đồng |
| `GET` | `/trending` | Public/Auth | `?region=VN&window=1h\|6h\|24h` |
| `GET` | `/search` | Public/Auth | `?q=...&type=all\|users\|posts\|reels\|hashtags\|communities&time=any\|24h\|7d\|30d&cursor=` |

---

## 8. Conversations, Messages, Calls & Notifications (`realtime-service`)

| Method | Endpoint | Auth | Mô tả |
|---|---|---|---|
| `GET` | `/conversations` | Auth | Danh sách hội thoại (cursor pagination, unread count) |
| `POST` | `/conversations` | Auth | Tạo DM 1:1 (kiểm tra block/dmPrivacy) hoặc Group Chat (max `chat.max_group_members`) |
| `GET` | `/conversations/:id` | Auth | Chi tiết hội thoại + thành viên (member only) |
| `PATCH` | `/conversations/:id` | Auth | Đổi tên/avatar group, pin/archive/mute riêng từng member |
| `GET` | `/conversations/:id/messages` | Auth | Lịch sử & gap-sync (`?beforeId=&afterId=&limit=`) |
| `POST` | `/conversations/:id/messages` | Auth | REST fallback gửi tin (persist-before-deliver, `clientMessageId`) |
| `GET` | `/conversations/:id/messages/search` | Auth | Tìm trong cuộc trò chuyện (MongoDB text index) |
| `PATCH` | `/messages/:id` | Auth | Chỉnh sửa tin nhắn (sender only) |
| `DELETE` | `/messages/:id` | Auth | `?mode=for-me\|recall` (recall tuân theo `chat.recall_window_minutes`) |
| `POST` | `/calls` | Auth | Khởi tạo cuộc gọi (`{ conversationId, callType: "AUDIO"\|"VIDEO" }`) |
| `POST` | `/calls/:id/accept` | Auth | Chấp nhận cuộc gọi → trả LiveKit token ngắn hạn |
| `POST` | `/calls/:id/reject` | Auth | Từ chối cuộc gọi |
| `POST` | `/calls/:id/leave` | Auth | Rời cuộc gọi nhóm |
| `POST` | `/calls/:id/end` | Auth | Kết thúc cuộc gọi (host / 1:1 participant) |
| `POST` | `/calls/:id/token` | Auth | Cấp lại token khi reconnect nếu call còn `ACTIVE` và user có quyền |
| `GET` | `/calls/history` | Auth | Lịch sử cuộc gọi |
| `POST` | `/webhooks/livekit` | LiveKit Signature | Webhook sự kiện room/participant (xác minh JWT chữ ký `Authorization` header) |
| `GET` | `/notifications` | Auth | `?filter=all\|mentions\|follows\|system&cursor=` |
| `GET` | `/notifications/unread-count` | Auth | Số lượng chưa đọc |
| `POST` | `/notifications/:id/read` | Auth | Đánh dấu đã đọc |
| `POST` | `/notifications/read-all` | Auth | Đánh dấu tất cả đã đọc |
| `GET` / `PATCH` | `/notifications/preferences` | Auth | Đọc / cập nhật tùy chọn thông báo |

---

## 9. Communities & Reports (`social-service`)

| Method | Endpoint | Auth | Mô tả |
|---|---|---|---|
| `GET` / `POST` | `/communities` | Public / Auth | Danh sách / Tạo cộng đồng |
| `GET` / `PATCH` | `/communities/:slug` | Public / Owner+Mod | Xem / cập nhật thông tin & nội quy |
| `POST` / `DELETE` | `/communities/:slug/membership` | Auth | Tham gia (hoặc xin duyệt) / Rời cộng đồng |
| `GET` | `/communities/:slug/posts` | Public/Auth | Bài viết trong cộng đồng |
| `POST` | `/reports` | Auth | Gửi báo cáo `{ targetType, targetId, reasonCode, description }` |

---

## 10. Admin API (`/api/v1/admin/*`) — RBAC bắt buộc (`apps/admin`)

Mọi endpoint `/admin/*` yêu cầu role nội bộ + permission cụ thể + ghi `audit_logs` bất biến trên MongoDB:

| Method | Endpoint | Permission | Đợt | Mô tả |
|---|---|---|---|---|
| `GET` | `/admin/overview` | `admin:overview:read` | **MVP** | Số liệu user active/banned, signups 7d, reports open |
| `GET` | `/admin/users` | `admin:users:read` | **MVP** | Filter theo `status`, `role`, search email/username/name |
| `GET` | `/admin/users/:id` | `admin:users:read` | **MVP** | Chi tiết user, sessions, lịch sử vi phạm |
| `POST` | `/admin/users/:id/suspend` | `admin:users:ban` | **MVP** | `{ reason, until }` → suspend + revoke Redis 0s + ngắt socket |
| `POST` | `/admin/users/:id/ban` | `admin:users:ban` | **MVP** | `{ reason }` → ban vĩnh viễn + revoke Redis 0s + ngắt socket |
| `POST` | `/admin/users/:id/restore` | `admin:users:ban` | **MVP** | `{ reason }` → khôi phục `ACTIVE` |
| `POST` | `/admin/users/:id/revoke-sessions` | `admin:users:ban` | **MVP** | Thu hồi mọi phiên của user |
| `PATCH` | `/admin/users/:id/roles` | `admin:roles:manage` | **MVP** | Gán/gỡ role (không thể tự gỡ quyền SUPER_ADMIN của chính mình) |
| `GET` / `POST` / `PATCH` | `/admin/roles` | `admin:roles:manage` | **MVP** | Quản lý roles & permissions |
| `GET` / `PATCH` | `/admin/settings` | `admin:settings:manage` | **MVP** | Xem/cập nhật runtime `system_settings` |
| `GET` | `/admin/audit-logs` | `admin:audit:read` | **MVP** | Tra cứu lịch sử thao tác quản trị |
| `GET` | `/admin/reports` | `admin:reports:read` | Phase 9 | Hàng đợi báo cáo (filter `status`, `targetType`, `priority`) |
| `POST` | `/admin/reports/:id/resolve` | `admin:reports:resolve` | Phase 9 | Áp dụng `moderation_actions` & đóng report |
| `GET` / `POST` | `/admin/appeals` | `admin:reports:resolve` | Phase 9 | Xem & duyệt khiếu nại |
