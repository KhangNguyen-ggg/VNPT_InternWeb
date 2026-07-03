# FrontEnd — VNVD webbt_v4

Thư mục này mô tả **cấu trúc Frontend mục tiêu** khi tách code từ thư mục gốc `webbt_v4/`.

## Hiện trạng

Các file MVP đang nằm ở thư mục cha:

| File gốc | Module |
|----------|--------|
| `../index.html` | Shell HTML |
| `../style.css` | Stylesheet |
| `../main.js` | UI core |
| `../pages.js` | SPA router |
| `../auth.js` | Xác thực |
| `../cart.js` | Giỏ hàng |
| `../admin.js` | Quản trị |
| `../chat.js` | Chatbot |

## Chạy nhanh (MVP)

Mở `../index.html` bằng trình duyệt hoặc Live Server.  
Chi tiết đầy đủ xem [Structure.md](../Structure.md).

## Cấu trúc mục tiêu

```
FrontEnd/
├── public/
├── assets/
├── styles/
├── js/
│   ├── core/
│   ├── modules/
│   ├── services/
│   └── utils/
├── index.html
└── .env.example
```

Khi migrate, cập nhật đường dẫn script trong `index.html` và `.vscode/launch.json`.
