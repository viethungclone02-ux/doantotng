USE SmartMealVN;
GO

-- =========================================================================================
-- TẬP HỢP CÁC STORED PROCEDURES CHO PHÂN HỆ QUẢN TRỊ VIÊN (ADMIN PORTAL)
-- HỆ THỐNG SMARTMEAL-VN - ĐỒ ÁN TỐT NGHIỆP 2026
-- BẢO VỆ DỮ LIỆU, TỐI ƯU HÓA INDEX VÀ ĐẢM BẢO CHUẨN 4 TIÊU CHÍ (LỌC, TÌM KIẾM, SẮP XẾP, PHÂN TRANG)
-- =========================================================================================

-- 1. STORED PROCEDURE: sp_Admin_GetIngredients_Paged
-- Lấy danh sách nguyên liệu phân trang, tìm kiếm, lọc theo danh mục & dị ứng
IF OBJECT_ID('sp_Admin_GetIngredients_Paged', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_GetIngredients_Paged;
GO

CREATE PROCEDURE sp_Admin_GetIngredients_Paged
    @Search NVARCHAR(100) = NULL,
    @Category NVARCHAR(50) = NULL,
    @AllergenId INT = NULL,
    @IsVegetarian BIT = NULL,
    @Page INT = 1,
    @PageSize INT = 10,
    @SortBy VARCHAR(30) = 'IngredientId',
    @SortDir VARCHAR(4) = 'ASC'
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @Offset INT = (@Page - 1) * @PageSize;
    DECLARE @CleanSearch NVARCHAR(100) = NULL;
    IF @Search IS NOT NULL AND LTRIM(RTRIM(@Search)) <> ''
        SET @CleanSearch = '%' + LTRIM(RTRIM(@Search)) + '%';

    -- 1. Đếm tổng số bản ghi thỏa điều kiện lọc
    DECLARE @TotalCount INT;
    SELECT @TotalCount = COUNT(*)
    FROM Ingredients i
    LEFT JOIN Allergens a ON i.AllergenId = a.AllergenId
    WHERE i.IsDeleted = 0
      AND (@CleanSearch IS NULL OR i.IngredientName LIKE @CleanSearch OR i.IngredientCode LIKE @CleanSearch)
      AND (@Category IS NULL OR @Category = '' OR @Category = 'ALL' OR i.Category = @Category)
      AND (@AllergenId IS NULL OR @AllergenId = 0 OR i.AllergenId = @AllergenId)
      AND (@IsVegetarian IS NULL OR i.IsVegetarian = @IsVegetarian);

    -- 2. Trả về trang dữ liệu
    SELECT 
        i.IngredientId,
        i.IngredientCode,
        i.IngredientName,
        i.Category,
        i.DefaultUnit,
        i.CaloriesPer100g,
        i.ProteinPer100g,
        i.CarbsPer100g,
        i.FatPer100g,
        i.AveragePriceVND,
        i.IsVegetarian,
        i.AllergenId,
        a.AllergenName,
        a.AllergenCode,
        i.CreatedAt,
        @TotalCount AS TotalCount,
        @Page AS CurrentPage,
        @PageSize AS PageSize,
        CEILING(CAST(@TotalCount AS FLOAT) / CAST(CASE WHEN @PageSize = 0 THEN 1 ELSE @PageSize END AS FLOAT)) AS TotalPages
    FROM Ingredients i
    LEFT JOIN Allergens a ON i.AllergenId = a.AllergenId
    WHERE i.IsDeleted = 0
      AND (@CleanSearch IS NULL OR i.IngredientName LIKE @CleanSearch OR i.IngredientCode LIKE @CleanSearch)
      AND (@Category IS NULL OR @Category = '' OR @Category = 'ALL' OR i.Category = @Category)
      AND (@AllergenId IS NULL OR @AllergenId = 0 OR i.AllergenId = @AllergenId)
      AND (@IsVegetarian IS NULL OR i.IsVegetarian = @IsVegetarian)
    ORDER BY 
        CASE WHEN @SortBy = 'IngredientName' AND @SortDir = 'ASC' THEN i.IngredientName END ASC,
        CASE WHEN @SortBy = 'IngredientName' AND @SortDir = 'DESC' THEN i.IngredientName END DESC,
        CASE WHEN @SortBy = 'Calories' AND @SortDir = 'ASC' THEN i.CaloriesPer100g END ASC,
        CASE WHEN @SortBy = 'Calories' AND @SortDir = 'DESC' THEN i.CaloriesPer100g END DESC,
        CASE WHEN @SortBy = 'Protein' AND @SortDir = 'ASC' THEN i.ProteinPer100g END ASC,
        CASE WHEN @SortBy = 'Protein' AND @SortDir = 'DESC' THEN i.ProteinPer100g END DESC,
        CASE WHEN @SortBy = 'Price' AND @SortDir = 'ASC' THEN i.AveragePriceVND END ASC,
        CASE WHEN @SortBy = 'Price' AND @SortDir = 'DESC' THEN i.AveragePriceVND END DESC,
        CASE WHEN @SortBy = 'IngredientId' AND @SortDir = 'DESC' THEN i.IngredientId END DESC,
        i.IngredientId ASC
    OFFSET @Offset ROWS
    FETCH NEXT @PageSize ROWS ONLY;
END;
GO

-- 2. STORED PROCEDURE: sp_Admin_UpsertIngredient
-- Thêm mới hoặc Cập nhật Nguyên Liệu
IF OBJECT_ID('sp_Admin_UpsertIngredient', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_UpsertIngredient;
GO

CREATE PROCEDURE sp_Admin_UpsertIngredient
    @IngredientId INT = NULL,
    @IngredientCode VARCHAR(50),
    @IngredientName NVARCHAR(150),
    @Category NVARCHAR(50),
    @DefaultUnit NVARCHAR(20),
    @CaloriesPer100g INT = 0,
    @ProteinPer100g DECIMAL(5,2) = 0,
    @CarbsPer100g DECIMAL(5,2) = 0,
    @FatPer100g DECIMAL(5,2) = 0,
    @AveragePriceVND DECIMAL(18,2) = 0,
    @IsVegetarian BIT = 0,
    @AllergenId INT = NULL,
    @AdminUserId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        IF @IngredientId IS NULL OR @IngredientId = 0
        BEGIN
            -- INSERT MỚI
            IF EXISTS (SELECT 1 FROM Ingredients WHERE IngredientCode = @IngredientCode AND IsDeleted = 0)
            BEGIN
                RAISERROR(N'Mã nguyên liệu này đã tồn tại trong hệ thống!', 16, 1);
                ROLLBACK TRANSACTION;
                RETURN;
            END

            INSERT INTO Ingredients (
                IngredientCode, IngredientName, Category, DefaultUnit,
                CaloriesPer100g, ProteinPer100g, CarbsPer100g, FatPer100g,
                AveragePriceVND, IsVegetarian, AllergenId, IsDeleted, CreatedAt
            )
            VALUES (
                @IngredientCode, @IngredientName, @Category, @DefaultUnit,
                @CaloriesPer100g, @ProteinPer100g, @CarbsPer100g, @FatPer100g,
                @AveragePriceVND, @IsVegetarian, @AllergenId, 0, SYSUTCDATETIME()
            );

            SET @IngredientId = SCOPE_IDENTITY();

            -- Ghi Audit Log
            INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, NewValues, IpAddress, LoggedAt)
            VALUES (@AdminUserId, 'CREATE', 'Ingredients', CAST(@IngredientId AS VARCHAR), 
                    CONCAT(N'Thêm mới nguyên liệu: ', @IngredientName), '127.0.0.1', SYSUTCDATETIME());
        END
        ELSE
        BEGIN
            -- UPDATE CÓ SẴN
            IF NOT EXISTS (SELECT 1 FROM Ingredients WHERE IngredientId = @IngredientId AND IsDeleted = 0)
            BEGIN
                RAISERROR(N'Nguyên liệu không tồn tại hoặc đã bị xóa!', 16, 1);
                ROLLBACK TRANSACTION;
                RETURN;
            END

            UPDATE Ingredients
            SET IngredientName = @IngredientName,
                Category = @Category,
                DefaultUnit = @DefaultUnit,
                CaloriesPer100g = @CaloriesPer100g,
                ProteinPer100g = @ProteinPer100g,
                CarbsPer100g = @CarbsPer100g,
                FatPer100g = @FatPer100g,
                AveragePriceVND = @AveragePriceVND,
                IsVegetarian = @IsVegetarian,
                AllergenId = @AllergenId
            WHERE IngredientId = @IngredientId;

            -- Ghi Audit Log
            INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, NewValues, IpAddress, LoggedAt)
            VALUES (@AdminUserId, 'UPDATE', 'Ingredients', CAST(@IngredientId AS VARCHAR), 
                    CONCAT(N'Cập nhật nguyên liệu: ', @IngredientName), '127.0.0.1', SYSUTCDATETIME());
        END

        COMMIT TRANSACTION;

        SELECT @IngredientId AS IngredientId, N'Lưu nguyên liệu thành công!' AS Message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 3. STORED PROCEDURE: sp_Admin_DeleteIngredient
-- Xóa mềm nguyên liệu
IF OBJECT_ID('sp_Admin_DeleteIngredient', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_DeleteIngredient;
GO

CREATE PROCEDURE sp_Admin_DeleteIngredient
    @IngredientId INT,
    @AdminUserId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        UPDATE Ingredients
        SET IsDeleted = 1
        WHERE IngredientId = @IngredientId;

        INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, NewValues, IpAddress, LoggedAt)
        VALUES (@AdminUserId, 'DELETE', 'Ingredients', CAST(@IngredientId AS VARCHAR), 
                N'Xóa mềm nguyên liệu khỏi hệ thống', '127.0.0.1', SYSUTCDATETIME());

        COMMIT TRANSACTION;
        SELECT 1 AS Success, N'Đã xóa nguyên liệu thành công!' AS Message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 4. STORED PROCEDURE: sp_Admin_GetStorePrices_Matrix
-- Lấy ma trận so sánh đơn giá của 3 siêu thị/chợ cho tất cả nguyên liệu
IF OBJECT_ID('sp_Admin_GetStorePrices_Matrix', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_GetStorePrices_Matrix;
GO

CREATE PROCEDURE sp_Admin_GetStorePrices_Matrix
    @Search NVARCHAR(100) = NULL,
    @Category NVARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @CleanSearch NVARCHAR(100) = NULL;
    IF @Search IS NOT NULL AND LTRIM(RTRIM(@Search)) <> ''
        SET @CleanSearch = '%' + LTRIM(RTRIM(@Search)) + '%';

    SELECT 
        i.IngredientId,
        i.IngredientCode,
        i.IngredientName,
        i.Category,
        i.DefaultUnit,
        i.AveragePriceVND,
        -- Đơn giá tại Bách Hóa Xanh (StoreCode: BHX, StoreId: 1)
        ISNULL(MAX(CASE WHEN sl.StoreCode = 'BHX' THEN sp.PriceVND END), i.AveragePriceVND) AS PriceBHX,
        MAX(CASE WHEN sl.StoreCode = 'BHX' THEN sp.LastUpdated END) AS UpdatedBHX,
        -- Đơn giá tại Chợ Dân Sinh (StoreCode: CHO, StoreId: 2)
        ISNULL(MAX(CASE WHEN sl.StoreCode = 'CHO' THEN sp.PriceVND END), ROUND(i.AveragePriceVND * 0.9, -2)) AS PriceCho,
        MAX(CASE WHEN sl.StoreCode = 'CHO' THEN sp.LastUpdated END) AS UpdatedCho,
        -- Đơn giá tại WinMart+ (StoreCode: WIN, StoreId: 3)
        ISNULL(MAX(CASE WHEN sl.StoreCode = 'WIN' THEN sp.PriceVND END), ROUND(i.AveragePriceVND * 1.05, -2)) AS PriceWinMart,
        MAX(CASE WHEN sl.StoreCode = 'WIN' THEN sp.LastUpdated END) AS UpdatedWinMart
    FROM Ingredients i
    LEFT JOIN Store_Prices sp ON i.IngredientId = sp.IngredientId
    LEFT JOIN Store_Locations sl ON sp.StoreId = sl.StoreId
    WHERE i.IsDeleted = 0
      AND (@CleanSearch IS NULL OR i.IngredientName LIKE @CleanSearch OR i.IngredientCode LIKE @CleanSearch)
      AND (@Category IS NULL OR @Category = '' OR @Category = 'ALL' OR i.Category = @Category)
    GROUP BY 
        i.IngredientId, i.IngredientCode, i.IngredientName, i.Category, i.DefaultUnit, i.AveragePriceVND
    ORDER BY i.Category, i.IngredientName;
END;
GO

-- 5. STORED PROCEDURE: sp_Admin_UpdateStorePrice
-- Cập nhật đơn giá nguyên liệu tại siêu thị cụ thể
IF OBJECT_ID('sp_Admin_UpdateStorePrice', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_UpdateStorePrice;
GO

CREATE PROCEDURE sp_Admin_UpdateStorePrice
    @IngredientId INT,
    @StoreCode VARCHAR(50),
    @NewPrice DECIMAL(18,2),
    @AdminUserId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @StoreId INT;
        SELECT @StoreId = StoreId FROM Store_Locations WHERE StoreCode = @StoreCode;
        IF @StoreId IS NULL
        BEGIN
            RAISERROR(N'Địa điểm siêu thị/chợ không tồn tại!', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        IF @NewPrice < 0
        BEGIN
            RAISERROR(N'Đơn giá không được âm!', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        DECLARE @DefaultUnit NVARCHAR(20) = N'g';
        SELECT @DefaultUnit = DefaultUnit FROM Ingredients WHERE IngredientId = @IngredientId;

        -- MERGE (UPSERT) vào Store_Prices
        MERGE Store_Prices AS target
        USING (SELECT @StoreId AS StoreId, @IngredientId AS IngredientId) AS source
        ON (target.StoreId = source.StoreId AND target.IngredientId = source.IngredientId)
        WHEN MATCHED THEN
            UPDATE SET target.PriceVND = @NewPrice, target.LastUpdated = SYSUTCDATETIME()
        WHEN NOT MATCHED THEN
            INSERT (StoreId, IngredientId, PriceVND, Unit, LastUpdated)
            VALUES (@StoreId, @IngredientId, @NewPrice, @DefaultUnit, SYSUTCDATETIME());

        -- Cập nhật giá trung bình trong bảng Ingredients
        UPDATE Ingredients
        SET AveragePriceVND = (SELECT AVG(PriceVND) FROM Store_Prices WHERE IngredientId = @IngredientId)
        WHERE IngredientId = @IngredientId;

        -- Ghi Audit Log
        INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, NewValues, IpAddress, LoggedAt)
        VALUES (@AdminUserId, 'UPDATE_PRICE', 'Store_Prices', 
                CONCAT('Ing:', @IngredientId, '_Store:', @StoreCode), 
                CONCAT(N'Cập nhật giá ', @StoreCode, N': ', @NewPrice, N'đ'), '127.0.0.1', SYSUTCDATETIME());

        COMMIT TRANSACTION;
        SELECT 1 AS Success, N'Cập nhật đơn giá thành công!' AS Message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 6. STORED PROCEDURE: sp_Admin_GetUsers_Paged
-- Lấy danh sách người dùng kèm thông số thể chất, dinh dưỡng, dị ứng
IF OBJECT_ID('sp_Admin_GetUsers_Paged', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_GetUsers_Paged;
GO

CREATE PROCEDURE sp_Admin_GetUsers_Paged
    @Search NVARCHAR(100) = NULL,
    @Role NVARCHAR(20) = NULL,
    @Status NVARCHAR(20) = NULL,
    @Page INT = 1,
    @PageSize INT = 10
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @Offset INT = (@Page - 1) * @PageSize;
    DECLARE @CleanSearch NVARCHAR(100) = NULL;
    IF @Search IS NOT NULL AND LTRIM(RTRIM(@Search)) <> ''
        SET @CleanSearch = '%' + LTRIM(RTRIM(@Search)) + '%';

    DECLARE @TotalCount INT;
    SELECT @TotalCount = COUNT(*)
    FROM Users u
    WHERE u.IsDeleted = 0
      AND (@CleanSearch IS NULL OR u.FullName LIKE @CleanSearch OR u.Email LIKE @CleanSearch OR u.PhoneNumber LIKE @CleanSearch)
      AND (@Role IS NULL OR @Role = '' OR @Role = 'ALL' OR u.Role = @Role)
      AND (@Status IS NULL OR @Status = '' OR @Status = 'ALL' OR u.Status = @Status);

    SELECT 
        u.UserId,
        u.Email,
        u.FullName,
        u.PhoneNumber,
        u.Role,
        u.Status,
        u.CreatedAt,
        -- Thông tin thể chất (User_Health_Profiles)
        hp.Gender,
        hp.Age,
        hp.HeightCm,
        hp.WeightKg,
        hp.ActivityLevel,
        hp.Goal,
        hp.TargetCalories,
        hp.TargetProteinG,
        hp.WeeklyBudgetVND,
        -- Danh sách nhãn dị ứng gom nhóm
        (
            SELECT STRING_AGG(a.AllergenName, N', ')
            FROM User_Allergies ua
            JOIN Allergens a ON ua.AllergenId = a.AllergenId
            WHERE ua.UserId = u.UserId
        ) AS AllergiesList,
        -- Quy tắc ăn chay
        dr.AutoLunarVegetarian,
        dr.VegetarianSchedule,
        @TotalCount AS TotalCount,
        @Page AS CurrentPage,
        @PageSize AS PageSize,
        CEILING(CAST(@TotalCount AS FLOAT) / CAST(CASE WHEN @PageSize = 0 THEN 1 ELSE @PageSize END AS FLOAT)) AS TotalPages
    FROM Users u
    LEFT JOIN User_Health_Profiles hp ON u.UserId = hp.UserId
    LEFT JOIN User_Dietary_Rules dr ON u.UserId = dr.UserId
    WHERE u.IsDeleted = 0
      AND (@CleanSearch IS NULL OR u.FullName LIKE @CleanSearch OR u.Email LIKE @CleanSearch OR u.PhoneNumber LIKE @CleanSearch)
      AND (@Role IS NULL OR @Role = '' OR @Role = 'ALL' OR u.Role = @Role)
      AND (@Status IS NULL OR @Status = '' OR @Status = 'ALL' OR u.Status = @Status)
    ORDER BY u.UserId DESC
    OFFSET @Offset ROWS
    FETCH NEXT @PageSize ROWS ONLY;
END;
GO

-- 7. STORED PROCEDURE: sp_Admin_UpdateUserStatus
-- Khóa hoặc Mở khóa tài khoản người dùng
IF OBJECT_ID('sp_Admin_UpdateUserStatus', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_UpdateUserStatus;
GO

CREATE PROCEDURE sp_Admin_UpdateUserStatus
    @TargetUserId INT,
    @NewStatus NVARCHAR(20), -- 'Active', 'Locked', 'Suspended'
    @AdminUserId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        IF NOT EXISTS (SELECT 1 FROM Users WHERE UserId = @TargetUserId)
        BEGIN
            RAISERROR(N'Tài khoản không tồn tại!', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        UPDATE Users
        SET Status = @NewStatus,
            UpdatedAt = SYSUTCDATETIME()
        WHERE UserId = @TargetUserId;

        INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, NewValues, IpAddress, LoggedAt)
        VALUES (@AdminUserId, 'USER_STATUS_CHANGE', 'Users', CAST(@TargetUserId AS VARCHAR), 
                CONCAT(N'Đổi trạng thái tài khoản thành: ', @NewStatus), '127.0.0.1', SYSUTCDATETIME());

        COMMIT TRANSACTION;
        SELECT 1 AS Success, CONCAT(N'Đã cập nhật trạng thái tài khoản sang ', @NewStatus) AS Message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 8. STORED PROCEDURE: sp_Admin_GetAuditLogs_Paged
-- Lấy lịch sử thao tác hệ thống Audit Logs
IF OBJECT_ID('sp_Admin_GetAuditLogs_Paged', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_GetAuditLogs_Paged;
GO

CREATE PROCEDURE sp_Admin_GetAuditLogs_Paged
    @Search NVARCHAR(100) = NULL,
    @EntityName NVARCHAR(50) = NULL,
    @Action NVARCHAR(50) = NULL,
    @FromDate DATETIME2 = NULL,
    @ToDate DATETIME2 = NULL,
    @Page INT = 1,
    @PageSize INT = 15
AS
BEGIN
    SET NOCOUNT ON;

    SET @Page = CASE WHEN ISNULL(@Page, 1) < 1 THEN 1 ELSE @Page END;
    SET @PageSize = CASE WHEN ISNULL(@PageSize, 15) < 1 THEN 15 WHEN @PageSize > 100 THEN 100 ELSE @PageSize END;

    DECLARE @Offset INT = (@Page - 1) * @PageSize;
    DECLARE @CleanSearch NVARCHAR(100) = NULL;
    IF @Search IS NOT NULL AND LTRIM(RTRIM(@Search)) <> ''
        SET @CleanSearch = N'%' + LTRIM(RTRIM(@Search)) + N'%';

    DECLARE @TotalCount INT;
    SELECT @TotalCount = COUNT(*)
    FROM Audit_Logs l
    LEFT JOIN Users u ON l.UserId = u.UserId
    WHERE (@CleanSearch IS NULL OR l.Action LIKE @CleanSearch OR l.EntityName LIKE @CleanSearch
           OR l.EntityId LIKE @CleanSearch OR u.FullName LIKE @CleanSearch OR u.Email LIKE @CleanSearch
           OR l.OldValues LIKE @CleanSearch OR l.NewValues LIKE @CleanSearch OR l.IpAddress LIKE @CleanSearch)
      AND (@EntityName IS NULL OR @EntityName = '' OR @EntityName = 'ALL' OR l.EntityName = @EntityName)
      AND (@Action IS NULL OR @Action = '' OR @Action = 'ALL' OR l.Action LIKE N'%' + @Action + N'%')
      AND (@FromDate IS NULL OR l.LoggedAt >= @FromDate)
      AND (@ToDate IS NULL OR l.LoggedAt < @ToDate);

    SELECT
        l.LogId,
        l.UserId,
        ISNULL(u.FullName, N'Hệ thống / Ẩn danh') AS UserFullName,
        ISNULL(u.Email, 'system') AS UserEmail,
        ISNULL(u.Role, 'System') AS ActorRole,
        l.Action,
        l.EntityName,
        l.EntityId,
        l.OldValues,
        l.NewValues,
        NULLIF(l.IpAddress, '') AS IpAddress,
        l.LoggedAt,
        @TotalCount AS TotalCount,
        @Page AS CurrentPage,
        @PageSize AS PageSize,
        CASE WHEN @TotalCount = 0 THEN 0 ELSE CEILING(CAST(@TotalCount AS DECIMAL(18,2)) / @PageSize) END AS TotalPages
    FROM Audit_Logs l
    LEFT JOIN Users u ON l.UserId = u.UserId
    WHERE (@CleanSearch IS NULL OR l.Action LIKE @CleanSearch OR l.EntityName LIKE @CleanSearch
           OR l.EntityId LIKE @CleanSearch OR u.FullName LIKE @CleanSearch OR u.Email LIKE @CleanSearch
           OR l.OldValues LIKE @CleanSearch OR l.NewValues LIKE @CleanSearch OR l.IpAddress LIKE @CleanSearch)
      AND (@EntityName IS NULL OR @EntityName = '' OR @EntityName = 'ALL' OR l.EntityName = @EntityName)
      AND (@Action IS NULL OR @Action = '' OR @Action = 'ALL' OR l.Action LIKE N'%' + @Action + N'%')
      AND (@FromDate IS NULL OR l.LoggedAt >= @FromDate)
      AND (@ToDate IS NULL OR l.LoggedAt < @ToDate)
    ORDER BY l.LoggedAt DESC, l.LogId DESC
    OFFSET @Offset ROWS
    FETCH NEXT @PageSize ROWS ONLY;
END;
GO
