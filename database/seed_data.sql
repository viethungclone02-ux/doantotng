-- =========================================================================================
-- DỮ LIỆU MẪU BAN ĐẦU (SEED DATA) CHO SMARTMEAL-VN
-- CHẠY TRONG SQL SERVER MANAGEMENT STUDIO (SSMS) SAU KHI CHẠY SCHEMA.SQL
-- =========================================================================================

USE SmartMealVN;
GO

-- 1. NẠP DANH MỤC CHẤT DỊ ỨNG (ALLERGENS)
INSERT INTO Allergens (AllergenCode, AllergenName, Description) VALUES
('SHELLFISH', N'Hải sản có vỏ (Tôm, Cua, Sò)', N'Gây dị ứng đạm tropomyosin'),
('PEANUTS', N'Đậu phộng (Lạc)', N'Gây sốc phản vệ mạnh'),
('DAIRY', N'Sữa bò tươi (Lactose)', N'Không dung nạp đường lactose'),
('EGGS', N'Trứng gia cầm', N'Dị ứng protein lòng trắng trứng'),
('GLUTEN', N'Gluten (Lúa mì)', N'Dị ứng đạm gluten bánh mì'),
('SOY', N'Đậu nành & Chế phẩm', N'Dị ứng đạm đậu nành');

-- 2. NẠP TÀI KHOẢN MẪU (Mật khẩu đã băm một chiều PBKDF2-SHA256 với 10.000 vòng lặp & Salt ngẫu nhiên 16-byte)
INSERT INTO Users (Email, PasswordHash, FullName, PhoneNumber, Role) VALUES
('nguyenvanminh@gmail.com', 'pbkdf2$10000$7c377ab9034bba9a131338ed6b4c57d7$a7e9339c7d794970a900aa41c19ac5b5ef5aea9d8af72b3c39ed7ddf4e258befc3b400b2893010a264674cf586ac22bf5d150ea4cb641f304ce9b039ff5742a1', N'Nguyễn Văn Minh', '0901234567', 'User'),
('admin@smartmeal.vn', 'pbkdf2$10000$16f543d692ed804c6f5e5f524bb9c683$6d688792b27049afc0381193283b465c6ff8f7ca08ae4f2b2ed1be0771685fc8804b33b68c04f523418f252daf32acdcb33ca58acd44331f7191fdb91cf38fb7', N'Quản Trị Viên SmartMeal', '0988888888', 'Admin');

-- 3. NẠP HỒ SƠ SỨC KHỎE GYM & DỊ ỨNG
INSERT INTO User_Health_Profiles (UserId, Gender, Age, HeightCm, WeightKg, ActivityLevel, Goal, TargetCalories, TargetProteinG, TargetCarbsG, TargetFatG, WeeklyBudgetVND)
VALUES (1, N'Nam', 23, 172, 68, 'Moderate', 'Bulking', 2200, 160, 220, 60, 600000);

-- Gán dị ứng Tôm và Đậu phộng cho User 1
INSERT INTO User_Allergies (UserId, AllergenId, SeverityLevel)
SELECT 1, AllergenId, 'High' FROM Allergens WHERE AllergenCode IN ('SHELLFISH', 'PEANUTS');

-- 4. NẠP NGUYÊN LIỆU MẪU
INSERT INTO Ingredients (IngredientCode, IngredientName, Category, DefaultUnit, CaloriesPer100g, ProteinPer100g, CarbsPer100g, FatPer100g, AveragePriceVND, IsVegetarian, AllergenId) VALUES
('ING_UC_GA', N'Ức gà phi lê tươi CP', N'Thịt cá', 'g', 165, 31.0, 0.0, 3.6, 70000, 0, NULL),
('ING_TRUNG_GA', N'Trứng gà ta Ba Huân', N'Trứng sữa', N'quả', 143, 12.6, 0.8, 9.5, 3200, 0, 4),
('ING_DAU_HU', N'Đậu hũ non trắng miếng lớn', N'Đồ chay', N'bìa', 76, 8.0, 1.9, 4.8, 3000, 1, 6),
('ING_NAM_DUI_GA', N'Nấm đùi gà tươi', N'Đồ chay', 'g', 35, 3.3, 5.0, 0.4, 60000, 1, NULL),
('ING_GAO_LUT', N'Gạo lứt tím than hữu cơ', N'Đồ khô & Tinh bột', 'g', 350, 7.5, 76.0, 2.5, 35000, 1, NULL),
('ING_YEN_MACH', N'Yến mạch cán dẹt Quaker', N'Đồ khô & Tinh bột', 'g', 389, 16.9, 66.3, 6.9, 55000, 1, NULL),
('ING_TOM_SU', N'Tôm sú tươi sống', N'Thịt cá', 'g', 99, 24.0, 0.2, 0.3, 160000, 0, 1),
('ING_DAU_PHONG', N'Đậu phộng rang nguyên hạt', N'Đồ khô & Tinh bột', 'g', 567, 25.8, 16.1, 49.2, 50000, 1, 2);

-- 5. NẠP MÓN ĂN MẪU
INSERT INTO Recipes (RecipeCode, RecipeName, Description, MealType, TotalCalories, TotalProteinG, TotalCarbsG, TotalFatG, EstimatedCostVND, CookingTimeMinutes, Difficulty, IsVegetarian, CookingInstructions) VALUES
('REC001', N'Ức gà áp chảo sốt tiêu đen kèm cơm gạo lứt', N'Món chuẩn Gym tăng cơ', 'Lunch', 590, 48, 72, 14, 32000, 20, 'Easy', 0, N'Ướp ức gà với tiêu tỏi, áp chảo chín tới, ăn kèm cơm lứt.'),
('REC002', N'Yến mạch nấu 2 trứng gà Ba Huân', N'Bữa sáng tiện lợi giàu đạm', 'Breakfast', 380, 24, 45, 11, 18000, 10, 'Easy', 0, N'Đun sôi yến mạch, đập trứng gà khuấy nhẹ, nêm tiêu mắm.'),
('REC003', N'Đậu hũ non sốt nấm đùi gà chay', N'Món chay thanh đạm giàu protein', 'Dinner', 450, 34, 48, 12, 22000, 15, 'Easy', 1, N'Đậu non hấp, xào nấm đùi gà với nước tương rồi rưới lên.'),
('REC004', N'Gỏi cuốn tôm thịt sốt bơ đậu phộng', N'Món cuốn truyền thống (chứa tôm & đậu phộng)', 'Dinner', 410, 34, 38, 12, 26000, 20, 'Easy', 0, N'Luộc tôm thịt, cuốn bánh tráng rau sống chấm sốt bơ lạc.');

-- Gán nguyên liệu vào món ăn
INSERT INTO Recipe_Ingredients (RecipeId, IngredientId, Amount, Unit) VALUES
(1, 1, 250, 'g'), -- Ức gà
(1, 5, 150, 'g'), -- Cơm lứt
(2, 6, 50, 'g'),  -- Yến mạch
(2, 2, 2, N'quả'),-- Trứng gà
(3, 3, 2, N'bìa'),-- Đậu hũ non
(3, 4, 150, 'g'), -- Nấm đùi gà
(4, 7, 100, 'g'), -- Tôm sú (dị ứng)
(4, 8, 25, 'g');  -- Đậu phộng (dị ứng)

-- 6. NẠP ĐỊA ĐIỂM BÁN (STORES) & BẢNG GIÁ SO SÁNH
INSERT INTO Store_Locations (StoreCode, StoreName, StoreType, Address) VALUES
('BHX', N'Bách Hóa Xanh - Đang có giá thịt & trứng rẻ nhất', 'Supermarket', N'34 Đường Số 8, P. Linh Trung, Thủ Đức'),
('CHO', N'Chợ Dân Sinh - Rau củ tươi & Đồ chay rẻ hơn siêu thị 30%', 'LocalMarket', N'Đường Kha Vạn Cân, Thủ Đức'),
('WIN', N'WinMart+ - Đồ khô & Gia vị đóng gói', 'ConvenienceStore', N'120 Võ Văn Ngân, Thủ Đức');

INSERT INTO Store_Prices (StoreId, IngredientId, PriceVND, Unit) VALUES
(1, 1, 70000, 'kg'), -- BHX Ức gà
(1, 2, 32000, N'10 quả'), -- BHX Trứng gà
(2, 3, 18000, N'6 bìa'),  -- Chợ Đậu hũ
(2, 4, 15000, N'500g'),  -- Chợ Nấm đùi gà
(3, 5, 38000, N'1kg'),   -- WinMart Gạo lứt
(3, 6, 58000, N'500g');  -- WinMart Yến mạch

-- 7. NẠP NGUYÊN LIỆU TRONG TỦ LẠNH ẢO CỦA USER 1
INSERT INTO Virtual_Pantry_Items (UserId, IngredientId, Compartment, CurrentQuantity, InitialQuantity, Unit, PurchaseDate, ExpiryDate, IsFinished) VALUES
(1, 1, 'Freezer', 350, 1000, 'g', CAST(DATEADD(DAY, -2, SYSUTCDATETIME()) AS DATE), CAST(DATEADD(DAY, 14, SYSUTCDATETIME()) AS DATE), 0), -- Ức gà trữ đông
(1, 2, 'CoolChiller', 6, 10, N'quả', CAST(DATEADD(DAY, -3, SYSUTCDATETIME()) AS DATE), CAST(DATEADD(DAY, 4, SYSUTCDATETIME()) AS DATE), 0),   -- Trứng gà ngăn mát
(1, 3, 'CoolChiller', 2, 4, N'bìa', CAST(DATEADD(DAY, -1, SYSUTCDATETIME()) AS DATE), CAST(DATEADD(DAY, 1, SYSUTCDATETIME()) AS DATE), 0),     -- Đậu hũ (SẮP HẾT HẠN - 1 ngày!)
(1, 5, 'DryPantry', 800, 1000, 'g', CAST(DATEADD(DAY, -10, SYSUTCDATETIME()) AS DATE), CAST(DATEADD(DAY, 60, SYSUTCDATETIME()) AS DATE), 0); -- Gạo lứt tủ khô

-- 8. NẠP KẾ HOẠCH THỰC ĐƠN TUẦN MẪU
INSERT INTO Weekly_Meal_Plans (UserId, WeekStartDate, WeekEndDate, TotalEstimatedCostVND, Status, GeneratedByAI) VALUES
(1, CAST(SYSUTCDATETIME() AS DATE), CAST(DATEADD(DAY, 6, SYSUTCDATETIME()) AS DATE), 420000, 'Confirmed', 1);

DECLARE @NewPlanId INT = SCOPE_IDENTITY();

INSERT INTO Meal_Plan_Items (PlanId, MealDate, DayOfWeek, LunarDateStr, MealSession, RecipeId, IsVegetarian, IsCookedAndEaten, EstimatedCostVND) VALUES
(@NewPlanId, CAST(SYSUTCDATETIME() AS DATE), 2, N'14/10 ÂL', 'Breakfast', 2, 0, 0, 18000),
(@NewPlanId, CAST(SYSUTCDATETIME() AS DATE), 2, N'14/10 ÂL', 'Lunch', 1, 0, 0, 32000),
(@NewPlanId, CAST(SYSUTCDATETIME() AS DATE), 2, N'14/10 ÂL', 'Dinner', 3, 1, 0, 22000),
(@NewPlanId, CAST(DATEADD(DAY, 1, SYSUTCDATETIME()) AS DATE), 3, N'15/10 ÂL (Rằm Ăn Chay)', 'Lunch', 3, 1, 0, 22000),
(@NewPlanId, CAST(DATEADD(DAY, 1, SYSUTCDATETIME()) AS DATE), 3, N'15/10 ÂL (Rằm Ăn Chay)', 'Dinner', 3, 1, 0, 22000);

PRINT N'✅ ĐÃ NẠP XONG DỮ LIỆU MẪU THÀNH CÔNG CHO SMARTMEALVN!';
GO
