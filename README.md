<div align="center">
  <img src="./public/images/lhu-logo.png" alt="Trường Đại học Lạc Hồng" height="72" />
  <h1>🥗 SmartMeal VN</h1>
  <p><strong>Hệ Thống Quản Lý Thực Đơn Dinh Dưỡng Cá Nhân Hóa &amp; Tối Ưu Chi Tiêu Đi Chợ Thông Minh</strong></p>
  <p><em>Đồ án Tốt nghiệp • Khoa Công nghệ Thông tin — Trường Đại học Lạc Hồng (LHU)</em></p>
  <p>🌐 <strong>Demo Trực Tuyến (Vercel):</strong> <a href="https://doantotng.vercel.app/" target="_blank">https://doantotng.vercel.app/</a></p>
</div>

---

## 📌 1. Giới thiệu Đề tài

**SmartMeal VN** là nền tảng ứng dụng web toàn diện hỗ trợ người dùng Việt Nam lên kế hoạch bữa ăn chuẩn dinh dưỡng (BMR/TDEE/Macro), tự động thích ứng với lịch ăn chay Âm lịch (Mùng 1 & Rằm), bảo vệ an toàn sức khỏe trước dị ứng thực phẩm, đồng thời tối ưu hóa chi phí đi chợ hàng tuần thông qua việc đối chiếu tồn kho Tủ lạnh thông minh, so sánh đơn giá thực tế giữa các chuỗi siêu thị/chợ và quét hóa đơn tự động (OCR).

### Giá trị giải quyết thực tiễn
- **Cá nhân hóa dinh dưỡng y khoa:** Tự động tính chỉ số BMR, TDEE và phân bổ tỷ lệ Đạm (Protein) – Tinh bột (Carbs) – Chất béo (Fat) theo thể trạng và mục tiêu tập luyện.
- **Văn hóa ẩm thực Việt & Lịch Vạn Niên:** Tích hợp bộ lịch Âm dương Việt Nam & 24 Tiết khí thời gian thực, tự động nhắc nhở và gợi ý thực đơn Chay giàu đạm thực vật vào ngày Mùng 1 và Rằm (15 ÂL).
- **Khóa cứng dị ứng 3 lớp:** Loại bỏ triệt để mọi công thức chứa thành phần gây dị ứng của từng cá nhân trên toàn bộ Kho món ăn, Lịch đi chợ và Trợ lý AI; hỗ trợ gợi ý nguyên liệu thay thế tương đương Đạm.
- **Chống lãng phí & Tiết kiệm ngân sách:** Lên lịch đi chợ theo tháng, tự động cộng dồn định lượng nguyên liệu, trừ đi lượng còn hạn trong Tủ lạnh ảo, đối chiếu giá giữa **Bách Hóa Xanh**, **WinMart+**, **Chợ Dân Sinh** và xuất danh sách PDF.

---

## 🏗️ 2. Kiến trúc Hệ thống & Công nghệ Sử dụng

Hệ thống được thiết kế theo mô hình **Kiến trúc 3 tầng (3-Tier Architecture)** tách biệt rõ ràng giữa giao diện người dùng, tầng xử lý nghiệp vụ bảo mật và tầng lưu trữ toàn vẹn dữ liệu:

```mermaid
flowchart LR
    subgraph Client["Tầng Giao Diện (Frontend SPA)"]
        LP["Landing Page & Video Tour"]
        UP["User Portal (8 Phân hệ)"]
        AP["Admin Portal (7 Phân hệ)"]
    end

    subgraph Server["Tầng Nghiệp Vụ & Bảo Mật (Backend NestJS)"]
        JWT["JwtAuthGuard & RolesGuard (RBAC)"]
        SVC["9 Domain Modules (Auth, Recipes, Pantry, Grocery, Budget, MealPlans, User, Admin, AI)"]
        MAIL["Nodemailer SMTP (OTP Quên mật khẩu)"]
    end

    subgraph DB["Tầng Cơ Sở Dữ Liệu (MS SQL Server 2019)"]
        SP["Hệ thống Stored Procedures (TRY...CATCH + ACID Transaction)"]
        TBL["Bảng dữ liệu quan hệ (Cô lập theo UserId)"]
    end

    Client <-->|"RESTful JSON API + Bearer JWT"| Server
    Server <-->|"TypeORM Parameterized EXEC sp_..."| DB
```

### Bảng Công nghệ (Tech Stack)

| Phân tầng | Công nghệ / Thư viện | Vai trò trong dự án |
| :--- | :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite 5 | Xây dựng Single Page Application tốc độ cao, định tuyến mượt mà |
| **UI & Biểu đồ** | Tailwind CSS, Lucide Icons | Thiết kế Responsive Desktop/Mobile, hỗ trợ chế độ Sáng/Tối (`Dark/Light Mode`) |
| **Backend API** | NestJS 10, TypeScript, TypeORM | Kiến trúc Module hóa, kiểm soát xác thực, phân quyền RBAC và gọi Stored Procedures |
| **Cơ sở dữ liệu** | Microsoft SQL Server 2019 | Lưu trữ quan hệ, xử lý giao dịch ACID qua Stored Procedures, chống xung đột dữ liệu |
| **Dịch vụ tích hợp** | Google Gemini API, Gmail SMTP | Tư vấn dinh dưỡng thực tế, bóc tách hóa đơn OCR và gửi mã OTP khôi phục mật khẩu |

---

## 🧩 3. Chức năng Chi tiết theo Phân hệ

### 👤 Phân hệ Người dùng (User Portal)
1. **Xác thực & Thiết lập Hồ sơ (Onboarding 4 bước):** Đăng ký/Đăng nhập chuẩn định dạng `@gmail.com`, khôi phục mật khẩu 3 bước qua mã OTP Gmail, tính toán TDEE và thiết lập ngân sách tuần.
2. **Tổng quan Dinh dưỡng & Chi tiêu (Bento Dashboard):** Theo dõi tiến độ Calo/Macro trong ngày, biểu đồ kép đối chiếu Tiền chợ & Năng lượng 7 ngày, trạng thái thực đơn hôm nay.
3. **Thực đơn Dinh dưỡng Tuần (`MealPlanner`):** Lên thực đơn Sáng – Trưa – Tối cho 7 ngày, đánh dấu *"Đã nấu & Đã ăn"* để tự động khấu trừ nguyên liệu tương ứng trong Tủ lạnh.
4. **Lên Lịch Đi Chợ Chủ Động (`ShoppingScheduler`):** Chọn ngày dự định nấu trên lịch tháng Dương/Âm lịch, tổng hợp nguyên liệu từ các món đã chọn, tự trừ tồn kho Tủ lạnh, tùy chỉnh tích chọn, xuất file in/PDF và hoàn tất mua sắm 1 chạm.
5. **So Sánh Giá Đi Chợ (`SmartGroceryCart`):** Đối chiếu tổng chi phí giỏ hàng giữa Bách Hóa Xanh, WinMart+ và Chợ Dân Sinh để tối ưu hóa tiền chợ.
6. **Tủ Lạnh Thông Minh (`VirtualPantry`):** Quản lý thực phẩm theo Ngăn mát, Ngăn đông và Tủ khô; cảnh báo nguyên liệu sắp hết hạn sử dụng.
7. **Sổ Chi Tiêu & Quét Hóa Đơn OCR (`BudgetHistoryTable`):** Ghi chép giao dịch hoặc tải ảnh hóa đơn siêu thị để bóc tách mặt hàng tự động, cập nhật Ví tuần.
8. **Cài Đặt Dinh Dưỡng & Dị Ứng (`NutritionDietarySettings`) + Trợ Lý AI (`Ctrl + K`):** Cập nhật tỷ lệ Macro, khóa cứng nhóm dị ứng/từ khóa riêng, bật lịch chay Âm lịch và hỏi đáp món ăn thực tế.

### 🛡️ Phân hệ Quản trị viên (Admin Portal — RBAC)
1. **Tổng quan Hệ thống:** Giám sát số liệu người dùng, kho món, nguyên liệu, tổng chi tiêu, trạng thái máy chủ và hoạt động gần nhất.
2. **Quản trị Kho Món Ăn & Công Thức:** Thêm, sửa, xóa công thức chuẩn dùng chung toàn hệ thống (tích hợp AI hỗ trợ soạn định lượng & hướng dẫn nấu).
3. **Nguyên Liệu, Nhãn Dị Ứng & Quy Tắc Thay Thế:** Quản lý định mức dinh dưỡng trên 100g, kiểm duyệt nhãn dị ứng do người dùng thêm và cấu hình cặp nguyên liệu thay thế an toàn.
4. **Bảng Giá Thị Trường & Hóa Đơn OCR:** Chỉnh sửa trực tiếp ma trận giá 3 điểm bán, điều chỉnh giá hàng loạt theo `%`, phê duyệt hóa đơn OCR và quản lý từ điển viết tắt siêu thị.
5. **Quản trị Người dùng:** Phân quyền `User` / `Admin`, xem hồ sơ, cấp lại mật khẩu và khóa/mở khóa tài khoản (có cơ chế chống tự khóa tài khoản đang đăng nhập).
6. **Thông Báo & Tham Số Hệ Thống:** Phát sóng thông báo trực tiếp tới chuông thông báo của người dùng và tinh chỉnh tham số vận hành.
7. **Nhật Ký Hệ Thống (Audit Logs):** Truy vết lịch sử thao tác theo người thực hiện, phân vùng bảng, khoảng ngày (UTC+7) và địa chỉ IP.

---

## 🔐 4. Cơ chế Bảo mật & Toàn vẹn Dữ liệu (Điểm nhấn Kỹ thuật)

Dự án tuân thủ nghiêm ngặt các nguyên tắc an toàn thông tin ứng dụng web:

1. **Băm mật khẩu một chiều (`PBKDF2-SHA256`):**
   - Tại `backend/src/modules/auth/auth.service.ts`, mật khẩu không bao giờ lưu hoặc đối chiếu ở dạng văn bản thuần (*plain text*).
   - Khi đăng ký hoặc đặt lại mật khẩu, hệ thống sinh ngẫu nhiên `16 bytes` chuỗi muối (*Salt*) bằng `crypto.randomBytes(16)` và băm qua `10.000` vòng lặp `PBKDF2-SHA256` tạo chuỗi `pbkdf2$10000$<salt>$<hash>`.
   - Khi đăng nhập, hàm `verifyPassword()` dùng `crypto.timingSafeEqual()` để chống tấn công đo thời gian (*Timing Attack*).
2. **Bảo vệ Biến môi trường & Khóa bí mật (`.env`):**
   - Toàn bộ thông tin nhạy cảm (`DB_PASSWORD`, `JWT_SECRET`, `GEMINI_API_KEY`, `MAIL_PASS`) được nạp qua `@nestjs/config` từ file `.env` cục bộ và bị chặn tuyệt đối bởi `.gitignore`. Kho mã nguồn chỉ cung cấp file mẫu `.env.example` và `backend/.env.example`.
3. **Xác thực JWT & Phân quyền 2 lớp (`RBAC`):**
   - Token JWT chuẩn `HS256` gắn chữ ký số HMAC-SHA256.
   - Mọi API quản trị `/api/admin/*` được bảo vệ đồng thời bởi `JwtAuthGuard` và `RolesGuard` (`@Roles('Admin')`).
   - Dữ liệu cá nhân của người dùng (Tủ lạnh, Thực đơn, Lịch đi chợ, Ví tiền) luôn được lọc cứng theo `@UserId` trích xuất trực tiếp từ JWT payload, ngăn chặn truy cập chéo tài khoản (*IDOR*).
4. **Chống SQL Injection & Giao dịch ACID:**
   - 100% lời gọi Stored Procedure sử dụng truy vấn tham số hóa (`dataSource.query('EXEC sp_... @0, @1', [...])`), kết hợp `BEGIN TRANSACTION ... COMMIT / ROLLBACK` trong khối `TRY...CATCH` của SQL Server.
   - Chống dò mật khẩu (*Brute-force*) bằng cơ chế giới hạn số lần đăng nhập sai liên tiếp (`Rate Limiting` khóa tạm thời 15 phút sau 5 lần sai).
   - Mã OTP quên mật khẩu cũng được băm `SHA-256` trước khi lưu vào bảng `Password_Reset_OTPs` và tự hết hạn sau 5 phút.

---

## 📂 5. Cấu trúc Thư mục Dự án

```text
smartmeal-vn/
├── backend/                        # Máy chủ API NestJS (TypeScript)
│   ├── src/
│   │   ├── common/auth/            # JwtAuthGuard, RolesGuard, ký & kiểm tra JWT HS256
│   │   ├── modules/
│   │   │   ├── auth/               # Đăng ký, Đăng nhập, Rate-limit, Quên mật khẩu OTP Gmail
│   │   │   ├── recipes/            # Truy vấn & lọc kho món ăn
│   │   │   ├── pantry/             # Tủ lạnh thông minh 3 ngăn
│   │   │   ├── meal-plans/         # Thực đơn tuần 7 ngày
│   │   │   ├── grocery/            # Giỏ hàng so sánh giá & Lên lịch đi chợ
│   │   │   ├── budget/             # Sổ chi tiêu & ngân sách
│   │   │   ├── user/               # Hồ sơ thể chất, dị ứng & lịch chay
│   │   │   ├── ai/                 # Trợ lý dinh dưỡng & nhận diện hóa đơn OCR
│   │   │   └── admin/              # 7 phân hệ quản trị hệ thống
│   │   ├── app.module.ts           # Kết nối TypeORM MS SQL Server qua ConfigService
│   │   └── main.ts                 # Khởi tạo server, CORS & tiền tố /api
│   └── .env.example                # Mẫu cấu hình biến môi trường Backend
├── database/                       # Cơ sở dữ liệu MS SQL Server 2019
│   ├── schema.sql                  # Khởi tạo bảng, khóa chính/ngoại, ràng buộc CHECK & Index
│   ├── seed_data.sql               # Dữ liệu khởi tạo chuẩn (mật khẩu đã băm PBKDF2)
│   ├── procedures/                 # Toàn bộ Stored Procedures nghiệp vụ & Admin
│   └── migrations/                 # Các bản cập nhật bảng OTP & Lên lịch đi chợ
├── public/images/                  # Tài nguyên hình ảnh & Logo ĐH Lạc Hồng
├── src/                            # Giao diện Frontend React + TypeScript + Tailwind
│   ├── components/
│   │   ├── landing/                # Landing Page & Khung Video giới thiệu hệ thống
│   │   ├── auth/                   # Đăng nhập, Đăng ký (@gmail.com) & Modal OTP
│   │   ├── layout/                 # AppShell, Sidebar, Header (Lịch Âm/Dương, Dark Mode)
│   │   ├── dashboard/              # Bento Dashboard tổng quan
│   │   ├── planner/                # Thực đơn 7 ngày
│   │   ├── grocery/                # Lên lịch đi chợ & Xuất PDF
│   │   ├── cart/                   # So sánh giá siêu thị
│   │   ├── fridge/                 # Tủ lạnh thông minh
│   │   ├── budget/                 # Sổ chi tiêu & Ngân sách
│   │   ├── scanner/                # Quét hóa đơn OCR
│   │   ├── settings/               # Cài đặt dinh dưỡng & Dị ứng
│   │   └── admin/                  # Giao diện quản trị viên (Admin Portal)
│   ├── context/AppContext.tsx      # Quản lý trạng thái đồng bộ toàn ứng dụng
│   ├── services/                   # Tầng giao tiếp REST API với Backend
│   └── utils/lunarCalendar.ts      # Thuật toán quy đổi Âm lịch Việt Nam & 24 Tiết khí
├── .env.example                    # Mẫu biến môi trường tổng quát
├── vercel.json                     # Cấu hình SPA Routing khi triển khai Cloud
└── package.json                    # Scripts khởi chạy & đóng gói Frontend
```

---

## 🚀 6. Hướng dẫn Cài đặt & Khởi chạy Cục bộ

### Yêu cầu môi trường
- **Node.js** `>= 18.x` và `npm`
- **Microsoft SQL Server 2019** (hoặc mới hơn, bật xác thực SQL Server Authentication & cổng TCP `1433`)

### Bước 1: Khởi tạo Cơ sở dữ liệu MS SQL Server
1. Mở **SQL Server Management Studio (SSMS)**, tạo cơ sở dữ liệu tên `SmartMealVN` (hoặc chạy trực tiếp `database/schema.sql`).
2. Chạy lần lượt theo thứ tự:
   - `database/schema.sql` (Tạo cấu trúc các bảng dữ liệu).
   - Các file trong `database/procedures/*.sql` và `database/migrations/*.sql` (Tạo đầy đủ Stored Procedures).
   - `database/seed_data.sql` (Nạp danh mục nguyên liệu, món ăn, cửa hàng và tài khoản khởi tạo đã băm mật khẩu).

### Bước 2: Cấu hình và chạy Backend (`Port 5000`)
```bash
cd backend
npm install
```
Tạo file `backend/.env` dựa trên mẫu `backend/.env.example` và điền thông tin môi trường trên máy của bạn:
```env
DB_HOST=localhost
DB_PORT=1433
DB_USERNAME=sa
DB_PASSWORD=<mat_khau_sql_cua_ban>
DB_NAME=SmartMealVN

JWT_SECRET=<chuoi_khoa_bi_mat_ngau_nhien_cua_ban>

GEMINI_API_KEY=<gemini_api_key_cua_ban>
GEMINI_MODEL=gemini-flash-lite-latest

MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USER=<gmail_cua_ban>
MAIL_PASS=<app_password_16_ky_tu_google>
```
Khởi chạy máy chủ Backend:
```bash
npm run start:dev
```
*(API hoạt động tại `http://localhost:5000/api`)*

### Bước 3: Cài đặt và chạy Frontend (`Port 3000` / `5173`)
Mở một cửa sổ terminal mới tại thư mục gốc của dự án:
```bash
npm install
npm run dev
```
Mở trình duyệt truy cập địa chỉ hiển thị trên terminal (mặc định `http://localhost:3000` hoặc `http://localhost:5173`).

---

## 🎓 Thông tin Học thuật
- **Sản phẩm:** Đồ án Tốt nghiệp Đại học chính quy
- **Đơn vị:** Khoa Công nghệ Thông tin — **Trường Đại học Lạc Hồng (Lac Hong University)**
- **Năm thực hiện:** 2026
