# Cấu trúc dự án VNVD — webbt_v4

Website dịch vụ số **VNVD** (Single Page Application), xây dựng bằng HTML/CSS/JavaScript thuần.  
Phiên bản hiện tại (**MVP**) chạy hoàn toàn trên trình duyệt, dùng `localStorage` làm kho dữ liệu tạm.  
Hai thư mục **FrontEnd** và **Backend** mô tả lộ trình tách giao diện và API server khi triển khai thực tế.

---

## Tổng quan repository

```
VNPT_InternWeb/
│
├── README.md                        # Giới thiệu repo
├── .vscode/
│   └── launch.json                  # Chạy webbt_v4/index.html trên Chrome
│
└── webbt_v4/                        # Dự án chính — VNVD v4
    ├── Structure.md                 # Tài liệu cấu trúc (file này)
    │
    ├── index.html                   # [MVP] Shell HTML — navbar, sections, modals
    ├── style.css                    # [MVP] Toàn bộ CSS (theme VNPT, responsive)
    ├── main.js                      # [MVP] UI core: navbar, particles, counter, scroll
    ├── pages.js                     # [MVP] SPA router + nội dung trang con
    ├── auth.js                      # [MVP] Đăng nhập / đăng ký / phân quyền
    ├── cart.js                      # [MVP] Giỏ hàng sidebar
    ├── admin.js                     # [MVP] Bảng điều khiển admin
    ├── chat.js                      # [MVP] Chatbot rule-based
    │
    ├── FrontEnd/                    # Cấu trúc Frontend mục tiêu (xem mục 1)
    └── Backend/                     # Cấu trúc API server mục tiêu (xem mục 2)
```

---

## Luồng dữ liệu hiện tại (MVP)

```
┌─────────────┐     DOM / Events      ┌──────────────────────────────────┐
│  index.html │ ◄────────────────────►│  main.js · pages.js · chat.js    │
└─────────────┘                       └──────────────────────────────────┘
       │                                        │
       │                                        ▼
       │                              ┌─────────────────┐
       └─────────────────────────────►│  auth.js        │
                                      │  cart.js        │──► localStorage
                                      │  admin.js       │    (vnvd_users,
                                      └─────────────────┘     vnvd_user,
                                                              vnvd_cart)
```

| Key localStorage | Module   | Mô tả |
|------------------|----------|-------|
| `vnvd_users`     | auth.js  | Danh sách tài khoản đã đăng ký |
| `vnvd_user`      | auth.js  | Phiên đăng nhập hiện tại |
| `vnvd_cart`      | cart.js  | Giỏ hàng của người dùng |

> **Lưu ý:** MVP không có server thật. Khi có Backend, các module trên sẽ gọi REST API thay vì ghi trực tiếp `localStorage`.

---

## 1. THƯ MỤC FRONTEND (GIAO DIỆN NGƯỜI DÙNG)

### 1.1. File MVP đang dùng (thư mục gốc `webbt_v4/`)

| File | Vai trò | Chi tiết |
|------|---------|----------|
| `index.html` | Layout shell | Header 2 tầng, hero, dịch vụ, gói cước, liên hệ, modals auth/cart/admin, chatbot |
| `style.css` | Stylesheet | Biến màu VNPT (#0066CC), grid, responsive ≤960px, trang con SPA (`.pg-*`) |
| `main.js` | UI core | Lucide icons, particles, navbar scroll, hamburger, smooth scroll, counter animation, reveal on scroll |
| `pages.js` | SPA router | Hash routing (`#gioi-thieu`, `#dich-vu-cloud`…), render nội dung trang con từ object `PAGES` |
| `auth.js` | Xác thực | Login/register modal, validation, password strength, user dropdown, export `window.VNVDAuth` |
| `cart.js` | Giỏ hàng | Thêm/xóa/sửa số lượng, sidebar, badge, checkout demo, export `window.VNVDCart` |
| `admin.js` | Quản trị | Chỉ `role='admin'`, bảng users / dịch vụ / đơn hàng |
| `chat.js` | Chatbot | Trả lời theo keyword (cloud, bảo mật, báo giá…), không gọi AI thật |

**Thứ tự load script** (cuối `index.html`):

```
pages.js → main.js → chat.js → cart.js → auth.js → admin.js
```

### 1.2. Cấu trúc FrontEnd mục tiêu (khi tách thư mục)

```
webbt_v4/FrontEnd/
│
├── public/                          # Tài nguyên phân phối trực tiếp
│   ├── favicon.ico                  # Icon tab trình duyệt
│   └── robots.txt                   # Cấu hình SEO
│
├── assets/                          # Tài nguyên tĩnh
│   ├── fonts/                       # Font tùy chỉnh (hiện dùng Google Fonts CDN)
│   ├── icons/                       # SVG icon nội bộ (hiện dùng Lucide CDN)
│   └── images/                      # Banner, logo, ảnh dịch vụ
│
├── styles/
│   ├── variables.css                # Biến màu, spacing, breakpoint
│   ├── layout.css                   # Header, footer, grid
│   ├── components.css               # Card, modal, button, form
│   ├── pages.css                    # Trang con SPA (.pg-*)
│   └── main.css                     # Entry — @import các file trên
│
├── js/
│   ├── core/
│   │   └── main.js                  # ← main.js hiện tại
│   ├── modules/
│   │   ├── pages.js                 # ← pages.js — SPA router
│   │   ├── auth.js                  # ← auth.js
│   │   ├── cart.js                  # ← cart.js
│   │   ├── admin.js                 # ← admin.js
│   │   └── chat.js                  # ← chat.js
│   ├── services/                    # Kết nối Backend (thay localStorage)
│   │   ├── api.js                   # Fetch wrapper, base URL, JWT header
│   │   ├── authApi.js               # POST /api/auth/login, register, logout
│   │   ├── productApi.js            # GET /api/services, /api/services/:id
│   │   ├── cartApi.js               # GET/PUT/DELETE /api/cart
│   │   └── orderApi.js              # POST /api/orders
│   └── utils/
│       └── formatPrice.js           # 150000 → "150.000 ₫"
│
├── index.html                       # Entry HTML
├── .env.example                     # VITE_API_URL=http://localhost:5000
└── README.md                        # Hướng dẫn chạy Frontend
```

### 1.3. Mapping MVP → FrontEnd mục tiêu

| File hiện tại | Vị trí mục tiêu |
|---------------|-----------------|
| `style.css` | `styles/` (tách theo module) |
| `main.js` | `js/core/main.js` |
| `pages.js` | `js/modules/pages.js` |
| `auth.js` | `js/modules/auth.js` |
| `cart.js` | `js/modules/cart.js` |
| `admin.js` | `js/modules/admin.js` |
| `chat.js` | `js/modules/chat.js` |

---

## 2. THƯ MỤC BACKEND (HỆ THỐNG XỬ LÝ & CƠ SỞ DỮ LIỆU)

Backend cung cấp REST API thay thế `localStorage`, hỗ trợ xác thực JWT, lưu trữ DB và quản trị dịch vụ/đơn hàng.

### 2.1. Cấu trúc thư mục

```
webbt_v4/Backend/
│
├── config/
│   └── db.js                        # Kết nối MongoDB / PostgreSQL / MySQL
│
├── models/                          # Schema cơ sở dữ liệu
│   ├── User.js                      # email, passwordHash, role (user|admin), profile
│   ├── Service.js                   # id, name, price, category, description
│   ├── Cart.js                      # userId, items[{ serviceId, qty, price }]
│   └── Order.js                     # userId, items, total, status, createdAt
│
├── controllers/                     # Logic nghiệp vụ
│   ├── authController.js            # register, login, logout, getProfile
│   ├── serviceController.js         # CRUD dịch vụ / gói cước
│   ├── cartController.js            # getCart, addItem, updateQty, clear
│   ├── orderController.js           # createOrder, listOrders, updateStatus
│   └── contactController.js         # form liên hệ / đăng ký tư vấn
│
├── routes/                          # Định tuyến API
│   ├── authRoutes.js                # /api/auth/*
│   ├── serviceRoutes.js             # /api/services/*
│   ├── cartRoutes.js                # /api/cart/*
│   ├── orderRoutes.js               # /api/orders/*
│   └── contactRoutes.js             # /api/contact
│
├── middlewares/
│   ├── authMiddleware.js            # Xác thực JWT
│   └── adminMiddleware.js           # Chỉ role admin
│
├── utils/
│   ├── hashPassword.js              # bcrypt hash / compare
│   └── sendEmail.js                 # Gửi email xác nhận đơn / tư vấn
│
├── .env.example                     # Mẫu biến môi trường
├── package.json                     # express, mongoose/pg, jsonwebtoken, bcrypt…
├── server.js                        # Entry — khởi động Express (port 5000)
└── README.md                        # Hướng dẫn chạy Backend
```

### 2.2. API endpoints dự kiến

| Method | Endpoint | Thay thế MVP | Mô tả |
|--------|----------|--------------|-------|
| POST | `/api/auth/register` | `auth.js` → `vnvd_users` | Đăng ký tài khoản |
| POST | `/api/auth/login` | `auth.js` → `vnvd_user` | Đăng nhập, trả JWT |
| POST | `/api/auth/logout` | `logoutBtn` | Hủy phiên |
| GET | `/api/auth/me` | `VNVDAuth.getCurrentUser()` | Thông tin user hiện tại |
| GET | `/api/services` | `admin.js` SERVICES + trang chủ | Danh sách dịch vụ |
| GET | `/api/services/:id` | Chi tiết dịch vụ | Một dịch vụ / gói |
| GET | `/api/cart` | `vnvd_cart` | Giỏ hàng của user |
| PUT | `/api/cart` | `cart.js` add/update | Cập nhật giỏ |
| DELETE | `/api/cart` | `clearCartBtn` | Xóa giỏ |
| POST | `/api/orders` | `checkoutBtn` | Tạo đơn hàng |
| GET | `/api/orders` | `admin.js` orders tab | Danh sách đơn (admin) |
| GET | `/api/users` | `admin.js` users tab | Quản lý user (admin) |
| POST | `/api/contact` | Form liên hệ `main.js` | Gửi yêu cầu tư vấn |

### 2.3. Biến môi trường (`.env.example`)

```env
PORT=5000
DATABASE_URL=mongodb://localhost:27017/vnvd
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:5500
SMTP_HOST=smtp.example.com
SMTP_USER=
SMTP_PASS=
```

---

## 3. CÁCH CHẠY DỰ ÁN

### MVP (hiện tại)

1. Mở `webbt_v4/index.html` trực tiếp trên trình duyệt, **hoặc**
2. Dùng Live Server / VS Code **"Chạy Web (Chrome)"** (`.vscode/launch.json`).

Không cần cài đặt npm. Dữ liệu lưu trong `localStorage` trình duyệt.

### Tài khoản demo (auth.js)

| Email | Mật khẩu | Role |
|-------|----------|------|
| `admin@vnvd.vn` | `admin123` | admin |
| (tự đăng ký) | — | user |

### Khi có Backend

```bash
# Terminal 1 — Backend
cd webbt_v4/Backend
npm install
cp .env.example .env    # chỉnh DATABASE_URL, JWT_SECRET
npm run dev             # http://localhost:5000

# Terminal 2 — Frontend (Live Server hoặc static server)
cd webbt_v4/FrontEnd
# phục vụ index.html, cấu hình VITE_API_URL trỏ tới :5000
```

---

## 4. LỘ TRÌNH PHÁT TRIỂN

| Giai đoạn | Nội dung | Trạng thái |
|-----------|----------|------------|
| **v4 MVP** | SPA HTML/CSS/JS, localStorage, chatbot demo | ✅ Hoàn thành |
| **v4.1** | Tách file vào `FrontEnd/`, tách CSS module | 🔲 Kế hoạch |
| **v4.2** | Scaffold Backend Express + MongoDB | 🔲 Kế hoạch |
| **v4.3** | auth.js / cart.js gọi API thay localStorage | 🔲 Kế hoạch |
| **v4.4** | Admin CRUD dịch vụ & đơn hàng qua API | 🔲 Kế hoạch |
| **v5** | Build tool (Vite), TypeScript, deploy CI/CD | 🔲 Tương lai |

---

## 5. PHỤ THUỘC BÊN NGOÀI (CDN)

| Thư viện | URL | Dùng trong |
|----------|-----|------------|
| Google Fonts — Be Vietnam Pro | fonts.googleapis.com | `index.html` |
| Lucide Icons | unpkg.com/lucide | `index.html`, toàn bộ UI |

---

*Tài liệu cập nhật theo codebase `webbt_v4` — VNVD Intern Web.*
