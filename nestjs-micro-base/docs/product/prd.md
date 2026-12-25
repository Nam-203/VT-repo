# Product Requirements Document (PRD)

**Phiên bản:** 1.0 (Phase 0 Baseline)  
**Ngày cập nhật:** 21/12/2026  
**Tên kỹ thuật tạm thời:** `Social Network Platform`  
**Thị trường mục tiêu:** Việt Nam (Vietnamese-first, đa ngôn ngữ `vi` / `en`)

---

## 1. Tầm nhìn & Nguyên tắc sản phẩm

Xây dựng một mạng xã hội thế hệ mới dành cho người Việt, kết hợp mô hình **Microblogging** nhanh gọn (post, thread, reply, repost, quote) với **Short-Form Video (Reels)**, **nhắn tin trực tiếp (DM)**, **gọi thoại/video (LiveKit WebRTC)** và **cộng đồng theo chủ đề**.

- **Không sao chép thương hiệu/UI độc quyền của X/Twitter hoặc TikTok:** Tự xây dựng nhận diện thương hiệu, design tokens (`Modern Editorial Minimal`) và trải nghiệm tối ưu cho tiếng Việt có dấu.
- **7 nguyên tắc cốt lõi:**
  1. **Vietnamese-first:** Mặc định tiếng Việt (`vi`), hỗ trợ tiếng Anh (`en`) qua i18n, tìm kiếm hỗ trợ có dấu & không dấu (`unaccent`).
  2. **Mobile-first:** Tối ưu từ màn hình `320px`, không tràn ngang, đồng thời khai thác tốt không gian 3 cột trên desktop.
  3. **Realtime-first:** Thông báo, tin nhắn, presence và cuộc gọi phản hồi tức thì qua Socket.IO + Redis Adapter.
  4. **Privacy-first:** Tài khoản private, block 2 chiều ở tầng backend, kiểm soát dữ liệu hiển thị.
  5. **Performance-first:** Cursor pagination, Redis caching, HLS adaptive streaming cho Reels.
  6. **Security-first:** Mục tiêu OWASP ASVS Level 2; mọi quyền truy cập xác minh phía server; không lưu JWT trong `localStorage`.
  7. **Extensible architecture:** Dễ hoán đổi `VideoAdapter`, `SearchPort`, `AIProviderPort` qua cấu hình.

---

## 2. User Personas

| Persona | Mục tiêu chính | Tính năng trọng tâm |
|---|---|---|
| **Người dùng phổ thông (Minh, 22t)** | Cập nhật tin tức, chia sẻ suy nghĩ nhanh, xem Reels giải trí, nhắn tin/gọi bạn bè | Home Feed, Reels, Like/Reply/Repost, Search tiếng Việt, DM, Voice/Video Call |
| **Creator / Chuyên gia (Lan, 28t)** | Xây dựng cộng đồng, đăng thread phân tích dài, đăng video ngắn 9:16, theo dõi hiệu quả nội dung | Thread composer, Video Reels upload, Draft/Scheduled post (Phase 11), Analytics, Custom Profile |
| **Chủ/Quản trị cộng đồng (Huy, 31t)** | Quản lý nhóm chủ đề (Lập trình, Gaming, Startup...), duyệt thành viên và giữ chất lượng thảo luận | Communities, Member roles (Owner/Mod/Member), Rules, Content reports |
| **Admin / Moderator nền tảng** | Đảm bảo an toàn hệ thống, khóa/ban tài khoản vi phạm tức thời, xử lý báo cáo/khiếu nại, tinh chỉnh giới hạn hệ thống | `apps/admin`: Users, Ban/Suspend/Restore (0s revoke), RBAC, Audit Logs, `system_settings`, Moderation Queue |

---

## 3. Ma trận tính năng theo cấp độ

| Nhóm | MVP & Cốt lõi (Phases 1–6) | Khác biệt & Realtime nâng cao (Phases 7–9) | Mở rộng (Phases 10–11) |
|---|---|---|---|
| **Auth & Account** | Email/Password (Argon2id), Email OTP, Login/Logout/Logout-all, Session/Device list, Refresh Rotation + Redis 0s revoke, 2FA TOTP/PIN, Google OAuth, Account Status | Quản lý phiên trên nhiều thiết bị realtime | Passkeys/WebAuthn hoàn chỉnh, Recovery codes nâng cao |
| **Admin Dashboard (`apps/admin`)** | **Admin MVP (sau Phase 2):** Danh sách user, xem chi tiết, Ban/Suspend/Lock/Restore (revoke ngay), RBAC, Audit Logs, `system_settings` | Hàng đợi xử lý Reports, Moderation Actions, Appeals, Quản lý Communities | Thống kê tăng trưởng, phát hiện spam tự động (cần duyệt tay) |
| **Profile & Social Graph** | `@username`, Avatar, Cover, Bio, Website, Location, Private/Public account, Follow/Unfollow, Follow Requests, 2-way Block, Mute, Remove follower, Suggestions, Mutual followers | User Lists | Badge xác minh |
| **Posts & Feeds** | Text, Multi-image (max 4), Video, Poll, Reply, Thread, Repost, Quote, Mention, Hashtag, Bookmark, Content Warning, Edit/Delete, Following & For You Feed | Community posts | Custom Feeds, Draft, Scheduled posts, Creator Analytics |
| **Short-Form Video (Reels)** | Upload video 9:16 (3s–180s), FFmpeg HLS 480p/720p/1080p + poster, Tab `/reels` vuốt dọc, `hls.js` preload, Like/Comment/Share/Bookmark, Tracking watch-time (`video_watch_events`) | Trending Reels Việt Nam, tối ưu ranking theo completion rate | Chuyển đổi sang Cloudflare Stream/Mux, AI auto-caption |
| **Search & Explore** | Tìm User/Post/Hashtag (có dấu & không dấu qua `unaccent` + `pg_trgm`), Trang Explore, Vietnamese Trending | Search Community, Search trong Chat (MongoDB text index) | Meilisearch/OpenSearch qua `SearchPort` |
| **Notifications** | MongoDB notifications, Realtime Socket.IO, Unread count, Mark read / read-all, Preferences, Deduplication | Thông báo tin nhắn, cuộc gọi, community | Web Push / PWA Push |
| **Messaging** | — | DM 1:1 & Group (max 50), Text/Image/Video/File/Emoji, Reaction, Reply, Forward, Edit/Delete/Recall, Typing, Presence, Delivered/Read receipts, Pin/Archive/Mute/Block, Offline gap-sync | E2EE (giao thức chuẩn, khóa client) |
| **WebRTC Calls** | — | LiveKit SFU + Coturn, 1:1 Voice/Video, Group Call (max 8), Screen share, Mute/Cam/Device selector, Reconnect, Call history | Audio rooms (Spaces-style), E2EE media client-key |
| **Communities** | — | Public/Private, Join/Request, Owner/Mod/Member, Rules, Community feed, Report | Analytics cộng đồng |
| **AI Assistant** | — | — | `AIProviderPort` (Gemini default): Viết lại, gợi ý tiêu đề, chính tả, dịch Việt↔Anh, tóm tắt thread, gợi ý hashtag, alt-text ảnh (chỉ gợi ý, không tự đăng) |

---

## 4. Đặc tả nghiệp vụ trọng tâm

### 4.1. Trạng thái tài khoản (Account Lifecycle)
Hợp nhất trên `auth.user`:
- `PENDING_VERIFY`: Đã đăng ký, chưa xác minh email OTP (chỉ được resend OTP / xác minh / logout).
- `ACTIVE`: Hoạt động bình thường.
- `LOCKED_TEMP`: Khóa tạm do nhập sai mật khẩu/OTP quá ngưỡng (tự mở khi hết `lockedUntil` hoặc Admin mở sớm).
- `SUSPENDED`: Bị Admin đình chỉ có thời hạn (`suspendedUntil`), thu hồi mọi token trong Redis ngay lập tức (0s).
- `BANNED`: Bị Admin khóa vĩnh viễn; thu hồi mọi phiên (0s), chặn đăng nhập/refresh/socket, có thể gửi khiếu nại qua form công khai có kiểm soát.
- `PENDING_DELETE`: Người dùng tự yêu cầu xóa (grace period mặc định 30 ngày để khôi phục).
- `DELETED`: Đã ẩn danh hóa PII và đóng tài khoản vĩnh viễn.

### 4.2. Social Graph & Quy tắc Block 2 chiều (Backend-enforced)
Khi User A block User B (lưu `social.user_blocks(blocker_id, blocked_id)` + cache Redis `block:{userId}`):
- Tự động hủy quan hệ follow **cả 2 chiều** và xóa pending `follow_requests`.
- Chặn A ↔ B: follow, gửi follow request, like/reply/repost/quote bài của nhau, mention nhau, tạo DM mới hoặc gửi tin trong DM 1:1, gọi điện 1:1.
- Mọi query Feed, Thread, Search, Profile, Followers/Following đều loại trừ tài khoản có quan hệ block 2 chiều ở tầng SQL/service (không chỉ ẩn ở UI).
- Trong Group Chat có cả A và B: hiển thị nội dung đã bị che/nhắc nhở theo chính sách mà không làm gãy thứ tự tin nhắn của người khác.

### 4.3. Feed & Ranking (Giai đoạn MVP)
- **Following Feed:** Chỉ lấy bài gốc + repost + reply được phép xem từ tài khoản đang follow + chính mình, lọc block/mute/private/deleted. Sắp xếp mặc định theo `(created_at DESC, id DESC)` với **cursor pagination**.
- **For You Feed (Weighted Scoring — không dùng ML phức tạp ở MVP):**
  $$\text{Score} = \frac{w_l L + w_r R + w_c C + w_q Q + w_b B + w_v V_{\text{watch}}}{(t_{\text{hours}} + 2)^\alpha} \times M_{\text{interest}} \times M_{\text{diversity}}$$
  - Trọng số cấu hình trong `system_settings` (ví dụ mặc định: `like=1`, `reply=3`, `repost=2.5`, `quote=3.5`, `bookmark=2`, `decay α=1.5`).
  - Giới hạn tối đa 2 bài liên tiếp từ cùng một tác giả (`M_diversity`).
  - Không trả lại bài viết người dùng đã tương tác hoặc đã xem trong cửa sổ gần nhất (tracked qua Redis).

### 4.4. Short-Form Video (Reels)
- Hỗ trợ video dọc tỷ lệ khuyến nghị `9:16` (chấp nhận mọi tỷ lệ khung hình phổ biến, hiển thị letterbox/cover an toàn), thời lượng `3s–180s`, dung lượng upload tối đa `150MB` (cấu hình trong `system_settings`).
- Pipeline upload: Client xin signed URL (`POST /api/v1/media/upload-url`) → Upload thẳng lên MinIO/S3 → Gọi `POST /api/v1/media/:id/confirm` → `worker-service` xác minh mime/magic bytes, gọi `VideoAdapter` (FFmpeg) transcode sang **HLS adaptive (`480p`, `720p`, `1080p`)** + sinh ảnh poster WebP → chuyển trạng thái `READY`.
- Chỉ khi `media_assets.status = READY` bài Reels mới xuất hiện trên feed công khai.
- **Watch-time tracking:** Client gửi batch event (`POST /api/v1/reels/:id/watch`: `watchDurationMs`, `videoDurationMs`, `completed`, `replayed`) → đẩy vào MongoDB `video_watch_events` (TTL 90 ngày) để tổng hợp ranking & creator analytics.

### 4.5. Vietnamese Trending
- Gom hashtag và từ khóa trong cửa sổ trượt `1h`, `6h`, `24h` vào Redis ZSET theo `region` (toàn Việt Nam hoặc khu vực người dùng chủ động chọn — **không** ép theo dõi GPS chính xác).
- Chống bot/spam trending: mỗi `userId` chỉ đóng góp trọng số có trần (diminishing returns) cho 1 hashtag trong mỗi cửa sổ; lọc tài khoản mới/chưa xác minh email.

### 4.6. AI Assistant (Phase 11)
- Trừu tượng sau `AIProviderPort` (mặc định Gemini API).
- **Nguyên tắc bắt buộc:** AI chỉ trả về bản nháp/gợi ý. Tuyệt đối không tự đăng bài, tự gửi tin nhắn, tự sửa hồ sơ hay tự ban tài khoản dựa trên dự đoán đơn lẻ chưa có người duyệt.

---

## 5. Cấu hình động (`social.system_settings`)

Không hardcode giới hạn rải rác ở frontend/backend. Frontend tải tập cấu hình public qua `GET /api/v1/config/public`; Admin cập nhật runtime trên `apps/admin`.

| Key | Mặc định | Kiểu | Mô tả |
|---|---:|---|---|
| `post.max_length` | `500` | number | Số ký tự tối đa của 1 post |
| `post.max_images` | `4` | number | Số ảnh tối đa / post (loại trừ với video) |
| `post.edit_window_minutes` | `30` | number | Cửa sổ cho phép sửa bài sau khi đăng |
| `media.image_max_size_mb` | `10` | number | Giới hạn dung lượng upload 1 ảnh |
| `reel.min_duration_seconds` | `3` | number | Thời lượng tối thiểu Short-Form Video |
| `reel.max_duration_seconds` | `180` | number | Thời lượng tối đa Short-Form Video |
| `reel.max_size_mb` | `150` | number | Giới hạn dung lượng upload 1 video |
| `chat.max_group_members` | `50` | number | Số thành viên tối đa 1 group chat |
| `chat.recall_window_minutes` | `60` | number | Thời gian cho phép thu hồi tin nhắn |
| `call.max_group_participants` | `8` | number | Số người tham gia tối đa 1 cuộc gọi nhóm |
| `call.ring_timeout_seconds` | `45` | number | Thời gian đổ chuông trước khi `MISSED` |
| `account.delete_grace_days` | `30` | number | Số ngày khôi phục trước khi xóa vĩnh viễn |
| `feed.for_you_weights` | `{"like":1,"reply":3,"repost":2.5,"quote":3.5,"bookmark":2,"decay":1.5}` | json | Trọng số ranking For You Feed |
| `ai.provider` | `"gemini"` | string | Nhà cung cấp AI mặc định (`AIProviderPort`) |

---

## 6. Mục tiêu hiệu năng & Definition of Done

### Mục tiêu nghiệm thu kỹ thuật ban đầu (cần benchmark bằng tải thực tế)
| Hạng mục | Mục tiêu |
|---|---:|
| API read p95 | `< 300ms` |
| API write p95 | `< 500ms` |
| Feed first content (LCP) | `< 1.5s` (môi trường test) |
| Reels start playback (time-to-first-frame) | `< 1.0s` cho video đã preload |
| Realtime message delivery | `< 1s` (khi cả 2 bên online, mạng thường) |
| Reconnect gap-sync | 0% mất tin nhắn đã persist trong MongoDB |
| Admin Ban → Session Revoke | `0s` (qua Redis `MGET` + force disconnect socket) |

### Definition of Done (áp dụng cho mọi Phase)
1. Có migration database (PostgreSQL `synchronize: false`) & index MongoDB nếu thay đổi schema.
2. Tách rõ entity/schema, service business logic (không đặt logic trong controller), DTO validation nghiêm ngặt.
3. Có authentication, server-side authorization & kiểm tra ownership/block/membership.
4. Response chuẩn envelope, error code chuẩn, log an toàn (không chứa mật khẩu/OTP/token/nội dung tin nhắn riêng tư).
5. Có unit tests và integration tests phù hợp.
6. Frontend đầy đủ loading skeleton, empty state, error state, responsive `320px+`, không mock data thay thế API thật, không button giả.
7. Pass lint, typecheck, tests và production build; không tồn tại lỗi bảo mật nghiêm trọng chưa xử lý.
