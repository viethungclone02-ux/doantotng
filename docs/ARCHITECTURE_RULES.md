# QUY TẮC KIẾN TRÚC & KỸ THUẬT DỰ ÁN: SMARTMEAL-VN (ĐỒ ÁN TỐT NGHIỆP)

## 0. Mục đích và Thứ tự Ưu tiên
Đây là tài liệu chỉ dẫn bắt buộc cho AI và đội ngũ phát triển khi phân tích, thiết kế UI/UX, viết code Backend/Frontend, thiết kế Database hoặc sửa lỗi cho dự án **Web Quản lý Chi tiêu Tiết kiệm & Lên Thực đơn Dinh dưỡng (Gym/Healthy) tích hợp AI**.

Thứ tự ưu tiên khi có mâu thuẫn:
1. Yêu cầu mới nhất và rõ ràng của người dùng.
2. Quy định bảo mật, toàn vẹn dữ liệu và an toàn sức khỏe (Dị ứng thực phẩm).
3. Các quy tắc bắt buộc (`MUST` và `MUST NOT`) trong tài liệu này.
4. Convention và cấu trúc Clean Architecture hiện có của repository.
5. Các quy tắc khuyến nghị (`SHOULD` và `SHOULD NOT`).

---

## 1. Công nghệ & Kiến trúc Bắt buộc (Tech Stack & Architecture)
- **Kiến trúc tổng thể:** Clean Architecture (Phân tách rõ các tầng: Domain, Application/UseCases, Infrastructure/Persistence, Presentation/Controllers).
- **Backend:** NestJS (TypeScript) + TypeORM.
- **Database:** Microsoft SQL Server 2019 (MS SQL Server).
  - `MUST`: **100% thao tác dữ liệu (Thêm, Sửa, Xóa, Truy vấn danh sách, Thống kê) PHẢI thực hiện thông qua Thủ tục lưu trữ (Stored Procedure).** Trong NestJS chỉ dùng `dataSource.query('EXEC sp_...', [...parameters])` với parameterized query.
  - `MUST`: Mọi Stored Procedure bắt buộc phải có khối `BEGIN TRY ... END TRY BEGIN CATCH ... END CATCH` để xử lý lỗi chuẩn xác.
  - `MUST`: Bắt buộc sử dụng `BEGIN TRANSACTION`, `COMMIT TRANSACTION`, và `ROLLBACK TRANSACTION` trong khối `CATCH` đối với mọi tác vụ ảnh hưởng từ 2 bảng trở lên hoặc xử lý hàng loạt (như lưu lịch ăn AI, trừ kho tủ lạnh ảo, chốt giỏ hàng đi chợ).
- **Frontend & Styling:** React / Next.js, Tailwind CSS (Ngôn ngữ hiển thị: 100% Tiếng Việt, đơn vị tiền tệ: VNĐ).

---

## 2. Quy tắc System Design & Phân hệ Nghiệp vụ (Modules)
Hệ thống được chia thành các module nghiệp vụ độc lập, có ranh giới (boundary) rõ ràng:
1. **Auth & User Health Profile:** Xác thực, tính chỉ số TDEE/Macro (Gym/Healthy), quản lý Hồ sơ Dị ứng (`User_Allergies`) và Quy tắc Ăn chay theo Lịch Âm (`User_Dietary_Rules`).
2. **Recipe & Ingredient Engine:** Quản lý món ăn, công thức, định lượng nguyên liệu, nhóm chất gây dị ứng và gợi ý nguyên liệu thay thế tương đương.
3. **Smart Meal Planner & AI Integration:** Lên lịch thực đơn tuần/tháng, tích hợp AI tự động xếp lịch khớp Ngân sách + Macro + Lịch ăn chay Rằm/Mùng 1 + Khóa cứng chất dị ứng.
4. **Smart Grocery & Store Price Comparison:** Tự động cộng dồn nguyên liệu từ lịch ăn, trừ số lượng tồn trong Tủ lạnh ảo, so sánh giá giữa các địa điểm mua (Bách Hóa Xanh, WinMart, Chợ truyền thống).
5. **Virtual Pantry (Tủ lạnh ảo):** Quản lý nguyên liệu tồn kho theo ngăn (Mát, Đông, Khô), theo dõi hạn sử dụng và gợi ý món vét tủ lạnh.
6. **Budget & Expense Analytics:** Quản lý ví ngân sách tuần/tháng, đối soát chi phí Dự kiến vs. Thực tế, quét hóa đơn (Receipt OCR).
7. **Administration & Auditing:** Quản trị danh mục nguyên liệu, cập nhật giá thị trường, món ăn mẫu và ghi nhận Audit Log.

- `MUST NOT` đưa business rule (như kiểm tra dị ứng, tính tiền, tính Calo, trừ kho) chỉ vào UI; mọi logic nghiệp vụ phải được kiểm soát chặt ở Backend/Database.
- Thao tác quan trọng (như trừ kho khi bấm "Đã nấu", lưu thực đơn AI) phải có tính idempotent (chống xử lý lặp khi bấm đúp).

---

## 3. Quy tắc Chuẩn cho Mọi Bảng Danh Sách (Data Tables / Lists) - BẮT BUỘC 100%
`MUST`: **Trên TẤT CẢ các màn hình và API quản lý danh sách (Table / List)** (bao gồm: Kho Món Ăn, Danh mục Nguyên liệu & Giá siêu thị, Lịch sử Chi tiêu, Danh sách Tủ lạnh ảo, Trang Admin) **BẮT BUỘC phải thiết kế đầy đủ Cụm Điều Khiển (Table Control Bar)** gồm 4 thành phần sau ở cả Giao diện (UI) lẫn Stored Procedure (SQL):

1. **Ô Tìm kiếm (Search Input):** Tìm kiếm theo tên món ăn, nguyên liệu, địa điểm mua (hỗ trợ tiếng Việt không dấu/có dấu).
2. **Bộ lọc đa tiêu chí (Filter Dropdowns/Pills):**
   - Lọc theo Chế độ ăn: `Tất cả` / `Món Chay` / `Món Mặn`.
   - Lọc theo Địa điểm bán: `Tất cả` / `Bách Hóa Xanh` / `WinMart` / `Chợ Dân Sinh`.
   - Lọc theo Khoảng giá (VD: Dưới 30.000đ, 30.000đ - 50.000đ, Trên 50.000đ).
   - **Nút gạt (Toggle): "Ẩn món chứa chất dị ứng của tôi"** (Bảo vệ an toàn sức khỏe).
3. **Sắp xếp (Sort Select / Column Header Sort):**
   - Cho phép bấm vào từng Tiêu đề cột (Column Header Sort) với biểu tượng mũi tên đổi chiều `ASC` / `DESC`.
   - Hoặc Dropdown chọn nhanh tiêu chí sắp xếp: Giá tiền (Thấp -> Cao / Cao -> Thấp), Lượng Protein (Cao -> Thấp), Lượng Calo, hoặc Ngày hết hạn.
4. **Thanh Phân trang ở chân bảng (Pagination Footer):**
   - Hiển thị tổng số bản ghi và phạm vi dòng đang hiển thị (VD: "Hiển thị 1 - 20 trên tổng số 142 bản ghi").
   - Nút chuyển trang Trước / Sau (Previous / Next) kèm các nút số trang.
   - **BẮT BUỘC Dropdown chọn số dòng hiển thị trên mỗi trang với đúng 4 giá trị:** **`[10 dòng]`**, **`[20 dòng]`**, **`[50 dòng]`**, và **`[Tất cả]`**.

---

## 4. Quy tắc Database & Bảo mật (Security & Data Integrity)
- `MUST` dùng Migration/Versioning cho mọi thay đổi schema và Stored Procedure.
- `MUST` dùng Parameterized Query khi gọi Stored Procedure từ TypeORM; tuyệt đối không nối chuỗi input của user vào câu lệnh SQL để chống SQL Injection.
- `MUST` định nghĩa đầy đủ Primary Key, Foreign Key, `CHECK` constraint (VD: Giá tiền >= 0, Khối lượng > 0), kiểu dữ liệu (`NVARCHAR` cho tiếng Việt) và đánh Index cho các cột thường xuyên Filter/Sort/Search.
- Không hard-delete dữ liệu lịch sử chi tiêu, tài khoản hoặc audit log (sử dụng Soft Delete `IsDeleted = 1` hoặc `Status`).
- Kiểm tra quyền (Authorization) và quyền sở hữu dữ liệu (User chỉ xem/sửa được thực đơn, tủ lạnh và ví tiền của chính mình) ở tầng Server/NestJS Guard.
