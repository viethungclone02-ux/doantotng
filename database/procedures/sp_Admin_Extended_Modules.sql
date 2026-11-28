USE SmartMealVN;
GO

-- =========================================================================================
-- PHÂN HỆ MỞ RỘNG QUẢN TRỊ HỆ THỐNG KHÉP KÍN (ADMIN PORTAL EXTENSIONS)
-- Bao gồm:
-- 1. Allergen_Substitutions: Quy tắc đổi nguyên liệu thay thế an toàn khi dị ứng
-- 2. OCR_Dictionary & Duyệt giá Hóa đơn OCR (Budget_Transactions.ApprovalStatus)
-- 3. System_Notifications & System_Configs: Trung tâm thông báo & Tham số nghiệp vụ
-- 4. AI_Configs & AI_Usage_Logs: Giám sát và cấu hình Trợ lý AI (Chat, Zero-Waste, OCR)
-- =========================================================================================

-- -----------------------------------------------------------------------------------------
-- 1. BẢNG QUY TẮC THAY THẾ NGUYÊN LIỆU DỊ ỨNG (Allergen_Substitutions)
-- -----------------------------------------------------------------------------------------
IF OBJECT_ID('Allergen_Substitutions', 'U') IS NULL
BEGIN
    CREATE TABLE Allergen_Substitutions (
        SubstitutionId INT IDENTITY(1,1) PRIMARY KEY,
        AllergenId INT NOT NULL,
        OriginalIngredientName NVARCHAR(150) NOT NULL,
        SubstituteIngredientName NVARCHAR(150) NOT NULL,
        NutritionComparison NVARCHAR(300) NULL,
        IsActive BIT NOT NULL DEFAULT 1,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_AllergenSub_Allergen FOREIGN KEY (AllergenId) REFERENCES Allergens(AllergenId)
    );
END;
GO

-- Seed dữ liệu mẫu cho Allergen_Substitutions nếu bảng đang trống
IF NOT EXISTS (SELECT 1 FROM Allergen_Substitutions)
BEGIN
    DECLARE @AlgShellfish INT = (SELECT TOP 1 AllergenId FROM Allergens WHERE AllergenCode = 'SHELLFISH' OR AllergenName LIKE N'%Hải sản%' OR AllergenName LIKE N'%Tôm%');
    DECLARE @AlgPeanut INT = (SELECT TOP 1 AllergenId FROM Allergens WHERE AllergenCode = 'PEANUTS' OR AllergenName LIKE N'%Đậu phộng%');
    DECLARE @AlgDairy INT = (SELECT TOP 1 AllergenId FROM Allergens WHERE AllergenCode = 'DAIRY' OR AllergenName LIKE N'%Sữa%');
    DECLARE @AlgEgg INT = (SELECT TOP 1 AllergenId FROM Allergens WHERE AllergenCode = 'EGGS' OR AllergenName LIKE N'%Trứng%');
    DECLARE @AlgGluten INT = (SELECT TOP 1 AllergenId FROM Allergens WHERE AllergenCode = 'GLUTEN' OR AllergenName LIKE N'%Gluten%');

    IF @AlgShellfish IS NOT NULL
        INSERT INTO Allergen_Substitutions (AllergenId, OriginalIngredientName, SubstituteIngredientName, NutritionComparison)
        VALUES (@AlgShellfish, N'Tôm sú tươi / Hải sản có vỏ', N'Ức gà phi lê tươi CP', N'Giữ nguyên ~32g Protein/100g, giảm 35% chi phí, khử 100% Tropomyosin');

    IF @AlgPeanut IS NOT NULL
        INSERT INTO Allergen_Substitutions (AllergenId, OriginalIngredientName, SubstituteIngredientName, NutritionComparison)
        VALUES (@AlgPeanut, N'Bơ đậu phộng & Đậu phộng rang', N'Sốt mè rang & Hạt điều giã', N'Bổ sung chất béo tốt Omega-6, an toàn cho người dị ứng lạc');

    IF @AlgDairy IS NOT NULL
        INSERT INTO Allergen_Substitutions (AllergenId, OriginalIngredientName, SubstituteIngredientName, NutritionComparison)
        VALUES (@AlgDairy, N'Sữa bò tươi / Phô mai', N'Sữa hạt hạnh nhân / Sữa đậu nành không đường', N'100% Không chứa đường Lactose, ít calo hơn 40%');

    IF @AlgEgg IS NOT NULL
        INSERT INTO Allergen_Substitutions (AllergenId, OriginalIngredientName, SubstituteIngredientName, NutritionComparison)
        VALUES (@AlgEgg, N'Trứng gà tươi', N'Đậu hũ non áp chảo & Nấm đùi gà', N'Đạm thực vật thanh đạm, không cholesterol');

    IF @AlgGluten IS NOT NULL
        INSERT INTO Allergen_Substitutions (AllergenId, OriginalIngredientName, SubstituteIngredientName, NutritionComparison)
        VALUES (@AlgGluten, N'Mì sợi lúa mì / Bánh mì trắng', N'Bún gạo lứt huyết rồng / Khoai lang mật', N'100% Gluten-Free, chỉ số đường huyết GI thấp');
END;
GO

-- -----------------------------------------------------------------------------------------
-- 2. CỘT TRẠNG THÁI DUYỆT HÓA ĐƠN OCR & BẢNG TỪ ĐIỂN HÓA ĐƠN (OCR_Dictionary)
-- -----------------------------------------------------------------------------------------
IF COL_LENGTH('Budget_Transactions', 'ApprovalStatus') IS NULL
BEGIN
    ALTER TABLE Budget_Transactions ADD ApprovalStatus VARCHAR(20) NOT NULL DEFAULT 'Pending';
END;
GO

IF OBJECT_ID('OCR_Dictionary', 'U') IS NULL
BEGIN
    CREATE TABLE OCR_Dictionary (
        DictId INT IDENTITY(1,1) PRIMARY KEY,
        RawKeyword NVARCHAR(150) NOT NULL,
        CleanIngredientName NVARCHAR(150) NOT NULL,
        DefaultCategory NVARCHAR(50) NOT NULL DEFAULT N'Thịt cá',
        DefaultStorageZone VARCHAR(20) NOT NULL DEFAULT 'CHILLER', -- CHILLER, FREEZER, PANTRY, NONE
        DefaultUnit NVARCHAR(20) NOT NULL DEFAULT 'g',
        DefaultExpiryDays INT NOT NULL DEFAULT 3,
        StoreChain NVARCHAR(50) NULL DEFAULT N'Tất cả siêu thị',
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM OCR_Dictionary)
BEGIN
    INSERT INTO OCR_Dictionary (RawKeyword, CleanIngredientName, DefaultCategory, DefaultStorageZone, DefaultUnit, DefaultExpiryDays, StoreChain)
    VALUES
        (N'BHX UC GA CP 500G', N'Ức gà phi lê tươi CP', N'Thịt cá', 'CHILLER', 'g', 3, N'Bách Hóa Xanh'),
        (N'WM CA HOI NAUY', N'Cá hồi phi lê tươi', N'Thịt cá', 'CHILLER', 'g', 3, N'WinMart+'),
        (N'BHX TRUNG GA BA HUAN V10', N'Trứng gà tươi Ba Huân', N'Trứng sữa', 'CHILLER', 'quả', 14, N'Bách Hóa Xanh'),
        (N'WM BONG CAI XANH DL', N'Bông cải xanh Đà Lạt', N'Rau củ', 'CHILLER', 'g', 5, N'WinMart+'),
        (N'COOP GAO LUT HUYET RONG', N'Gạo lứt huyết rồng', N'Đồ khô & Tinh bột', 'PANTRY', 'g', 180, N'Co.opmart'),
        (N'BHX DAU HU NON ICHIBAN', N'Đậu hũ non hộp', N'Đồ chay', 'CHILLER', 'bìa', 4, N'Bách Hóa Xanh'),
        (N'WM SUA CHUA HY LAP', N'Sữa chua Hy Lạp không đường', N'Trứng sữa', 'CHILLER', 'hộp', 10, N'WinMart+');
END;
GO

-- -----------------------------------------------------------------------------------------
-- 3. BẢNG THÔNG BÁO HỆ THỐNG (System_Notifications) & THAM SỐ CẤU HÌNH (System_Configs)
-- -----------------------------------------------------------------------------------------
IF OBJECT_ID('System_Notifications', 'U') IS NULL
BEGIN
    CREATE TABLE System_Notifications (
        NotificationId INT IDENTITY(1,1) PRIMARY KEY,
        Title NVARCHAR(200) NOT NULL,
        Content NVARCHAR(1000) NOT NULL,
        NotificationType VARCHAR(30) NOT NULL DEFAULT 'SYSTEM', -- PRICE_ALERT, VEGETARIAN_REMINDER, NUTRITION_TIP, SYSTEM
        TargetAudience VARCHAR(30) NOT NULL DEFAULT 'ALL',      -- ALL, USER, ADMIN
        PriorityLevel VARCHAR(20) NOT NULL DEFAULT 'NORMAL',    -- NORMAL, HIGH, URGENT
        IsActive BIT NOT NULL DEFAULT 1,
        CreatedBy INT NULL,
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM System_Notifications)
BEGIN
    INSERT INTO System_Notifications (Title, Content, NotificationType, TargetAudience, PriorityLevel, IsActive)
    VALUES
        (N'📉 Cập nhật giá thị trường tuần mới', N'Giá Ức gà phi lê CP và Rau xanh tại Bách Hóa Xanh vừa giảm 12% so với tuần trước. Hãy kiểm tra tab So Sánh Giá Đi Chợ để tối ưu ngân sách!', 'PRICE_ALERT', 'ALL', 'HIGH', 1),
        (N'🌱 Nhắc lịch Ăn Chay Âm Lịch & Thanh Lọc Cơ Thể', N'Hệ thống đã cập nhật bộ 15 công thức Món Chay Giàu Đạm Thực Vật (Đậu hũ non, Nấm đông cô, Hạt sen) cho ngày Mùng 1 & Rằm.', 'VEGETARIAN_REMINDER', 'ALL', 'NORMAL', 1),
        (N'✨ Nâng cấp Trợ lý AI Vét Tủ Lạnh Zero-Waste 2.0', N'Trợ lý AI hiện đã tự động kết nối 100% với Tủ Lạnh Thông Minh 3 ngăn của bạn để gợi ý món nấu từ thực phẩm cận date với chi phí 0đ.', 'NUTRITION_TIP', 'ALL', 'NORMAL', 1);
END;
GO

IF OBJECT_ID('System_Configs', 'U') IS NULL
BEGIN
    CREATE TABLE System_Configs (
        ConfigKey VARCHAR(80) PRIMARY KEY,
        ConfigName NVARCHAR(150) NOT NULL,
        ConfigValue NVARCHAR(500) NOT NULL,
        ConfigGroup VARCHAR(40) NOT NULL DEFAULT 'GENERAL', -- PANTRY, NUTRITION, LUNAR, BUDGET
        UnitLabel NVARCHAR(30) NULL,
        Description NVARCHAR(300) NULL,
        UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM System_Configs)
BEGIN
    INSERT INTO System_Configs (ConfigKey, ConfigName, ConfigValue, ConfigGroup, UnitLabel, Description)
    VALUES
        ('PANTRY_NEAR_EXPIRY_DAYS', N'Ngưỡng cảnh báo thực phẩm Cận Date', '2', 'PANTRY', N'ngày', N'Tự động bật cảnh báo đỏ trên Tủ lạnh và Sidebar khi hạn dùng còn <= số ngày này'),
        ('PANTRY_FREEZER_EXTEND_DAYS', N'Số ngày gia hạn khi chuyển lên Ngăn Đông', '14', 'PANTRY', N'ngày', N'Số ngày bảo quản tự động cộng thêm khi User chuyển thực phẩm từ Ngăn Mát lên Ngăn Đông'),
        ('NUTRITION_GYM_PROTEIN_PER_KG', N'Hệ số Protein mục tiêu chuẩn Gym', '2.2', 'NUTRITION', N'g / kg cân nặng', N'Hệ số nhân tự động tính lượng Đạm (Protein) khuyến nghị mỗi ngày cho người tập Gym'),
        ('BUDGET_DEFAULT_WEEKLY_VND', N'Ngân sách đi chợ tuần mặc định', '500000', 'BUDGET', N'VNĐ / tuần', N'Hạn mức chi tiêu đi chợ mặc định cho tài khoản người dùng mới'),
        ('LUNAR_UPCOMING_EVENT_BANNER', N'Thông điệp Sự kiện Ẩm thực & Lịch Âm', N'Mùa Ẩm Thực Dưỡng Sinh: Ưu tiên món hấp, luộc giữ trọn đạm & rau củ theo mùa', 'LUNAR', N'Văn bản', N'Hiển thị lời khuyên dinh dưỡng trên Lịch Vạn Niên & Nhịp Sinh Học của User');
END;
GO

-- -----------------------------------------------------------------------------------------
-- 4. BẢNG CẤU HÌNH TRỢ LÝ AI (AI_Configs) & NHẬT KÝ SỬ DỤNG AI (AI_Usage_Logs)
-- -----------------------------------------------------------------------------------------
IF OBJECT_ID('AI_Configs', 'U') IS NULL
BEGIN
    CREATE TABLE AI_Configs (
        ConfigId INT IDENTITY(1,1) PRIMARY KEY,
        FeatureCode VARCHAR(40) NOT NULL UNIQUE, -- CHAT_ASSISTANT, ZERO_WASTE_CHEF, RECEIPT_OCR
        FeatureName NVARCHAR(150) NOT NULL,
        ModelName VARCHAR(80) NOT NULL DEFAULT 'gemini-2.5-flash',
        Temperature DECIMAL(3,2) NOT NULL DEFAULT 0.40,
        DailyQuotaPerUser INT NOT NULL DEFAULT 30,
        StrictAllergenGuard BIT NOT NULL DEFAULT 1,
        SystemPromptTemplate NVARCHAR(MAX) NOT NULL,
        IsEnabled BIT NOT NULL DEFAULT 1,
        UpdatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM AI_Configs)
BEGIN
    INSERT INTO AI_Configs (FeatureCode, FeatureName, ModelName, Temperature, DailyQuotaPerUser, StrictAllergenGuard, SystemPromptTemplate, IsEnabled)
    VALUES
        ('CHAT_ASSISTANT', N'Trợ Lý AI Tư Vấn Dinh Dưỡng & Đi Chợ (Ctrl+K)', 'gemini-2.5-flash', 0.45, 50, 1,
         N'Bạn là SmartMeal AI - Cố vấn Dinh dưỡng Gym & Đi chợ thông minh. BẮT BUỘC kiểm tra 2 lớp dị ứng của người dùng trước khi gợi ý món ăn. Tính toán chính xác Calo, Protein và ưu tiên điểm bán rẻ nhất giữa Bách Hóa Xanh, WinMart+ và Chợ Dân Sinh.', 1),
        ('ZERO_WASTE_CHEF', N'Đầu Bếp AI Vét Tủ Lạnh Cận Date (Zero-Waste Engine)', 'gemini-2.5-flash', 0.35, 30, 1,
         N'Ưu tiên sử dụng 100% nguyên liệu sắp hết hạn (cận date <= 2 ngày) đang có trong Tủ Lạnh Thông Minh của người dùng để sáng tạo công thức nấu ăn ngon, đủ đạm, chi phí mua thêm bằng 0đ và tuyệt đối không chứa chất gây dị ứng.', 1),
        ('RECEIPT_OCR', N'Thị Giác Máy Tính AI Quét Hóa Đơn Siêu Thị (Vision OCR)', 'gemini-2.5-flash', 0.10, 20, 1,
         N'Trích xuất chính xác từng dòng mặt hàng từ ảnh chụp hóa đơn bán lẻ, dịch từ viết tắt siêu thị theo OCR_Dictionary, phân loại FOOD vs HOUSEHOLD, tự động gán ngăn bảo quản (CHILLER / FREEZER / PANTRY) và ước lượng hạn sử dụng.', 1);
END;
GO

IF OBJECT_ID('AI_Usage_Logs', 'U') IS NULL
BEGIN
    CREATE TABLE AI_Usage_Logs (
        AiLogId INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NULL,
        FeatureCode VARCHAR(40) NOT NULL,
        PromptSummary NVARCHAR(300) NOT NULL,
        TokensUsed INT NOT NULL DEFAULT 420,
        ResponseTimeMs INT NOT NULL DEFAULT 850,
        SafetyBlocked BIT NOT NULL DEFAULT 0,
        Status VARCHAR(20) NOT NULL DEFAULT 'SUCCESS',
        CreatedAt DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END;
GO

IF NOT EXISTS (SELECT 1 FROM AI_Usage_Logs)
BEGIN
    INSERT INTO AI_Usage_Logs (UserId, FeatureCode, PromptSummary, TokensUsed, ResponseTimeMs, SafetyBlocked, Status, CreatedAt)
    VALUES
        (1, 'CHAT_ASSISTANT', N'Tư vấn thực đơn 3 bữa tăng cơ 2100 kcal dưới 80.000đ/ngày không chứa tôm', 680, 920, 0, 'SUCCESS', DATEADD(MINUTE, -45, SYSUTCDATETIME())),
        (1, 'ZERO_WASTE_CHEF', N'Gợi ý món vét tủ lạnh từ: Ức gà tươi (còn 1 ngày), Bông cải xanh, Trứng gà', 540, 780, 0, 'SUCCESS', DATEADD(MINUTE, -30, SYSUTCDATETIME())),
        (3, 'RECEIPT_OCR', N'Quét hóa đơn Bách Hóa Xanh #BHX9021 (5 mặt hàng thực phẩm tươi sống)', 890, 1340, 0, 'SUCCESS', DATEADD(MINUTE, -18, SYSUTCDATETIME())),
        (4, 'CHAT_ASSISTANT', N'Kiểm tra an toàn dị ứng Gluten cho món Mì Ý ức gà sốt cà chua -> Tự động chặn & gợi ý Bún gạo lứt', 510, 690, 1, 'SAFETY_SWAP', DATEADD(MINUTE, -10, SYSUTCDATETIME()));
END;
GO

-- =========================================================================================
-- STORED PROCEDURES QUẢN TRỊ MỞ RỘNG (CÓ TRY...CATCH, TRANSACTION & AUDIT LOGS)
-- =========================================================================================

-- 1. SP: sp_Admin_UpsertAllergen (Thêm / Sửa / Duyệt nhãn dị ứng & chuẩn hóa CUSTOM_*)
IF OBJECT_ID('sp_Admin_UpsertAllergen', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_UpsertAllergen;
GO

CREATE PROCEDURE sp_Admin_UpsertAllergen
    @AllergenId INT = NULL,
    @AllergenCode VARCHAR(50),
    @AllergenName NVARCHAR(150),
    @Description NVARCHAR(300) = NULL,
    @AdminUserId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        IF @AllergenId IS NULL OR @AllergenId = 0
        BEGIN
            INSERT INTO Allergens (AllergenCode, AllergenName, Description, IsActive)
            VALUES (UPPER(LTRIM(RTRIM(@AllergenCode))), LTRIM(RTRIM(@AllergenName)), @Description, 1);

            SET @AllergenId = SCOPE_IDENTITY();

            INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, NewValues, IpAddress, LoggedAt)
            VALUES (@AdminUserId, 'CREATE_ALLERGEN', 'Allergens', CAST(@AllergenId AS VARCHAR(50)),
                    CONCAT(N'Thêm nhóm dị ứng: ', @AllergenName, ' (', @AllergenCode, ')'), '127.0.0.1', SYSUTCDATETIME());
        END
        ELSE
        BEGIN
            UPDATE Allergens
            SET AllergenCode = UPPER(LTRIM(RTRIM(@AllergenCode))),
                AllergenName = LTRIM(RTRIM(@AllergenName)),
                Description = @Description,
                IsActive = 1
            WHERE AllergenId = @AllergenId;

            INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, NewValues, IpAddress, LoggedAt)
            VALUES (@AdminUserId, 'UPDATE_ALLERGEN', 'Allergens', CAST(@AllergenId AS VARCHAR(50)),
                    CONCAT(N'Cập nhật/Chuẩn hóa nhóm dị ứng: ', @AllergenName, ' (', @AllergenCode, ')'), '127.0.0.1', SYSUTCDATETIME());
        END

        COMMIT TRANSACTION;
        SELECT 1 AS Success, N'Lưu thông tin nhãn dị ứng thành công!' AS Message, @AllergenId AS AllergenId;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 2. SP: sp_Admin_UpsertAllergenSubstitution (Thêm / Sửa quy tắc đổi nguyên liệu thay thế an toàn)
IF OBJECT_ID('sp_Admin_UpsertAllergenSubstitution', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_UpsertAllergenSubstitution;
GO

CREATE PROCEDURE sp_Admin_UpsertAllergenSubstitution
    @SubstitutionId INT = NULL,
    @AllergenId INT,
    @OriginalIngredientName NVARCHAR(150),
    @SubstituteIngredientName NVARCHAR(150),
    @NutritionComparison NVARCHAR(300) = NULL,
    @AdminUserId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        IF @SubstitutionId IS NULL OR @SubstitutionId = 0
        BEGIN
            INSERT INTO Allergen_Substitutions (AllergenId, OriginalIngredientName, SubstituteIngredientName, NutritionComparison, IsActive)
            VALUES (@AllergenId, LTRIM(RTRIM(@OriginalIngredientName)), LTRIM(RTRIM(@SubstituteIngredientName)), @NutritionComparison, 1);

            SET @SubstitutionId = SCOPE_IDENTITY();
        END
        ELSE
        BEGIN
            UPDATE Allergen_Substitutions
            SET AllergenId = @AllergenId,
                OriginalIngredientName = LTRIM(RTRIM(@OriginalIngredientName)),
                SubstituteIngredientName = LTRIM(RTRIM(@SubstituteIngredientName)),
                NutritionComparison = @NutritionComparison
            WHERE SubstitutionId = @SubstitutionId;
        END

        INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, NewValues, IpAddress, LoggedAt)
        VALUES (@AdminUserId, 'UPSERT_SUBSTITUTION', 'Allergen_Substitutions', CAST(@SubstitutionId AS VARCHAR(50)),
                CONCAT(N'Quy tắc đổi dị ứng: [', @OriginalIngredientName, N'] -> [', @SubstituteIngredientName, N']'), '127.0.0.1', SYSUTCDATETIME());

        COMMIT TRANSACTION;
        SELECT 1 AS Success, N'Đã lưu quy tắc đổi nguyên liệu thay thế an toàn!' AS Message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 3. SP: sp_Admin_ReviewReceiptQueue (Phê duyệt hoặc Từ chối hóa đơn OCR & Đồng bộ giá vào Store_Prices)
IF OBJECT_ID('sp_Admin_ReviewReceiptQueue', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_ReviewReceiptQueue;
GO

CREATE PROCEDURE sp_Admin_ReviewReceiptQueue
    @TransactionId INT,
    @Decision VARCHAR(20),          -- 'Approved' hoặc 'Rejected'
    @IngredientId INT = NULL,       -- Nếu chọn đồng bộ giá cho 1 nguyên liệu
    @StoreCode VARCHAR(20) = NULL,  -- 'BHX', 'WIN', 'CHO'
    @NewPrice DECIMAL(18,2) = NULL,
    @AdminUserId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        UPDATE Budget_Transactions
        SET ApprovalStatus = @Decision
        WHERE TransactionId = @TransactionId;

        -- Nếu Admin duyệt kèm cập nhật giá vào bảng Store_Prices
        IF @Decision = 'Approved' AND @IngredientId IS NOT NULL AND @IngredientId > 0 AND @NewPrice IS NOT NULL AND @NewPrice > 0
        BEGIN
            DECLARE @TargetStoreId INT;
            SELECT TOP 1 @TargetStoreId = StoreId FROM Stores WHERE StoreCode = ISNULL(@StoreCode, 'BHX');

            IF @TargetStoreId IS NOT NULL
            BEGIN
                IF EXISTS (SELECT 1 FROM Store_Prices WHERE IngredientId = @IngredientId AND StoreId = @TargetStoreId)
                BEGIN
                    UPDATE Store_Prices
                    SET PriceVND = @NewPrice,
                        LastUpdated = SYSUTCDATETIME()
                    WHERE IngredientId = @IngredientId AND StoreId = @TargetStoreId;
                END
                ELSE
                BEGIN
                    INSERT INTO Store_Prices (IngredientId, StoreId, PriceVND, LastUpdated)
                    VALUES (@IngredientId, @TargetStoreId, @NewPrice, SYSUTCDATETIME());
                END
            END
        END

        INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, NewValues, IpAddress, LoggedAt)
        VALUES (@AdminUserId, 'REVIEW_OCR_RECEIPT', 'Budget_Transactions', CAST(@TransactionId AS VARCHAR(50)),
                CONCAT(N'Duyệt hóa đơn OCR #', @TransactionId, N': ', @Decision,
                       CASE WHEN @NewPrice IS NOT NULL THEN CONCAT(N' (Đồng bộ giá mới: ', FORMAT(@NewPrice, 'N0'), N'đ)') ELSE N'' END),
                '127.0.0.1', SYSUTCDATETIME());

        COMMIT TRANSACTION;
        SELECT 1 AS Success,
               CASE WHEN @Decision = 'Approved'
                    THEN N'Đã phê duyệt hóa đơn OCR và cập nhật dữ liệu giá thị trường!'
                    ELSE N'Đã từ chối hóa đơn OCR!' END AS Message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 4. SP: sp_Admin_UpsertOcrDictionary (Thêm / Sửa từ khóa viết tắt hóa đơn siêu thị)
IF OBJECT_ID('sp_Admin_UpsertOcrDictionary', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_UpsertOcrDictionary;
GO

CREATE PROCEDURE sp_Admin_UpsertOcrDictionary
    @RawKeyword NVARCHAR(150),
    @CleanIngredientName NVARCHAR(150),
    @DefaultCategory NVARCHAR(50) = N'Thịt cá',
    @DefaultStorageZone VARCHAR(20) = 'CHILLER',
    @DefaultUnit NVARCHAR(20) = 'g',
    @DefaultExpiryDays INT = 3,
    @StoreChain NVARCHAR(50) = N'Tất cả siêu thị',
    @AdminUserId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        INSERT INTO OCR_Dictionary (RawKeyword, CleanIngredientName, DefaultCategory, DefaultStorageZone, DefaultUnit, DefaultExpiryDays, StoreChain)
        VALUES (UPPER(LTRIM(RTRIM(@RawKeyword))), LTRIM(RTRIM(@CleanIngredientName)), @DefaultCategory, @DefaultStorageZone, @DefaultUnit, @DefaultExpiryDays, @StoreChain);

        DECLARE @NewId INT = SCOPE_IDENTITY();

        INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, NewValues, IpAddress, LoggedAt)
        VALUES (@AdminUserId, 'ADD_OCR_DICT', 'OCR_Dictionary', CAST(@NewId AS VARCHAR(50)),
                CONCAT(N'Từ điển Bill OCR: [', @RawKeyword, N'] -> [', @CleanIngredientName, N']'), '127.0.0.1', SYSUTCDATETIME());

        COMMIT TRANSACTION;
        SELECT 1 AS Success, N'Đã thêm quy tắc dịch hóa đơn OCR thành công!' AS Message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 5. SP: sp_Admin_CreateNotification (Tạo thông báo phát sóng tới Chuông thông báo của User)
IF OBJECT_ID('sp_Admin_CreateNotification', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_CreateNotification;
GO

CREATE PROCEDURE sp_Admin_CreateNotification
    @Title NVARCHAR(200),
    @Content NVARCHAR(1000),
    @NotificationType VARCHAR(30) = 'SYSTEM',
    @TargetAudience VARCHAR(30) = 'ALL',
    @PriorityLevel VARCHAR(20) = 'NORMAL',
    @AdminUserId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        INSERT INTO System_Notifications (Title, Content, NotificationType, TargetAudience, PriorityLevel, IsActive, CreatedBy, CreatedAt)
        VALUES (LTRIM(RTRIM(@Title)), LTRIM(RTRIM(@Content)), @NotificationType, @TargetAudience, @PriorityLevel, 1, @AdminUserId, SYSUTCDATETIME());

        DECLARE @NewNotifId INT = SCOPE_IDENTITY();

        INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, NewValues, IpAddress, LoggedAt)
        VALUES (@AdminUserId, 'BROADCAST_NOTIFICATION', 'System_Notifications', CAST(@NewNotifId AS VARCHAR(50)),
                CONCAT(N'Phát thông báo hệ thống: ', @Title, N' (Đối tượng: ', @TargetAudience, N')'), '127.0.0.1', SYSUTCDATETIME());

        COMMIT TRANSACTION;
        SELECT 1 AS Success, N'Đã phát sóng thông báo tới người dùng thành công!' AS Message, @NewNotifId AS NotificationId;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 6. SP: sp_Admin_UpdateSystemConfig (Cập nhật tham số nghiệp vụ hệ thống)
IF OBJECT_ID('sp_Admin_UpdateSystemConfig', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_UpdateSystemConfig;
GO

CREATE PROCEDURE sp_Admin_UpdateSystemConfig
    @ConfigKey VARCHAR(80),
    @ConfigValue NVARCHAR(500),
    @AdminUserId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @OldVal NVARCHAR(500);
        SELECT @OldVal = ConfigValue FROM System_Configs WHERE ConfigKey = @ConfigKey;

        UPDATE System_Configs
        SET ConfigValue = @ConfigValue,
            UpdatedAt = SYSUTCDATETIME()
        WHERE ConfigKey = @ConfigKey;

        INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, OldValues, NewValues, IpAddress, LoggedAt)
        VALUES (@AdminUserId, 'UPDATE_SYS_CONFIG', 'System_Configs', @ConfigKey,
                CONCAT(@ConfigKey, ': ', @OldVal),
                CONCAT(@ConfigKey, ': ', @ConfigValue),
                '127.0.0.1', SYSUTCDATETIME());

        COMMIT TRANSACTION;
        SELECT 1 AS Success, N'Cập nhật tham số cấu hình hệ thống thành công!' AS Message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 7. SP: sp_Admin_UpdateAiConfig (Cập nhật cấu hình Model, Quota & System Prompt AI)
IF OBJECT_ID('sp_Admin_UpdateAiConfig', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_UpdateAiConfig;
GO

CREATE PROCEDURE sp_Admin_UpdateAiConfig
    @FeatureCode VARCHAR(40),
    @ModelName VARCHAR(80),
    @Temperature DECIMAL(3,2),
    @DailyQuotaPerUser INT,
    @StrictAllergenGuard BIT,
    @SystemPromptTemplate NVARCHAR(MAX),
    @IsEnabled BIT,
    @AdminUserId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        UPDATE AI_Configs
        SET ModelName = @ModelName,
            Temperature = @Temperature,
            DailyQuotaPerUser = @DailyQuotaPerUser,
            StrictAllergenGuard = @StrictAllergenGuard,
            SystemPromptTemplate = @SystemPromptTemplate,
            IsEnabled = @IsEnabled,
            UpdatedAt = SYSUTCDATETIME()
        WHERE FeatureCode = @FeatureCode;

        INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, NewValues, IpAddress, LoggedAt)
        VALUES (@AdminUserId, 'UPDATE_AI_CONFIG', 'AI_Configs', @FeatureCode,
                CONCAT(N'Cập nhật AI [', @FeatureCode, N']: Model=', @ModelName, N', Quota=', @DailyQuotaPerUser, N'/ngày, AllergenGuard=', @StrictAllergenGuard),
                '127.0.0.1', SYSUTCDATETIME());

        COMMIT TRANSACTION;
        SELECT 1 AS Success, N'Đã lưu cấu hình Trợ lý AI và System Prompt thành công!' AS Message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

PRINT N'Đã khởi tạo hoàn tất các bảng và Stored Procedures mở rộng cho Admin Portal & User Notification!';
GO
