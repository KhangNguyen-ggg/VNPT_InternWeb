my-ecommerce-project/
│
├── .gitignore                   # Chặn các file rác và file bảo mật (.env) khi push lên Git
├── README.md                    # Hướng dẫn tổng quan cách cài đặt và chạy dự án
│
├─────────────────────────────────────────────────────────────────────────────
│ 1. THƯ MỤC FRONTEND (GIAO DIỆN NGƯỜI DÙNG)
├─────────────────────────────────────────────────────────────────────────────
├── frontend/
│   ├── public/                  # Tài nguyên phân phối trực tiếp cho trình duyệt
│   │   ├── favicon.ico          # Biểu tượng website trên tab trình duyệt
│   │   ├── logo.png             # Logo chính của thương hiệu
│   │   └── robots.txt           # Cấu hình chuẩn SEO cho Google Bot
│   │
│   ├── src/                     # Toàn bộ mã nguồn cốt lõi của Frontend
│   │   ├── assets/              # Tài nguyên tĩnh được tối ưu khi đóng gói
│   │   │   ├── fonts/           # Phông chữ tùy chỉnh (Roboto, Inter...)
│   │   │   ├── icons/           # Icon SVG (giỏ hàng, tìm kiếm, mạng xã hội)
│   │   │   └── styles/          # Cấu hình CSS toàn cục, màu sắc chủ đạo (Variables)
│   │   │
│   │   ├── components/          # Các thành phần giao diện tái sử dụng
│   │   │   ├── common/          # Các thành phần nhỏ, cơ bản
│   │   │   │   ├── Button.js    # Nút bấm chung (Mua hàng, Thêm vào giỏ)
│   │   │   │   └── Input.js     # Ô nhập liệu (Nhập email, nhập địa chỉ)
│   │   │   ├── layout/          # Khung giao diện cố định
│   │   │   │   ├── Header.js    # Thanh menu điều hướng, thanh tìm kiếm
│   │   │   │   └── Footer.js    # Thông tin liên hệ, bản quyền cửa hàng
│   │   │   └── product/         # Thành phần liên quan đến sản phẩm
│   │   │       ├── ProductCard.js  # Thẻ hiển thị nhanh 1 sản phẩm
│   │   │       └── ProductGrid.js  # Lưới hiển thị danh sách nhiều sản phẩm
│   │   │
│   │   ├── pages/               # Giao diện của từng trang riêng biệt
│   │   │   ├── Home.js          # Trang chủ (Banner quảng cáo, sản phẩm nổi bật)
│   │   │   ├── ProductDetail.js # Trang chi tiết (Cấu hình, giá, nút chọn số lượng)
│   │   │   ├── Cart.js          # Trang giỏ hàng (Xem danh sách, sửa số lượng)
│   │   │   └── Checkout.js      # Trang điền thông tin giao hàng và bấm thanh toán
│   │   │
│   │   ├── services/            # Nơi xử lý kết nối dữ liệu sang Backend
│   │   │   ├── api.js           # Cấu hình Axios/Fetch chung (Base URL)
│   │   │   ├── productApi.js    # Hàm gọi API lấy danh sách, chi tiết sản phẩm
│   │   │   └── orderApi.js      # Hàm gửi thông tin đơn hàng về server
│   │   │
│   │   ├── store/               # Quản lý dữ liệu lưu trữ tạm thời ở Frontend
│   │   │   └── CartContext.js   # Lưu trạng thái giỏ hàng (để cập nhật số lượng icon giỏ)
│   │   │
│   │   ├── utils/               # Các hàm bổ trợ logic giao diện
│   │   │   └── formatPrice.js   # Hàm tự động đổi số thành định dạng tiền tệ (vd: 150000 -> 150.000đ)
│   │   │
│   │   ├── App.js               # File cấu hình định tuyến (Routing) các trang
│   │   └── index.js             # File khởi tạo chạy Frontend
│   │
│   ├── .env.example             # File mẫu chứa URL của Backend (REACT_APP_API_URL=http://localhost:5000)
│   ├── package.json             # Khai báo các thư viện sử dụng ở Frontend
│   └── README.md                # Hướng dẫn chạy riêng phần Frontend
│
├─────────────────────────────────────────────────────────────────────────────
│ 2. THƯ MỤC BACKEND (HỆ THỐNG XỬ LÝ & CƠ SỞ DỮ LIỆU)
├─────────────────────────────────────────────────────────────────────────────
└── backend/
    ├── config/                  # Cấu hình hệ thống cốt lõi
    │   └── db.js                # Kết nối Cơ sở dữ liệu (MongoDB, MySQL, PostgreSQL)
    │
    ├── models/                  # Định nghĩa cấu trúc bảng (Schema) trong Database
    │   ├── Product.js           # Cấu trúc sản phẩm (Tên, giá, ảnh, số lượng kho)
    │   ├── User.js              # Cấu trúc tài khoản (Tên, email, mật khẩu mã hóa)
    │   └── Order.js             # Cấu trúc đơn hàng (Khách mua, tổng tiền, trạng thái)
    │
    ├── controllers/             # Nơi viết code xử lý logic nghiệp vụ chính
    │   ├── productController.js # Xử lý lấy danh sách sản phẩm, bộ lọc tìm kiếm
    │   └── orderController.js   # Xử lý tính toán hóa đơn, tạo mã đơn hàng mới
    │
    ├── routes/                  # Định tuyến các đường dẫn API cho Frontend gọi
│   ├── productRoutes.js     # Đường dẫn URL dạng: /api/products, /api/products/:id
    │   └── orderRoutes.js       # Đường dẫn URL dạng: /api/orders (Tạo đơn hàng)
    │
    ├── middlewares/             # Các bộ lọc kiểm tra an toàn trước khi vào Controller
    │   └── authMiddleware.js    # Kiểm tra khách đã đăng nhập chưa thì mới cho mua hàng
    │
    ├── utils/                   # Các hàm bổ trợ xử lý logic phía server
    │   └── sendEmail.js         # Hàm tự động gửi email thông báo hóa đơn cho khách
    │
    ├── .env.example             # File mẫu chứa chuỗi kết nối DB, mã bí mật JWT, API Key thanh toán
    ├── package.json             # Khai báo các thư viện sử dụng ở Backend (Express, Mongoose...)
    └── server.js                # File chạy chính của Backend để mở cổng Server (Port 5000)