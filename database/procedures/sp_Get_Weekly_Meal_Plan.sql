USE SmartMealVN;
GO

-- =========================================================================================
-- STORED PROCEDURE: sp_Get_Weekly_Meal_Plan
-- MÔ TẢ: Lấy danh sách thực đơn 7 ngày của người dùng kèm thông tin dinh dưỡng, chi phí,
--        nhãn ăn chay ngày rằm/mùng 1 Âm lịch và trạng thái đã nấu (IsCookedAndEaten).
-- TUÂN THỦ: 100% Parameterized Query, TRY...CATCH & SET NOCOUNT ON
-- =========================================================================================

IF OBJECT_ID('sp_Get_Weekly_Meal_Plan', 'P') IS NOT NULL
    DROP PROCEDURE sp_Get_Weekly_Meal_Plan;
GO

CREATE PROCEDURE sp_Get_Weekly_Meal_Plan
    @UserId INT,
    @WeekStartDate DATE = NULL -- Nếu NULL, lấy kế hoạch tuần hiện tại hoặc mới nhất
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        DECLARE @TargetPlanId INT = NULL;

        IF @WeekStartDate IS NOT NULL
        BEGIN
            SELECT @TargetPlanId = PlanId
            FROM Weekly_Meal_Plans
            WHERE UserId = @UserId AND WeekStartDate = @WeekStartDate;
        END
        ELSE
        BEGIN
            -- Lấy kế hoạch gần nhất
            SELECT TOP 1 @TargetPlanId = PlanId
            FROM Weekly_Meal_Plans
            WHERE UserId = @UserId
            ORDER BY WeekStartDate DESC;
        END

        IF @TargetPlanId IS NULL
        BEGIN
            -- Trả về tập kết quả rỗng nếu chưa có kế hoạch
            SELECT 
                CAST(NULL AS INT) AS PlanId,
                CAST(NULL AS INT) AS PlanItemId,
                CAST(NULL AS DATE) AS MealDate,
                CAST(NULL AS INT) AS DayOfWeek,
                CAST(NULL AS NVARCHAR(50)) AS LunarDateStr,
                CAST(NULL AS NVARCHAR(20)) AS MealSession,
                CAST(NULL AS INT) AS RecipeId,
                CAST(NULL AS NVARCHAR(200)) AS RecipeName,
                CAST(NULL AS INT) AS TotalCalories,
                CAST(NULL AS DECIMAL(5,2)) AS TotalProteinG,
                CAST(NULL AS DECIMAL(18,2)) AS EstimatedCostVND,
                CAST(NULL AS BIT) AS IsVegetarian,
                CAST(NULL AS BIT) AS IsCookedAndEaten,
                CAST(NULL AS DATETIME2) AS CookedAt
            WHERE 1 = 0;
            RETURN;
        END

        -- Truy vấn chi tiết các bữa ăn trong tuần
        SELECT 
            p.PlanId,
            pi.PlanItemId,
            pi.MealDate,
            pi.DayOfWeek,
            pi.LunarDateStr,
            pi.MealSession,
            r.RecipeId,
            r.RecipeCode,
            r.RecipeName,
            r.TotalCalories,
            r.TotalProteinG,
            r.TotalCarbsG,
            r.TotalFatG,
            r.EstimatedCostVND,
            r.CookingTimeMinutes,
            r.Difficulty,
            pi.IsVegetarian,
            pi.IsCookedAndEaten,
            pi.CookedAt,
            pi.IsMealPrepCombined
        FROM Weekly_Meal_Plans p
        INNER JOIN Meal_Plan_Items pi ON p.PlanId = pi.PlanId
        INNER JOIN Recipes r ON pi.RecipeId = r.RecipeId
        WHERE p.PlanId = @TargetPlanId
        ORDER BY pi.MealDate ASC, 
            CASE pi.MealSession 
                WHEN 'Breakfast' THEN 1 
                WHEN 'Lunch' THEN 2 
                WHEN 'Dinner' THEN 3 
                ELSE 4 
            END;

    END TRY
    BEGIN CATCH
        DECLARE @ErrorMessage NVARCHAR(4000) = ERROR_MESSAGE();
        DECLARE @ErrorSeverity INT = ERROR_SEVERITY();
        DECLARE @ErrorState INT = ERROR_STATE();

        RAISERROR(@ErrorMessage, @ErrorSeverity, @ErrorState);
    END CATCH
END;
GO
