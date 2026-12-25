# Vòng Tròn — Frontend (Next.js 16 App Router)

Kiến trúc production chuẩn Next.js 16 App Router, tách rõ **Server Components** / **Client Components**, **Route Groups**, **Private Folders**, **Axios** (auto single-flight 401 refresh), **SSR API client**, **Redux Toolkit** và **TanStack React Query**.

## Cấu trúc thư mục

```text
src/
├── proxy.ts                    # Next.js 16 Proxy (Security headers, Correlation ID, CSRF cookie, route guards)
├── app/
│   ├── layout.tsx              # Root layout (Be Vietnam Pro + Inter, AppProviders)
│   ├── globals.css             # Tailwind CSS v4 + design tokens
│   ├── (auth)/                 # Route Group Auth (URL không có /auth)
│   │   ├── layout.tsx          # Layout dùng chung cho Auth
│   │   ├── _components/        # Private folder (Client Forms: Login, Register, Verify, Forgot, Onboarding)
│   │   ├── login/page.tsx      # Server Component (+ metadata)
│   │   ├── register/page.tsx
│   │   ├── verify-email/page.tsx
│   │   ├── forgot-password/page.tsx
│   │   └── onboarding/page.tsx
│   ├── (main)/                 # Route Group mạng xã hội chính
│   │   ├── _components/        # Private folder (Client Views)
│   │   ├── page.tsx            # SSR fetch /config/public
│   │   ├── explore/page.tsx
│   │   ├── reels/page.tsx
│   │   ├── messages/page.tsx
│   │   ├── notifications/page.tsx
│   │   ├── bookmarks/page.tsx
│   │   ├── communities/page.tsx & [slug]/page.tsx
│   │   ├── profile/page.tsx
│   │   ├── u/[username]/page.tsx  # SSR prefetch public profile
│   │   ├── post/[id]/page.tsx     # SSR prefetch post
│   │   └── settings/page.tsx
│   └── (admin)/admin/          # Route Group quản trị tách biệt
│       ├── layout.tsx          # AdminAuthGate + Admin shell
│       ├── _components/        # Private folder (Admin Client Views)
│       ├── page.tsx, users/, roles/, reports/, settings/, audit-logs/
├── lib/http/
│   ├── axios-client.ts         # Axios + CSRF + single-flight 401 refresh queue + in-memory Bearer token
│   ├── server-api.ts           # SSR fetch helper (forward cookies + auto refresh retry)
│   └── api-error.ts
├── services/                   # Typed API services (auth, social, admin)
├── hooks/                      # useAuth, useToast, hooks/queries/* (TanStack React Query)
├── store/                      # Redux Toolkit (makeStore, slices: auth, ui, call)
├── components/                 # Shared UI, Aceternity UI, layout, CallOverlay, AdminAuthGate
├── providers/AppProviders.tsx  # Redux Provider + QueryClientProvider + MotionConfig + Toaster + CallOverlay
├── styles/tokens.css           # Light/Dark CSS variables
└── types/contracts.ts
```

## Chạy local

```bash
npm install
npm run dev       # http://localhost:3100
npm run typecheck
npm run build
```
