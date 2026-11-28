USE SmartMealVN;
GO

-- =========================================================================================
-- STORED PROCEDURES & SEED DATA: DỊ ỨNG, KHẨU VỊ, ĂN CHAY & QUẢN LÝ NGƯỜI DÙNG ADMIN
-- =========================================================================================

-- 1. PROCEDURE: sp_SaveUserFoodRestrictions
IF OBJECT_ID('sp_SaveUserFoodRestrictions', 'P') IS NOT NULL
    DROP PROCEDURE sp_SaveUserFoodRestrictions;
GO

CREATE PROCEDURE sp_SaveUserFoodRestrictions
    @UserId INT,
    @RestrictionsJson NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        -- Xóa dị ứng cũ của user
        DELETE FROM User_Allergies WHERE UserId = @UserId;

        -- Bóc tách JSON nếu có
        IF @RestrictionsJson IS NOT NULL AND ISJSON(@RestrictionsJson) = 1
        BEGIN
            -- Bảng tạm lưu items
            DECLARE @TempRestr TABLE (
                AllergenGroupId INT,
                CustomKeyword NVARCHAR(150),
                RestrictionType NVARCHAR(20),
                SeverityLevel NVARCHAR(20)
            );

            INSERT INTO @TempRestr (AllergenGroupId, CustomKeyword, RestrictionType, SeverityLevel)
            SELECT
                TRY_CAST(JSON_VALUE(value, '$.allergenGroupId') AS INT),
                JSON_VALUE(value, '$.customKeyword'),
                ISNULL(JSON_VALUE(value, '$.restrictionType'), 'ALLERGY'),
                CASE 
                    WHEN JSON_VALUE(value, '$.severityLevel') = 'Critical' THEN 'Severe'
                    WHEN JSON_VALUE(value, '$.severityLevel') = 'Medium' THEN 'Moderate'
                    WHEN JSON_VALUE(value, '$.severityLevel') IN ('High', 'Severe', 'Moderate', 'Mild') THEN JSON_VALUE(value, '$.severityLevel')
                    ELSE 'High'
                END
            FROM OPENJSON(@RestrictionsJson);

            -- 1. Thêm các dị ứng có AllergenGroupId
            INSERT INTO User_Allergies (UserId, AllergenId, SeverityLevel, CreatedAt)
            SELECT 
                @UserId,
                t.AllergenGroupId,
                t.SeverityLevel,
                SYSUTCDATETIME()
            FROM @TempRestr t
            WHERE t.RestrictionType = 'ALLERGY' 
              AND t.AllergenGroupId IS NOT NULL
              AND EXISTS (SELECT 1 FROM Allergens a WHERE a.AllergenId = t.AllergenGroupId);

            -- 2. Thêm các dị ứng dạng CustomKeyword
            DECLARE @CustomKw NVARCHAR(150), @Severity NVARCHAR(20);
            DECLARE curCustom CURSOR LOCAL FAST_FORWARD FOR
            SELECT CustomKeyword, SeverityLevel 
            FROM @TempRestr 
            WHERE RestrictionType = 'ALLERGY' 
              AND (AllergenGroupId IS NULL OR AllergenGroupId = 0)
              AND CustomKeyword IS NOT NULL AND LTRIM(RTRIM(CustomKeyword)) <> '';

            OPEN curCustom;
            FETCH NEXT FROM curCustom INTO @CustomKw, @Severity;

            WHILE @@FETCH_STATUS = 0
            BEGIN
                DECLARE @FoundAlgId INT = NULL;
                SELECT TOP 1 @FoundAlgId = AllergenId 
                FROM Allergens 
                WHERE AllergenName LIKE CONCAT('%', @CustomKw, '%') OR @CustomKw LIKE CONCAT('%', AllergenName, '%');

                IF @FoundAlgId IS NULL
                BEGIN
                    DECLARE @NewCode VARCHAR(50) = CONCAT('CUSTOM_', RIGHT(CAST(NEWID() AS VARCHAR(36)), 6));
                    INSERT INTO Allergens (AllergenCode, AllergenName, Description, IsActive)
                    VALUES (@NewCode, @CustomKw, N'Dị ứng do người dùng tự nhập', 1);
                    SET @FoundAlgId = SCOPE_IDENTITY();
                END

                IF NOT EXISTS (SELECT 1 FROM User_Allergies WHERE UserId = @UserId AND AllergenId = @FoundAlgId)
                BEGIN
                    INSERT INTO User_Allergies (UserId, AllergenId, SeverityLevel, CreatedAt)
                    VALUES (@UserId, @FoundAlgId, ISNULL(@Severity, 'High'), SYSUTCDATETIME());
                END

                FETCH NEXT FROM curCustom INTO @CustomKw, @Severity;
            END

            CLOSE curCustom;
            DEALLOCATE curCustom;

            -- 3. Gom các mục DISLIKE vào DislikedIngredients trong User_Dietary_Rules
            DECLARE @Dislikes NVARCHAR(MAX);
            SELECT @Dislikes = STRING_AGG(CustomKeyword, N', ')
            FROM @TempRestr
            WHERE RestrictionType = 'DISLIKE' AND CustomKeyword IS NOT NULL AND LTRIM(RTRIM(CustomKeyword)) <> '';

            IF @Dislikes IS NOT NULL
            BEGIN
                IF EXISTS (SELECT 1 FROM User_Dietary_Rules WHERE UserId = @UserId)
                BEGIN
                    UPDATE User_Dietary_Rules 
                    SET DislikedIngredients = @Dislikes, UpdatedAt = SYSUTCDATETIME()
                    WHERE UserId = @UserId;
                END
                ELSE
                BEGIN
                    INSERT INTO User_Dietary_Rules (UserId, AutoLunarVegetarian, VegetarianSchedule, GymVegetarianType, DislikedIngredients, UpdatedAt)
                    VALUES (@UserId, 0, 'None', 'OvoLacto', @Dislikes, SYSUTCDATETIME());
                END
            END
        END

        COMMIT TRANSACTION;
        SELECT 1 AS Success, N'Lưu dị ứng và khẩu vị thành công!' AS Message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 2. PROCEDURE: sp_GetUserFoodRestrictions
IF OBJECT_ID('sp_GetUserFoodRestrictions', 'P') IS NOT NULL
    DROP PROCEDURE sp_GetUserFoodRestrictions;
GO

CREATE PROCEDURE sp_GetUserFoodRestrictions
    @UserId INT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT 
        ua.UserAllergyId AS RestrictionId,
        ua.UserId,
        ua.AllergenId AS AllergenGroupId,
        a.AllergenName AS AllergenGroupName,
        a.AllergenCode,
        NULL AS IngredientId,
        NULL AS IngredientName,
        a.AllergenName AS CustomKeyword,
        'ALLERGY' AS RestrictionType,
        ua.SeverityLevel,
        a.AllergenName AS DisplayName
    FROM User_Allergies ua
    JOIN Allergens a ON ua.AllergenId = a.AllergenId
    WHERE ua.UserId = @UserId;
END;
GO

-- 3. PROCEDURE: sp_Admin_GetUsers_Paged
-- Lấy danh sách người dùng kèm đầy đủ thông số Thể Chất, Dinh Dưỡng, Ngân Sách, Dị Ứng & Ăn Chay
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
        hp.TargetCarbsG,
        hp.TargetFatG,
        hp.WeeklyBudgetVND,
        -- Danh sách nhãn dị ứng gom nhóm
        (
            SELECT STRING_AGG(a.AllergenName, N', ')
            FROM User_Allergies ua
            JOIN Allergens a ON ua.AllergenId = a.AllergenId
            WHERE ua.UserId = u.UserId
        ) AS AllergiesList,
        -- Quy tắc ăn chay & Khẩu vị
        ISNULL(dr.AutoLunarVegetarian, 0) AS AutoLunarVegetarian,
        ISNULL(dr.VegetarianSchedule, 'None') AS VegetarianSchedule,
        dr.GymVegetarianType,
        dr.DislikedIngredients,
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

-- 4. BỔ SUNG DỮ LIỆU THỰC TẾ CHO USER ĐỂ HIỂN THỊ ĐẦY ĐỦ THỂ CHẤT, MỤC TIÊU, NGÂN SÁCH, DỊ ỨNG & ĂN CHAY
-- Đảm bảo User 3 (Trần Văn Gym) có dị ứng Sữa bò tươi (Lactose)
IF NOT EXISTS (SELECT 1 FROM User_Allergies WHERE UserId = 3 AND AllergenId = 3)
    INSERT INTO User_Allergies (UserId, AllergenId, SeverityLevel, CreatedAt) VALUES (3, 3, 'High', SYSUTCDATETIME());

-- Đảm bảo User 4 (test) có dị ứng Gluten (Lúa mì)
IF NOT EXISTS (SELECT 1 FROM User_Allergies WHERE UserId = 4 AND AllergenId = 5)
    INSERT INTO User_Allergies (UserId, AllergenId, SeverityLevel, CreatedAt) VALUES (4, 5, 'High', SYSUTCDATETIME());

-- Đảm bảo User 12 (test2) có dị ứng Đậu phộng & Trứng gia cầm
IF NOT EXISTS (SELECT 1 FROM User_Allergies WHERE UserId = 12 AND AllergenId = 2)
    INSERT INTO User_Allergies (UserId, AllergenId, SeverityLevel, CreatedAt) VALUES (12, 2, 'High', SYSUTCDATETIME());
IF NOT EXISTS (SELECT 1 FROM User_Allergies WHERE UserId = 12 AND AllergenId = 4)
    INSERT INTO User_Allergies (UserId, AllergenId, SeverityLevel, CreatedAt) VALUES (12, 4, 'Moderate', SYSUTCDATETIME());

-- Cập nhật User_Dietary_Rules cho User 12
IF NOT EXISTS (SELECT 1 FROM User_Dietary_Rules WHERE UserId = 12)
    INSERT INTO User_Dietary_Rules (UserId, AutoLunarVegetarian, VegetarianSchedule, GymVegetarianType, DislikedIngredients, UpdatedAt)
    VALUES (12, 1, 'NhiTrai', 'OvoLacto', N'Hành lá, Mướp đắng', SYSUTCDATETIME());
ELSE
    UPDATE User_Dietary_Rules 
    SET AutoLunarVegetarian = 1, VegetarianSchedule = 'NhiTrai', DislikedIngredients = N'Hành lá, Mướp đắng', UpdatedAt = SYSUTCDATETIME()
    WHERE UserId = 12;

-- Cập nhật User_Dietary_Rules cho User 1
IF NOT EXISTS (SELECT 1 FROM User_Dietary_Rules WHERE UserId = 1)
    INSERT INTO User_Dietary_Rules (UserId, AutoLunarVegetarian, VegetarianSchedule, GymVegetarianType, DislikedIngredients, UpdatedAt)
    VALUES (1, 1, 'NhiTrai', 'OvoLacto', N'Cà tím', SYSUTCDATETIME());
ELSE
    UPDATE User_Dietary_Rules 
    SET AutoLunarVegetarian = 1, VegetarianSchedule = 'NhiTrai', DislikedIngredients = N'Cà tím', UpdatedAt = SYSUTCDATETIME()
    WHERE UserId = 1;

PRINT N'Cập nhật Stored Procedures và Seed Data Thể Chất & Dị Ứng thành công!';
GO
