USE SmartMealVN;
GO

-- =========================================================================================
-- STORED PROCEDURE: sp_Get_Grocery_Comparison
-- MÔ TẢ: Gom tổng khối lượng nguyên liệu thực đơn tuần cần, tự động khấu trừ thực phẩm
--        hiện có trong Tủ Lạnh Ảo, và so sánh giá giữa 3 nơi: Bách Hóa Xanh, Chợ Dân Sinh, WinMart.
-- TUÂN THỦ: 100% Parameterized Query, TRY...CATCH & SET NOCOUNT ON
-- =========================================================================================

IF OBJECT_ID('sp_Get_Grocery_Comparison', 'P') IS NOT NULL
    DROP PROCEDURE sp_Get_Grocery_Comparison;
GO

CREATE PROCEDURE sp_Get_Grocery_Comparison
    @UserId INT,
    @DaysAhead INT = 3 -- Gom cho 3 ngày hoặc 7 ngày
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        DECLARE @Today DATE = CAST(SYSUTCDATETIME() AS DATE);
        DECLARE @EndDate DATE = DATEADD(DAY, @DaysAhead - 1, @Today);

        -- Bảng tạm gom nguyên liệu cần dùng từ thực đơn chưa nấu
        ;WITH NeededIngredients AS (
            SELECT 
                ri.IngredientId,
                SUM(ri.Amount) AS TotalNeededAmount,
                ri.Unit
            FROM Meal_Plan_Items pi
            INNER JOIN Weekly_Meal_Plans p ON pi.PlanId = p.PlanId
            INNER JOIN Recipe_Ingredients ri ON pi.RecipeId = ri.RecipeId
            WHERE p.UserId = @UserId
              AND pi.MealDate BETWEEN @Today AND @EndDate
              AND pi.IsCookedAndEaten = 0
            GROUP BY ri.IngredientId, ri.Unit
        ),
        -- Bảng tạm thực phẩm hiện có trong tủ lạnh còn hạn
        PantryAvailable AS (
            SELECT 
                v.IngredientId,
                SUM(v.CurrentQuantity) AS TotalInPantry
            FROM Virtual_Pantry_Items v
            WHERE v.UserId = @UserId
              AND v.IsFinished = 0
              AND v.CurrentQuantity > 0
              AND v.ExpiryDate >= @Today
            GROUP BY v.IngredientId
        )
        -- Ghép bảng và tính toán khấu trừ + so sánh giá
        SELECT 
            i.IngredientId,
            i.IngredientCode,
            i.IngredientName,
            i.Category,
            i.DefaultUnit,
            ISNULL(n.TotalNeededAmount, 0) AS TotalNeeded,
            ISNULL(p.TotalInPantry, 0) AS InPantry,
            CASE 
                WHEN ISNULL(n.TotalNeededAmount, 0) - ISNULL(p.TotalInPantry, 0) > 0 
                THEN ISNULL(n.TotalNeededAmount, 0) - ISNULL(p.TotalInPantry, 0)
                ELSE 0 
            END AS ToBuyAmount,
            -- Giá tham khảo từng nơi (nếu có trong bảng Store_Prices)
            MAX(CASE WHEN s.StoreCode = 'BHX' THEN sp.PriceVND ELSE NULL END) AS PriceBHX,
            MAX(CASE WHEN s.StoreCode = 'CHO' THEN sp.PriceVND ELSE NULL END) AS PriceCho,
            MAX(CASE WHEN s.StoreCode = 'WIN' THEN sp.PriceVND ELSE NULL END) AS PriceWinMart,
            i.AveragePriceVND AS PriceAverage
        FROM NeededIngredients n
        INNER JOIN Ingredients i ON n.IngredientId = i.IngredientId
        LEFT JOIN PantryAvailable p ON n.IngredientId = p.IngredientId
        LEFT JOIN Store_Prices sp ON i.IngredientId = sp.IngredientId
        LEFT JOIN Store_Locations s ON sp.StoreId = s.StoreId
        GROUP BY 
            i.IngredientId,
            i.IngredientCode,
            i.IngredientName,
            i.Category,
            i.DefaultUnit,
            n.TotalNeededAmount,
            p.TotalInPantry,
            i.AveragePriceVND
        ORDER BY i.Category ASC, i.IngredientName ASC;

    END TRY
    BEGIN CATCH
        DECLARE @ErrorMessage NVARCHAR(4000) = ERROR_MESSAGE();
        DECLARE @ErrorSeverity INT = ERROR_SEVERITY();
        DECLARE @ErrorState INT = ERROR_STATE();

        RAISERROR(@ErrorMessage, @ErrorSeverity, @ErrorState);
    END CATCH
END;
GO
