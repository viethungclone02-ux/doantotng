# TÀI LIỆU KIẾN TRÚC & TIÊU CHUẨN KỸ THUẬT DỰ ÁN SMARTMEAL VN

## 1. Kiến trúc tổng thể (3-Tier Clean Architecture)
- **Frontend (Presentation Layer):** React 18, TypeScript, Vite, Tailwind CSS. Giao diện tiếng Việt thống nhất, hỗ trợ chế độ Sáng/Tối và phân tách độc lập giữa User Portal và Admin Portal.
- **Backend (Application & API Layer):** NestJS v10 (TypeScript) + TypeORM. Áp dụng xác thực JWT (`HS256`), phân quyền vai trò (`RolesGuard`) và cấu hình biến môi trường qua `@nestjs/config`.
- **Database (Persistence Layer):** Microsoft SQL Server 2019 (`SmartMealVN`).
  - Mọi nghiệp vụ thêm, sửa, xóa, thống kê và phân trang được thực thi qua **Stored Procedures** có khối `BEGIN TRY ... END TRY BEGIN CATCH ... END CATCH`.
  - Các tác vụ ghi dữ liệu liên bảng (đăng ký tài khoản, lưu lịch đi chợ, chốt giỏ hàng, đặt lại mật khẩu OTP) bắt buộc bọc trong `BEGIN TRANSACTION ... COMMIT / ROLLBACK` đảm bảo tính toàn vẹn ACID.

## 2. Các phân hệ nghiệp vụ cốt lõi
1. **Xác thực & Hồ sơ Sức khỏe (`Auth` & `User`):** Đăng ký/đăng nhập Gmail, quên mật khẩu qua OTP 6 số gửi Gmail SMTP, tính chỉ số BMR/TDEE/Macro theo công thức Mifflin-St Jeor, quản lý dị ứng (`User_Allergies`) và quy tắc ăn chay Âm lịch (`User_Dietary_Rules`).
2. **Kho Món Ăn & Nguyên Liệu (`Recipes` & `Ingredients`):** Quản lý công thức chế biến, định lượng dinh dưỡng, nhãn chất gây dị ứng và cặp nguyên liệu thay thế tương đương Đạm (`Allergen_Substitutions`).
3. **Thực Đơn Tuần & Trợ Lý Dinh Dưỡng (`MealPlans` & `AI`):** Lập thực đơn 7 ngày bám sát ngân sách tuần, mục tiêu Macro, lịch ăn chay Mùng 1/Rằm và bộ lọc dị ứng cá nhân.
4. **Lên Lịch Đi Chợ & So Sánh Giá (`Grocery` & `Shopping_Schedules`):** Chọn ngày nấu theo lịch tháng Dương/Âm lịch, gộp nguyên liệu, tự động khấu trừ tồn kho Tủ lạnh thông minh, đối chiếu giá giữa Bách Hóa Xanh / WinMart+ / Chợ Dân Sinh và xuất danh sách PDF.
5. **Tủ Lạnh Thông Minh (`Pantry`):** Quản lý nguyên liệu theo 3 ngăn (Ngăn mát, Ngăn đông, Tủ khô), cảnh báo thực phẩm cận hạn và tự động khấu trừ khi đánh dấu đã nấu.
6. **Sổ Chi Tiêu & Quét Hóa Đơn (`Budget` & `OCR`):** Theo dõi hạn mức Ví chợ tuần/tháng, ghi nhận giao dịch và bóc tách hóa đơn siêu thị tự động.
7. **Quản Trị Trung Tâm (`Admin` & `Audit_Logs`):** Quản trị người dùng RBAC, kho món, nguyên liệu, ma trận giá 3 bên, thông báo hệ thống và nhật ký truy vết thao tác.

## 3. Tiêu chuẩn Bảo mật & Toàn vẹn Dữ liệu
- **Băm mật khẩu một chiều:** Mật khẩu người dùng bắt buộc băm bằng `PBKDF2-SHA256` (10.000 vòng lặp + Salt ngẫu nhiên 16-byte) và đối chiếu qua `crypto.timingSafeEqual`; tuyệt đối không lưu hoặc so sánh mật khẩu dạng văn bản thuần (plain text).
- **Quản lý khóa bí mật:** Toàn bộ chuỗi kết nối cơ sở dữ liệu, khóa ký JWT, API Key và mật khẩu ứng dụng SMTP chỉ đọc từ biến môi trường `.env` (đã loại trừ trong `.gitignore`), tuyệt đối không đưa lên kho mã nguồn GitHub.
- **Chống SQL Injection & Cô lập dữ liệu:** Mọi truy vấn gọi Stored Procedure đều truyền tham số hóa (`@0, @1...`) và cô lập dữ liệu cá nhân theo `UserId` trích xuất từ JWT Token đã xác thực.
