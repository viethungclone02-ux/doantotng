USE SmartMealVN;
GO

-- Xóa thủ tục cũ nếu đã tồn tại để tránh lỗi xung đột
IF OBJECT_ID('sp_Get_Recipes_Paged', 'P') IS NOT NULL
    DROP PROCEDURE sp_Get_Recipes_Paged;
GO

-- Tạo mới hoàn toàn Stored Procedure
CREATE PROCEDURE sp_Get_Recipes_Paged
    @SearchKeyword NVARCHAR(100) = NULL,
    @MealType NVARCHAR(20) = NULL,                -- 'Breakfast', 'Lunch', 'Dinner'
    @IsVegetarian BIT = NULL,                    -- 0: Mặn, 1: Chay
    @MaxCostVND DECIMAL(18,2) = NULL,            -- Giá tối đa
    @ExcludeAllergenUserId INT = NULL,            -- Nếu truyền UserId: Loại bỏ 100% món chứa chất dị ứng của User
    @Cuisine NVARCHAR(50) = NULL,                -- 'Vietnam', 'Japan', 'Korea', 'Mediterranean', 'Western', 'Thai', 'Mexico'
    @SortBy NVARCHAR(30) = 'CreatedAt',          -- 'RecipeName', 'EstimatedCostVND', 'TotalCalories', 'TotalProteinG', 'CreatedAt'
    @SortOrder NVARCHAR(4) = 'DESC',              -- 'ASC' hoặc 'DESC'
    @PageSize NVARCHAR(10) = '20',                -- Bắt buộc đúng 4 tùy chọn: '10', '20', '50', 'All'
    @PageIndex INT = 1,                           -- Trang hiện tại (1-based index)
    @ViewerUserId INT = NULL                      -- Nếu truyền UserId: Hiện thêm các món AI do chính User đó tạo
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        -- 1. Chuẩn hóa chuỗi tìm kiếm tiếng Việt
        SET @SearchKeyword = LTRIM(RTRIM(@SearchKeyword));
        IF @SearchKeyword = N'' SET @SearchKeyword = NULL;

        -- 2. Xử lý logic Phân trang (Hỗ trợ đúng 4 tùy chọn: 10, 20, 50, 'All')
        DECLARE @ActualPageSize INT;
        DECLARE @ActualOffset INT;

        IF LOWER(@PageSize) = 'all'
        BEGIN
            SET @ActualPageSize = 2147483647; -- Lấy tất cả
            SET @ActualOffset = 0;
        END
        ELSE
        BEGIN
            SET @ActualPageSize = CASE 
                WHEN @PageSize IN ('10', '20', '50') THEN CAST(@PageSize AS INT)
                ELSE 20 -- Mặc định là 20 nếu sai quy cách
            END;
            
            IF @PageIndex < 1 SET @PageIndex = 1;
            SET @ActualOffset = (@PageIndex - 1) * @ActualPageSize;
        END;

        -- 3. Tạo bảng tạm chứa danh sách món ăn vi phạm dị ứng của User cần cấm
        DECLARE @ForbiddenRecipes TABLE (RecipeId INT PRIMARY KEY);

        IF @ExcludeAllergenUserId IS NOT NULL
        BEGIN
            INSERT INTO @ForbiddenRecipes (RecipeId)
            SELECT DISTINCT ri.RecipeId
            FROM Recipe_Ingredients ri
            INNER JOIN Ingredients ing ON ri.IngredientId = ing.IngredientId
            INNER JOIN User_Allergies ua ON ing.AllergenId = ua.AllergenId
            WHERE ua.UserId = @ExcludeAllergenUserId;
        END;

        -- 4. Đếm tổng số bản ghi thỏa mãn điều kiện lọc (TotalRows)
        DECLARE @TotalRecords INT;

        SELECT @TotalRecords = COUNT(1)
        FROM Recipes r
        WHERE r.IsDeleted = 0
          AND r.IsActive = 1
          AND (r.CreatedByUserId IS NULL OR (@ViewerUserId IS NOT NULL AND r.CreatedByUserId = @ViewerUserId))
          AND (@MealType IS NULL OR r.MealType = @MealType)
          AND (@IsVegetarian IS NULL OR r.IsVegetarian = @IsVegetarian)
          AND (@MaxCostVND IS NULL OR r.EstimatedCostVND <= @MaxCostVND)
          AND (@Cuisine IS NULL OR r.Cuisine = @Cuisine)
          AND (@SearchKeyword IS NULL OR r.RecipeName LIKE N'%' + @SearchKeyword + N'%' OR r.Description LIKE N'%' + @SearchKeyword + N'%')
          AND NOT EXISTS (SELECT 1 FROM @ForbiddenRecipes f WHERE f.RecipeId = r.RecipeId);

        -- 5. Truy vấn dữ liệu có phân trang và sắp xếp động
        WITH FilteredData AS (
            SELECT 
                r.RecipeId,
                r.RecipeCode,
                r.RecipeName,
                r.Description,
                r.MealType,
                r.Cuisine,
                r.TotalCalories,
                r.TotalProteinG,
                r.TotalCarbsG,
                r.TotalFatG,
                r.EstimatedCostVND,
                r.CookingTimeMinutes,
                r.Difficulty,
                r.IsVegetarian,
                ISNULL(r.IsGymFriendly, 0) AS IsGymFriendly,
                r.CreatedByUserId,
                r.CookingInstructions,
                r.CreatedAt,
                (
                    SELECT 
                        i.IngredientName AS name,
                        ri.Amount AS amount,
                        ri.Unit AS unit,
                        ri.Notes AS notes
                    FROM Recipe_Ingredients ri
                    INNER JOIN Ingredients i ON ri.IngredientId = i.IngredientId
                    WHERE ri.RecipeId = r.RecipeId
                    FOR JSON PATH
                ) AS IngredientsJson,
                (
                    SELECT STRING_AGG(a.AllergenName, N', ')
                    FROM Recipe_Ingredients ri
                    INNER JOIN Ingredients i ON ri.IngredientId = i.IngredientId
                    INNER JOIN Allergens a ON i.AllergenId = a.AllergenId
                    WHERE ri.RecipeId = r.RecipeId
                ) AS AllergenWarning
            FROM Recipes r
            WHERE r.IsDeleted = 0
              AND r.IsActive = 1
              AND (r.CreatedByUserId IS NULL OR (@ViewerUserId IS NOT NULL AND r.CreatedByUserId = @ViewerUserId))
              AND (@MealType IS NULL OR r.MealType = @MealType)
              AND (@IsVegetarian IS NULL OR r.IsVegetarian = @IsVegetarian)
              AND (@MaxCostVND IS NULL OR r.EstimatedCostVND <= @MaxCostVND)
              AND (@Cuisine IS NULL OR r.Cuisine = @Cuisine)
              AND (@SearchKeyword IS NULL OR r.RecipeName LIKE N'%' + @SearchKeyword + N'%' OR r.Description LIKE N'%' + @SearchKeyword + N'%')
              AND NOT EXISTS (SELECT 1 FROM @ForbiddenRecipes f WHERE f.RecipeId = r.RecipeId)
        )
        SELECT 
            *,
            @TotalRecords AS TotalRecords,
            CEILING(CAST(@TotalRecords AS FLOAT) / @ActualPageSize) AS TotalPages,
            @PageIndex AS CurrentPage
        FROM FilteredData
        ORDER BY
            -- Sắp xếp Tăng dần (ASC)
            CASE WHEN @SortOrder = 'ASC' AND @SortBy = 'EstimatedCostVND' THEN EstimatedCostVND END ASC,
            CASE WHEN @SortOrder = 'ASC' AND @SortBy = 'TotalCalories' THEN TotalCalories END ASC,
            CASE WHEN @SortOrder = 'ASC' AND @SortBy = 'TotalProteinG' THEN TotalProteinG END ASC,
            CASE WHEN @SortOrder = 'ASC' AND @SortBy = 'RecipeName' THEN RecipeName END ASC,
            CASE WHEN @SortOrder = 'ASC' AND @SortBy = 'CreatedAt' THEN CreatedAt END ASC,
            -- Sắp xếp Giảm dần (DESC)
            CASE WHEN @SortOrder = 'DESC' AND @SortBy = 'EstimatedCostVND' THEN EstimatedCostVND END DESC,
            CASE WHEN @SortOrder = 'DESC' AND @SortBy = 'TotalCalories' THEN TotalCalories END DESC,
            CASE WHEN @SortOrder = 'DESC' AND @SortBy = 'TotalProteinG' THEN TotalProteinG END DESC,
            CASE WHEN @SortOrder = 'DESC' AND @SortBy = 'RecipeName' THEN RecipeName END DESC,
            CASE WHEN @SortOrder = 'DESC' AND @SortBy = 'CreatedAt' THEN CreatedAt END DESC
        OFFSET @ActualOffset ROWS
        FETCH NEXT @ActualPageSize ROWS ONLY;

    END TRY
    BEGIN CATCH
        DECLARE @ErrorMessage NVARCHAR(4000) = ERROR_MESSAGE();
        DECLARE @ErrorSeverity INT = ERROR_SEVERITY();
        DECLARE @ErrorState INT = ERROR_STATE();

        RAISERROR(@ErrorMessage, @ErrorSeverity, @ErrorState);
    END CATCH
END;
GO