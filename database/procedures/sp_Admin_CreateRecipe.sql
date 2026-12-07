USE SmartMealVN;
GO

-- =========================================================================================
-- STORED PROCEDURE: sp_Admin_CreateRecipe
-- MÔ TẢ: Thêm món ăn mới vào Kho Món Ăn (Bảng Recipes) kèm danh sách Nguyên Liệu (Recipe_Ingredients)
--        và Hướng dẫn cách nấu (CookingInstructions).
-- BẢO VỆ: 100% TRY...CATCH & BEGIN TRANSACTION, tự động map hoặc tạo mới nguyên liệu con nếu chưa có.
-- =========================================================================================

IF OBJECT_ID('sp_Admin_CreateRecipe', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_CreateRecipe;
GO

CREATE PROCEDURE sp_Admin_CreateRecipe
    @RecipeName NVARCHAR(200),
    @RecipeCode VARCHAR(50) = NULL,
    @Cuisine NVARCHAR(50) = 'Vietnam',
    @MealType NVARCHAR(20) = 'Lunch',
    @TotalCalories INT = 0,
    @TotalProteinG DECIMAL(5,2) = 0,
    @TotalCarbsG DECIMAL(5,2) = 0,
    @TotalFatG DECIMAL(5,2) = 0,
    @EstimatedCostVND DECIMAL(18,2) = 0,
    @CookingTimeMinutes INT = 15,
    @Difficulty NVARCHAR(20) = 'Easy',
    @IsVegetarian BIT = 0,
    @IsGymFriendly BIT = 0,
    @CookingInstructions NVARCHAR(MAX),
    @IngredientsJson NVARCHAR(MAX) = NULL, -- JSON Array: [{"name": "Ức gà", "amount": 200, "unit": "g", "notes": ""}]
    @AdminUserId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. Validate dữ liệu đầu vào
        IF @RecipeName IS NULL OR LTRIM(RTRIM(@RecipeName)) = ''
        BEGIN
            RAISERROR(N'Tên món ăn không được để trống!', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        IF @TotalCalories < 0 OR @TotalProteinG < 0 OR @EstimatedCostVND < 0
        BEGIN
            RAISERROR(N'Calo, Chất đạm và Giá tiền không được là số âm!', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        -- 2. Sinh mã RecipeCode nếu chưa truyền
        IF @RecipeCode IS NULL OR LTRIM(RTRIM(@RecipeCode)) = ''
        BEGIN
            SET @RecipeCode = CONCAT('REC_', REPLACE(CONVERT(VARCHAR(20), SYSUTCDATETIME(), 112), '-', ''), '_', RIGHT(CAST(NEWID() AS VARCHAR(36)), 6));
        END

        -- Kiểm tra trùng mã
        IF EXISTS (SELECT 1 FROM Recipes WHERE RecipeCode = @RecipeCode AND IsDeleted = 0)
        BEGIN
            SET @RecipeCode = CONCAT(@RecipeCode, '_', RIGHT(CAST(NEWID() AS VARCHAR(36)), 4));
        END

        -- 3. Insert vào bảng Recipes
        INSERT INTO Recipes (
            RecipeCode,
            RecipeName,
            Description,
            MealType,
            TotalCalories,
            TotalProteinG,
            TotalCarbsG,
            TotalFatG,
            EstimatedCostVND,
            CookingTimeMinutes,
            Difficulty,
            Cuisine,
            IsVegetarian,
            CookingInstructions,
            IsActive,
            IsDeleted,
            CreatedAt
        )
        VALUES (
            @RecipeCode,
            LTRIM(RTRIM(@RecipeName)),
            CONCAT(N'Món ăn ', @Cuisine, N' chuẩn dinh dưỡng Gym & Healthy'),
            @MealType,
            @TotalCalories,
            @TotalProteinG,
            @TotalCarbsG,
            @TotalFatG,
            @EstimatedCostVND,
            @CookingTimeMinutes,
            @Difficulty,
            @Cuisine,
            @IsVegetarian,
            ISNULL(@CookingInstructions, N'Chế biến lửa vừa 15-20 phút đến khi chín tới.'),
            1,
            0,
            SYSUTCDATETIME()
        );

        DECLARE @NewRecipeId INT = SCOPE_IDENTITY();

        -- 4. Bóc tách JSON danh sách nguyên liệu và insert vào Recipe_Ingredients
        IF @IngredientsJson IS NOT NULL AND ISJSON(@IngredientsJson) = 1
        BEGIN
            -- Bảng tạm lưu danh sách nguyên liệu
            DECLARE @IngTemp TABLE (
                ItemName NVARCHAR(150),
                ItemAmount DECIMAL(8,2),
                ItemUnit NVARCHAR(20),
                ItemNotes NVARCHAR(200)
            );

            INSERT INTO @IngTemp (ItemName, ItemAmount, ItemUnit, ItemNotes)
            SELECT 
                ISNULL(JSON_VALUE(value, '$.name'), N'Nguyên liệu'),
                TRY_CAST(ISNULL(JSON_VALUE(value, '$.amount'), '100') AS DECIMAL(8,2)),
                ISNULL(JSON_VALUE(value, '$.unit'), 'g'),
                JSON_VALUE(value, '$.notes')
            FROM OPENJSON(@IngredientsJson);

            -- Duyệt từng nguyên liệu
            DECLARE @CurName NVARCHAR(150), @CurAmount DECIMAL(8,2), @CurUnit NVARCHAR(20), @CurNotes NVARCHAR(200);
            DECLARE @CurIngId INT;

            DECLARE cur CURSOR LOCAL FAST_FORWARD FOR
            SELECT ItemName, ItemAmount, ItemUnit, ItemNotes FROM @IngTemp;

            OPEN cur;
            FETCH NEXT FROM cur INTO @CurName, @CurAmount, @CurUnit, @CurNotes;

            WHILE @@FETCH_STATUS = 0
            BEGIN
                SET @CurIngId = NULL;

                -- Tìm nguyên liệu trong bảng Ingredients theo tên
                SELECT TOP 1 @CurIngId = IngredientId 
                FROM Ingredients 
                WHERE IsDeleted = 0 
                  AND (IngredientName = @CurName OR IngredientName LIKE CONCAT('%', @CurName, '%'));

                -- Nếu chưa có trong bảng Ingredients -> Tự động thêm mới vào catalog
                IF @CurIngId IS NULL
                BEGIN
                    DECLARE @NewIngCode VARCHAR(50) = CONCAT('ING_', RIGHT(CAST(NEWID() AS VARCHAR(36)), 8));
                    INSERT INTO Ingredients (
                        IngredientCode, IngredientName, Category, DefaultUnit,
                        CaloriesPer100g, ProteinPer100g, AveragePriceVND, IsVegetarian, IsDeleted, CreatedAt
                    )
                    VALUES (
                        @NewIngCode, @CurName, N'Gia vị', @CurUnit,
                        50, 2.0, 20000, @IsVegetarian, 0, SYSUTCDATETIME()
                    );
                    SET @CurIngId = SCOPE_IDENTITY();
                END

                -- Insert vào Recipe_Ingredients
                INSERT INTO Recipe_Ingredients (RecipeId, IngredientId, Amount, Unit, Notes)
                VALUES (@NewRecipeId, @CurIngId, ISNULL(@CurAmount, 100), ISNULL(@CurUnit, 'g'), @CurNotes);

                FETCH NEXT FROM cur INTO @CurName, @CurAmount, @CurUnit, @CurNotes;
            END

            CLOSE cur;
            DEALLOCATE cur;
        END

        -- 5. Ghi Audit Log
        INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, NewValues, IpAddress, LoggedAt)
        VALUES (
            @AdminUserId,
            'CREATE_RECIPE',
            'Recipes',
            CAST(@NewRecipeId AS VARCHAR),
            CONCAT(N'Thêm mới món ăn: ', @RecipeName, N' (', @Cuisine, N', ', @MealType, N', ', @TotalCalories, N' kcal)'),
            '127.0.0.1',
            SYSUTCDATETIME()
        );

        COMMIT TRANSACTION;

        SELECT 
            @NewRecipeId AS RecipeId,
            @RecipeCode AS RecipeCode,
            @RecipeName AS RecipeName,
            1 AS Success,
            N'Thêm món ăn mới và công thức thành công!' AS Message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO
