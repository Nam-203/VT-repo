# UI/UX Design System — Modern Editorial Minimal

Tài liệu thiết lập hệ thống nhận diện riêng cho **Social Network Platform** — sạch, độ tương phản cao, tối ưu đọc tiếng Việt có dấu lâu không mỏi mắt, hỗ trợ mượt mà Light Mode & Dark Mode.

---

## 1. Triết lý thẩm mỹ

- **Phong cách:** Modern Editorial Minimal — nền thoáng, typography rõ phân cấp, nhấn màu có tiết chế để nội dung (chữ, ảnh, video Reels) nổi bật.
- **Khác biệt nhận diện:** Không sao chép bảng màu xanh chim cũ hay bố cục X/Twitter pixel-perfect. Dùng cặp màu **Cobalt Indigo (`#2563EB`)** + **Teal Emerald (`#0D9488`)** trên nền **Warm White (`#FAFAFA`)** / **Deep Slate (`#0B0F19`)**.
- **Tối ưu tiếng Việt:** Ưu tiên `Be Vietnam Pro` cho tiêu đề, UI controls và nội dung tiếng Việt nhờ dấu thanh rõ ràng, khoảng mở chữ rộng; `Inter` cho số liệu/tabular-nums và fallback.

---

## 2. Design Tokens (CSS Variables)

### 2.1. Bảng màu Light Mode & Dark Mode

```css
:root {
  /* Surfaces */
  --bg-canvas: #fafafa;
  --bg-surface: #ffffff;
  --bg-surface-elevated: #ffffff;
  --bg-surface-muted: #f3f4f6;
  --bg-overlay: rgba(15, 23, 42, 0.55);

  /* Borders */
  --border-subtle: #e5e7eb;
  --border-strong: #d1d5db;

  /* Typography */
  --text-primary: #0f172a;
  --text-secondary: #475569;
  --text-muted: #64748b;
  --text-inverse: #ffffff;

  /* Brand & Accent */
  --accent-primary: #2563eb;
  --accent-primary-hover: #1d4ed8;
  --accent-primary-soft: #eff6ff;
  --accent-secondary: #0d9488;
  --accent-secondary-soft: #f0fdfa;

  /* Semantic */
  --success: #16a34a;
  --success-soft: #f0fdf4;
  --warning: #d97706;
  --warning-soft: #fffbeb;
  --danger: #dc2626;
  --danger-soft: #fef2f2;
  --info: #0284c7;
  --info-soft: #f0f9ff;

  /* Interaction Counters */
  --like-active: #e11d48;
  --repost-active: #0d9488;
  --bookmark-active: #2563eb;

  /* Radius */
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 14px;
  --radius-xl: 20px;
  --radius-full: 9999px;

  /* Elevation */
  --shadow-xs: 0 1px 2px rgba(15, 23, 42, 0.04);
  --shadow-sm: 0 2px 8px rgba(15, 23, 42, 0.06);
  --shadow-md: 0 8px 24px rgba(15, 23, 42, 0.10);
  --shadow-lg: 0 16px 40px rgba(15, 23, 42, 0.16);

  /* Z-index Scale */
  --z-base: 0;
  --z-sticky: 20;
  --z-bottom-nav: 30;
  --z-dropdown: 40;
  --z-drawer: 50;
  --z-modal: 60;
  --z-call-overlay: 70;
  --z-toast: 80;

  /* Motion */
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --duration-fast: 120ms;
  --duration-normal: 200ms;
  --duration-slow: 320ms;
}

.dark {
  --bg-canvas: #0b0f19;
  --bg-surface: #111827;
  --bg-surface-elevated: #172033;
  --bg-surface-muted: #1e293b;
  --bg-overlay: rgba(2, 6, 23, 0.72);

  --border-subtle: #1f2937;
  --border-strong: #334155;

  --text-primary: #f8fafc;
  --text-secondary: #cbd5e1;
  --text-muted: #94a3b8;
  --text-inverse: #0f172a;

  --accent-primary: #3b82f6;
  --accent-primary-hover: #60a5fa;
  --accent-primary-soft: rgba(59, 130, 246, 0.14);
  --accent-secondary: #14b8a6;
  --accent-secondary-soft: rgba(20, 184, 166, 0.14);

  --success-soft: rgba(22, 163, 74, 0.16);
  --warning-soft: rgba(217, 119, 6, 0.16);
  --danger-soft: rgba(220, 38, 38, 0.16);
  --info-soft: rgba(2, 132, 199, 0.16);
}
```

### 2.2. Typography Scale

| Token | Font | Size / Line-height | Weight | Sử dụng |
|---|---|---|---|---|
| `display` | `Be Vietnam Pro` | `28px / 36px` | `700` | Landing hero, KPI Admin |
| `h1` | `Be Vietnam Pro` | `22px / 30px` | `700` | Tiêu đề trang |
| `h2` | `Be Vietnam Pro` | `18px / 26px` | `600` | Tiêu đề section, modal |
| `body` | `Be Vietnam Pro`, `Inter` | `15px / 23px` | `400` | Nội dung post, reply (dễ đọc dấu tiếng Việt) |
| `body-sm` | `Be Vietnam Pro`, `Inter` | `14px / 20px` | `400` | Tin nhắn, mô tả phụ |
| `caption` | `Inter` | `12px / 16px` | `500` | Timestamp, counter, badge |
| `mono` | `JetBrains Mono` | `13px / 18px` | `400` | Audit log ID, code block |

### 2.3. Spacing Scale
Sử dụng lưới **4px**: `4, 8, 12, 16, 20, 24, 32, 40, 48, 64px`. Khoảng cách giữa các card trên feed: `0px` (border `1px` tinh gọn) hoặc `12px` dạng floating card tùy section (Desktop feed ưu tiên border phẳng kiểu editorial).

---

## 3. Responsive Layout Blueprints

### 3.1. Desktop (`>= 1280px`) — 3 cột

```text
+--------------------+----------------------------------+----------------------+
| Left Sidebar       | Main Content                     | Right Sidebar        |
| 248px (sticky)     | max-width 680px (flex-1)         | 300px (sticky)       |
|                    |                                  |                      |
| - Logo             | - Sticky Header / Tabs           | - Search Box         |
| - Trang chu        | - Inline Post Composer           | - Trending Viet Nam  |
| - Kham pha         | - Feed / Thread / Profile        | - Goi y theo doi     |
| - Reels            |   / Community / Settings         | - Cong dong noi bat  |
| - Thong bao (badge)|                                  |                      |
| - Tin nhan (badge) |                                  | (An o /messages,     |
| - Da luu           |                                  |  /reels, /calls)     |
| - Cong dong        |                                  |                      |
| - Ho so            |                                  |                      |
| - Cai dat          |                                  |                      |
| - [Dang bai] CTA   |                                  |                      |
| - User Card        |                                  |                      |
+--------------------+----------------------------------+----------------------+
```

- **Chế độ `/reels` trên desktop:** Nền tối cinema (`#0B0F19`), video khung dọc `9:16` căn giữa (max height `calc(100vh - 32px)`), cột nút tương tác (Like, Comment, Bookmark, Share, Mute/Unmute) nằm sát bên phải video, điều hướng lên/xuống bằng phím mũi tên hoặc nút.
- **Chế độ `/messages` trên desktop:** Ẩn Right Sidebar; Main chia 2 cột (`320px` danh sách conversation + `flex-1` khung chat).
- **Chế độ `apps/admin`:** Layout Sidebar trái `240px` + Topbar (`60px`, breadcrumb, theme toggle, admin menu) + vùng làm việc full-width tối đa `1440px`.

### 3.2. Tablet (`768px – 1279px`)
- Left Sidebar thu gọn còn **icon rail `72px`** (kèm tooltip).
- Right Sidebar ẩn dưới `1024px` (Search & Trending chuyển vào `/explore`).

### 3.3. Mobile (`320px – 767px`)
- Không tràn ngang ở `320px`.
- Top header `52px` (tự ẩn nhẹ khi cuộn xuống).
- **Bottom Navigation cố định `56px` + `env(safe-area-inset-bottom)`:**
  1. `Trang chủ` (`/home`)
  2. `Khám phá` (`/explore`)
  3. `Reels` (`/reels`)
  4. `Thông báo` (`/notifications` + badge)
  5. `Tin nhắn` (`/messages` + badge)
- Các mục phụ (Profile, Bookmarks, Communities, Settings, Theme, Logout) nằm trong Drawer mở từ avatar góc trên trái.
- Nút **Đăng bài** dạng Floating Action Button (FAB) phía trên Bottom Nav ở `/home`.
- `/messages/[id]` và `/calls/[id]` ẩn Bottom Nav để tối ưu không gian bàn phím & video.
- `/reels` chiếm `100dvh` dùng CSS `scroll-snap-type: y mandatory`, không để Bottom Nav che caption/nút.

---

## 4. Kiến trúc Component dùng chung (`src/components/`)

- **Aceternity UI (`src/components/aceternity/`, `motion/react`):** Áp dụng có chọn lọc cho micro-interactions mượt (`MotionConfig reducedMotion="user"`): `Spotlight`, `GridBackground`, `TextGenerateEffect`, `CardHoverEffect` (`layoutId` spring highlight), `MovingBorderButton`, `BentoGrid`. Không lạm dụng hiệu ứng nặng trên feed/chat cuộn dài để giữ hiệu năng di động.

### 4.1. Primitives (`src/components/ui/`, Tailwind v4 + Design Tokens)
`Button`, `IconButton`, `Input`, `Textarea`, `Select`, `Switch`, `Checkbox`, `Avatar`, `Badge`, `Tooltip`, `Dialog`, `Drawer` (mobile bottom sheet), `DropdownMenu`, `Popover`, `Tabs`, `Toast`, `Skeleton`, `EmptyState`, `ErrorState`, `Spinner`, `Pagination`.

### 4.2. Domain Components
| Component | App sử dụng | Trách nhiệm chính |
|---|---|---|
| `AppShell`, `SidebarNav`, `MobileBottomNav` | `web` | Khung điều hướng responsive, badges realtime |
| `PostComposer` | `web` | Bộ soạn text/thread/poll/image/video, đếm ký tự lấy từ `system_settings`, nhắc @mention/#hashtag |
| `PostCard`, `ThreadLine`, `MediaGrid` | `web` | Hiển thị text, 1–4 ảnh (lightbox), poll, quote card, content warning overlay, thanh tương tác optimistic |
| `ReelsPlayer` | `web` | `hls.js` adaptive player, autoplay khi vào viewport (IntersectionObserver), preload clip kế tiếp, controls dọc |
| `UserCard`, `FollowButton` | `web` | Xử lý các trạng thái `Follow` / `Following` / `Requested` / `Blocked` |
| `ChatThread`, `MessageBubble`, `TypingIndicator` | `web` | Virtualized list tin nhắn, reply/reaction/recall, trạng thái `sending/sent/delivered/read/failed` |
| `CallOverlay`, `VideoGrid` | `web` | Pop-up incoming call toàn cục, điều khiển LiveKit tracks, grid 1–8 người, chất lượng mạng |
| `AdminDataTable`, `StatusBadge`, `BanUserModal` | `admin` | Bảng dữ liệu filter/sort/pagination server-side, modal ban/suspend yêu cầu nhập lý do bắt buộc |

---

## 5. Quy chuẩn States, Optimistic UI & Accessibility

- **Loading State:** Mọi màn hình danh sách/profile/chi tiết phải dùng `Skeleton` khớp hình dáng layout (tránh spinner giữa màn hình trắng gây giật CLS).
- **Empty State:** Icon tinh gọn + 1 câu giải thích tiếng Việt rõ ràng + 1 CTA hợp ngữ cảnh (vd *"Bạn chưa theo dõi ai — Khám phá tài khoản nổi bật"*).
- **Error State:** Thông báo thân thiện (không lộ stack trace / mã SQL), kèm nút **Thử lại**.
- **Optimistic UI & Rollback:** Áp dụng cho `Like`, `Repost`, `Bookmark`, `Follow`, `Mark as Read`:
  1. Cập nhật cache TanStack Query ngay lập tức (0ms feel).
  2. Snapshot trạng thái trước đó trong `onMutate`.
  3. Khi API trả lỗi → khôi phục snapshot trong `onError` + hiển thị `Toast` giải thích ngắn gọn (vd lỗi bị block, lỗi mạng).
- **Accessibility (WCAG 2.1 AA):** Tương phản màu tối thiểu `4.5:1`, tất cả nút icon có `aria-label`, điều hướng bàn phím đầy đủ (`Escape` đóng Dialog/Drawer, `Tab` focus ring rõ ràng), `prefers-reduced-motion` tắt transition dài.
