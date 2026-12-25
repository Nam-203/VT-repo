# WebSocket (Socket.IO) & WebRTC (LiveKit) Contract

Tài liệu quy định hợp đồng sự kiện realtime của `apps/realtime-service` (Socket.IO + Redis Adapter) và luồng gọi thoại/video trên **LiveKit SFU + Coturn**.

---

## 1. Kết nối & Bảo mật Socket.IO

- **Endpoint:** `wss://<host>/realtime` (namespace `/`).
- **Xác thực handshake:** Đọc HttpOnly cookie `access_token` (verify chữ ký `HS256`, `issuer`, `audience`, `type='access'`, kiểm tra Redis `revoked:user:{id}` và `revoked:jti:{jti}`). Kết nối không hợp lệ bị từ chối ngay (`next(new Error('UNAUTHORIZED'))`).
- **Multi-instance sync:** Sử dụng `@socket.io/redis-adapter` (pub/sub ioredis) để broadcast đồng bộ khi chạy nhiều replica `realtime-service`.
- **Rooms phân quyền chặt:**
  - `user:{userId}`: Tự động join sau handshake thành công (chỉ chính chủ). Dùng cho notifications, `call:incoming`, `user:banned` force-disconnect.
  - `conv:{conversationId}`: Chỉ cho join sau khi kiểm tra DB `conversation_members` (`left_at IS NULL`) và trạng thái block. **Không bao giờ** broadcast tin nhắn ra toàn server.
- **Rate limit per-socket:**
  - `message:send`: tối đa `20 event / 10s`.
  - `typing:start`: tối đa `1 event / 2s`.
  - `message:reaction`: tối đa `15 event / 10s`.
- **Reconnection & Gap Sync:** Khi client reconnect (`connect` sau `disconnect`), client tự động gọi:
  1. `GET /api/v1/conversations/:id/messages?afterId=<lastSeenMessageId>` cho conversation đang mở.
  2. `GET /api/v1/notifications/unread-count`.

---

## 2. Hợp đồng sự kiện Socket.IO (TypeScript Payloads)

### Client → Server

```ts
// Join phong chat sau khi xac minh membership phia server
interface ConversationJoinPayload {
  conversationId: string;
}

// Persist-before-deliver: DB MongoDB luu xong moi phat message:new
interface MessageSendPayload {
  conversationId: string;
  clientMessageId: string; // UUID idempotency key tu client
  type: 'TEXT' | 'MEDIA';
  content?: string;
  attachmentMediaIds?: string[];
  replyToMessageId?: string;
}

interface MessageEditPayload {
  messageId: string;
  content: string;
}

interface MessageDeletePayload {
  messageId: string;
  mode: 'for-me' | 'recall';
}

interface MessageReadPayload {
  conversationId: string;
  messageId: string;
}

interface MessageReactionPayload {
  messageId: string;
  emoji: string;
  action: 'ADD' | 'REMOVE';
}

interface TypingPayload {
  conversationId: string;
}
```

| Event | Validation & Side Effect | ACK |
|---|---|---|
| `conversation:join` | Kiểm tra membership (`conversation_members`) + block status | `{ ok: true }` hoặc `{ ok: false, errorCode }` |
| `conversation:leave` | Rời room `conv:{id}` | — |
| `message:send` | Check membership, block 2 chiều, unique `(conversationId, clientMessageId)` trong MongoDB, cập nhật `conversations.last_message_*` | `{ ok: true, messageId, sentAt }` |
| `message:edit` | Sender only + chưa bị recall | `{ ok: true, editedAt }` |
| `message:delete` | `recall` kiểm tra `chat.recall_window_minutes` | `{ ok: true }` |
| `message:read` | Cập nhật `last_read_message_id`, reset `unread_count`, ghi `message_receipts` | `{ ok: true }` |
| `message:reaction` | Member only, toggle reaction trong MongoDB | `{ ok: true }` |
| `typing:start` / `typing:stop` | Cập nhật Redis TTL `6s`, emit tới `conv:{id}` trừ sender | — |

### Server → Client

| Event | Room mục tiêu | Payload tóm tắt |
|---|---|---|
| `message:new` | `conv:{id}` | `{ message }` (bản ghi MongoDB đã persist) |
| `message:updated` | `conv:{id}` | `{ messageId, content, editedAt, reactions }` |
| `message:deleted` | `conv:{id}` | `{ messageId, mode, recalledAt? }` |
| `message:delivered` | `user:{senderId}` | `{ conversationId, clientMessageId, messageId, sentAt }` |
| `message:read` | `conv:{id}` | `{ conversationId, userId, lastReadMessageId, readAt }` |
| `typing:update` | `conv:{id}` | `{ conversationId, userId, isTyping }` |
| `conversation:updated` | `user:{memberId}` | `{ conversationId, lastMessagePreview, lastMessageAt, unreadCount }` |
| `user:presence` | Friends / active DM peers | `{ userId, isOnline, lastSeenAt }` |
| `notification:new` | `user:{recipientId}` | `{ notification, unreadCount }` |
| `call:incoming` | `user:{calleeId}` | `{ callId, conversationId, callType, caller, expiresAt }` |
| `call:accepted` | `conv:{id}` / `user:{callerId}` | `{ callId, acceptedBy, roomName }` |
| `call:rejected` | `user:{callerId}` | `{ callId, rejectedBy }` |
| `call:ended` | `conv:{id}` | `{ callId, reason, durationSeconds }` |
| `session:revoked` | `user:{userId}` | `{ reason: "BANNED" \| "SUSPENDED" \| "LOGOUT_ALL" }` → client ngắt kết nối & redirect `/login` |

---

## 3. Kiến trúc WebRTC (LiveKit SFU + Coturn)

- **Không dùng P2P Mesh** cho group video (tối đa **8 participant** ở v1 theo `call.max_group_participants`).
- **Topology:** `Client (LiveKit SDK)` ↔ `WSS/DTLS-SRTP` ↔ `LiveKit SFU` ↔ `STUN / Coturn TURN` (fallback khi NAT/symmetric firewall chặn kết nối trực tiếp).

### Call State Machine

```mermaid
stateDiagram-v2
    [*] --> INITIATED
    INITIATED --> RINGING: "Gui call:incoming (Redis TTL 45s)"
    RINGING --> ACTIVE: "Co it nhat 1 callee Accept"
    RINGING --> REJECTED: "Callee tu choi (1:1)"
    RINGING --> MISSED: "Het timeout 45s"
    RINGING --> ENDED: "Caller huy truoc khi nghe"
    ACTIVE --> ENDED: "Caller/Host ket thuc hoac room rong"
    RINGING --> FAILED: "Loi SFU/ha tang"
    ACTIVE --> FAILED: "Loi ket noi SFU"
    ENDED --> [*]
    REJECTED --> [*]
    MISSED --> [*]
    FAILED --> [*]
```

### Luồng cấp LiveKit Token & Xác minh Bảo mật

1. `realtime-service` **giữ độc quyền** `LIVEKIT_API_KEY` và `LIVEKIT_API_SECRET` (tuyệt đối không lộ xuống `apps/web`).
2. Trước khi phát token (`POST /calls/:id/accept` hoặc `POST /calls/:id/token`):
   - Kiểm tra `calls.status` thuộc `RINGING` / `ACTIVE` (từ chối room đã `ENDED`).
   - Kiểm tra user là thành viên `conversation_members` của cuộc gọi & không có quan hệ block (1:1).
   - Kiểm tra số lượng participant đang `JOINED < max_participants`.
3. **Grants trên LiveKit AccessToken:**
   - `identity`: `userId` (server-side, không nhận từ client).
   - `room`: `calls.room_name` (UUID ngẫu nhiên).
   - `roomJoin`: `true`, `canPublish`: `true`, `canSubscribe`: `true`, `canPublishData`: `true` (tắt `roomAdmin`, `roomCreate`).
   - **TTL ngắn:** `5 phút` (LiveKit SDK tự refresh khi hết hạn qua endpoint `/calls/:id/token` nếu còn quyền).
4. **LiveKit Webhook (`POST /api/v1/webhooks/livekit`):**
   - Dùng `WebhookReceiver` của `livekit-server-sdk` để xác minh chữ ký JWT trong header `Authorization` + SHA-256 body hash trước khi xử lý `participant_joined`, `participant_left`, `room_finished`.
   - Ghi nhận sự kiện vào `realtime.call_events`, tính chính xác `duration_seconds` và chốt `ENDED` khi room rỗng.
5. **Coturn Credentials:** Sử dụng `use-auth-secret` (HMAC-SHA1 time-limited credentials, TTL `1h`) — không dùng mật khẩu TURN tĩnh.
6. **Quyền riêng tư & E2EE tương lai:** Không ghi âm/ghi hình mặc định. Khi triển khai E2EE media ở Phase 11, dùng LiveKit E2EE (`Insertable Streams`) với khóa quản lý phía client — backend không giữ khóa giải mã.
