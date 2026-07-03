# Backend — VNVD webbt_v4

API server Node.js + Express, thay thế `localStorage` trong MVP Frontend.

## Khởi tạo (khi triển khai)

```bash
cd webbt_v4/Backend
npm install
cp .env.example .env
npm run dev
```

Server mặc định: `http://localhost:5000`

## API overview

| Nhóm | Prefix | Mô tả |
|------|--------|-------|
| Auth | `/api/auth` | register, login, logout, me |
| Services | `/api/services` | Danh sách dịch vụ / gói cước |
| Cart | `/api/cart` | Giỏ hàng theo user |
| Orders | `/api/orders` | Tạo & quản lý đơn hàng |
| Contact | `/api/contact` | Form liên hệ / tư vấn |

Chi tiết endpoint và mapping từ MVP xem [Structure.md](../Structure.md).

## Cấu trúc

```
Backend/
├── config/db.js
├── models/
├── controllers/
├── routes/
├── middlewares/
├── utils/
├── server.js
├── package.json
└── .env.example
```
