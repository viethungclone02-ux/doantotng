USE SmartMealVN;
GO

-- =========================================================================================
-- STORED PROCEDURE: sp_Get_Smart_Grocery_List
-- MÔ TẢ: Gom toàn bộ nguyên liệu từ lịch thực đơn của @UserId trong 3 ngày hoặc 7 ngày tới,
--        tự động khấu trừ khối lượng đang có sẵn trong Tủ Lạnh Ảo (Virtual_Pantry_Items),
--        và so sánh đơn giá tại 3 nơi: Bách Hóa Xanh (BHX), Chợ Dân Sinh (CHO), WinMart+ (WIN).
-- TUÂN THỦ: 100% TRY...CATCH, SET NOCOUNT ON & Parameterized Query
-- =========================================================================================

IF OBJECT_ID('sp_Get_Smart_Grocery_List', 'P') IS NOT NULL
    DROP PROCEDURE sp_Get_Smart_Grocery_List;
GO

CREATE PROCEDURE sp_Get_Smart_Grocery_List
    @UserId INT,
    @DaysRange INT = 3 -- 3 ngày hoặc 7 ngày tới
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        DECLARE @Today DATE = CAST(SYSUTCDATETIME() AS DATE);
        DECLARE @EndDate DATE = DATEADD(DAY, @DaysRange - 1, @Today);

        -- Kiểm tra xem có thực đơn chưa nấu trong khoảng ngày hiện tại không
        -- Nếu không có (ví dụ dữ liệu mẫu được gán vào tuần khác), lấy từ ngày có thực đơn chưa nấu sớm nhất của User
        IF NOT EXISTS (
            SELECT 1 
            FROM Meal_Plan_Items pi
            INNER JOIN Weekly_Meal_Plans p ON pi.PlanId = p.PlanId
            WHERE p.UserId = @UserId
              AND pi.IsCookedAndEaten = 0
              AND pi.MealDate >= @Today
        )
        BEGIN
            DECLARE @EarliestMealDate DATE = NULL;
            SELECT TOP 1 @EarliestMealDate = pi.MealDate
            FROM Meal_Plan_Items pi
            INNER JOIN Weekly_Meal_Plans p ON pi.PlanId = p.PlanId
            WHERE p.UserId = @UserId
              AND pi.IsCookedAndEaten = 0
            ORDER BY pi.MealDate ASC;

            IF @EarliestMealDate IS NOT NULL
            BEGIN
                SET @Today = @EarliestMealDate;
                SET @EndDate = DATEADD(DAY, @DaysRange - 1, @Today);
            END
        END

        -- 1. Bảng gom nguyên liệu cần dùng từ các bữa ăn chưa nấu (Group by duy nhất theo IngredientId)
        ;WITH NeededIngredients AS (
            SELECT 
                ri.IngredientId,
                SUM(
                    CASE 
                        WHEN ri.Unit = 'kg' AND i.DefaultUnit = 'g' THEN ri.Amount * 1000.0
                        WHEN ri.Unit = 'g' AND i.DefaultUnit = 'kg' THEN ri.Amount / 1000.0
                        ELSE ri.Amount 
                    END
                ) AS TotalNeededAmount
            FROM Meal_Plan_Items pi
            INNER JOIN Weekly_Meal_Plans p ON pi.PlanId = p.PlanId
            INNER JOIN Recipe_Ingredients ri ON pi.RecipeId = ri.RecipeId
            INNER JOIN Ingredients i ON ri.IngredientId = i.IngredientId
            WHERE p.UserId = @UserId
              AND pi.MealDate BETWEEN @Today AND @EndDate
              AND pi.IsCookedAndEaten = 0
            GROUP BY ri.IngredientId
        ),
        -- 2. Bảng thực phẩm hiện có trong tủ lạnh còn hạn sử dụng
        PantryAvailable AS (
            SELECT 
                v.IngredientId,
                SUM(v.CurrentQuantity) AS TotalInPantry
            FROM Virtual_Pantry_Items v
            WHERE v.UserId = @UserId
              AND v.IsFinished = 0
              AND v.CurrentQuantity > 0
              AND v.ExpiryDate >= CAST(SYSUTCDATETIME() AS DATE)
            GROUP BY v.IngredientId
        ),
        -- 3. Bảng giá tham khảo từng cửa hàng
        StorePricePivot AS (
            SELECT 
                sp.IngredientId,
                MAX(CASE WHEN s.StoreCode = 'BHX' THEN sp.PriceVND ELSE NULL END) AS PriceBHX,
                MAX(CASE WHEN s.StoreCode = 'CHO' THEN sp.PriceVND ELSE NULL END) AS PriceCho,
                MAX(CASE WHEN s.StoreCode = 'WIN' THEN sp.PriceVND ELSE NULL END) AS PriceWinMart,
                MAX(sp.LastUpdated) AS LastUpdated
            FROM Store_Prices sp
            INNER JOIN Store_Locations s ON sp.StoreId = s.StoreId
            GROUP BY sp.IngredientId
        ),
        -- 4. Bảng tính toán tổng hợp
        RawList AS (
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
                ISNULL(sp.PriceBHX, i.AveragePriceVND) AS PriceBHX,
                ISNULL(sp.PriceCho, ROUND(i.AveragePriceVND * 0.85, 0)) AS PriceCho,
                ISNULL(sp.PriceWinMart, ROUND(i.AveragePriceVND * 1.08, 0)) AS PriceWinMart,
                i.AveragePriceVND AS PriceAverage,
                ISNULL(sp.LastUpdated, SYSUTCDATETIME()) AS LastUpdated
            FROM NeededIngredients n
            INNER JOIN Ingredients i ON n.IngredientId = i.IngredientId
            LEFT JOIN PantryAvailable p ON n.IngredientId = p.IngredientId
            LEFT JOIN StorePricePivot sp ON n.IngredientId = sp.IngredientId
        )
        SELECT 
            r.IngredientId,
            r.IngredientCode,
            r.IngredientName,
            r.Category,
            r.DefaultUnit,
            r.TotalNeeded,
            r.InPantry,
            r.ToBuyAmount,
            r.PriceBHX,
            r.PriceCho,
            r.PriceWinMart,
            r.PriceAverage,
            -- Tính thành tiền dự kiến theo đơn vị (gam/ml chia 1000, quả/bìa/cái nhân trực tiếp)
            ROUND(CASE 
                WHEN r.DefaultUnit IN ('g', 'ml') THEN (r.ToBuyAmount / 1000.0) * r.PriceBHX
                ELSE r.ToBuyAmount * r.PriceBHX
            END, 0) AS CostBHX,
            ROUND(CASE 
                WHEN r.DefaultUnit IN ('g', 'ml') THEN (r.ToBuyAmount / 1000.0) * r.PriceCho
                ELSE r.ToBuyAmount * r.PriceCho
            END, 0) AS CostCho,
            ROUND(CASE 
                WHEN r.DefaultUnit IN ('g', 'ml') THEN (r.ToBuyAmount / 1000.0) * r.PriceWinMart
                ELSE r.ToBuyAmount * r.PriceWinMart
            END, 0) AS CostWinMart,
            -- Xác định nơi bán rẻ nhất cho nguyên liệu này
            CASE 
                WHEN r.PriceCho <= r.PriceBHX AND r.PriceCho <= r.PriceWinMart THEN 'CHO'
                WHEN r.PriceBHX <= r.PriceWinMart THEN 'BHX'
                ELSE 'WIN'
            END AS CheapestStoreCode,
            -- Giá rẻ nhất trong 3 nơi
            ROUND(CASE 
                WHEN r.PriceCho <= r.PriceBHX AND r.PriceCho <= r.PriceWinMart THEN 
                    CASE WHEN r.DefaultUnit IN ('g', 'ml') THEN (r.ToBuyAmount / 1000.0) * r.PriceCho ELSE r.ToBuyAmount * r.PriceCho END
                WHEN r.PriceBHX <= r.PriceWinMart THEN 
                    CASE WHEN r.DefaultUnit IN ('g', 'ml') THEN (r.ToBuyAmount / 1000.0) * r.PriceBHX ELSE r.ToBuyAmount * r.PriceBHX END
                ELSE 
                    CASE WHEN r.DefaultUnit IN ('g', 'ml') THEN (r.ToBuyAmount / 1000.0) * r.PriceWinMart ELSE r.ToBuyAmount * r.PriceWinMart END
            END, 0) AS CheapestCost,
            r.LastUpdated
        FROM RawList r
        ORDER BY 
            CASE WHEN r.ToBuyAmount > 0 THEN 0 ELSE 1 END ASC,
            r.Category ASC, 
            r.IngredientName ASC;

    END TRY
    BEGIN CATCH
        DECLARE @ErrorMessage NVARCHAR(4000) = ERROR_MESSAGE();
        DECLARE @ErrorSeverity INT = ERROR_SEVERITY();
        DECLARE @ErrorState INT = ERROR_STATE();

        RAISERROR(@ErrorMessage, @ErrorSeverity, @ErrorState);
    END CATCH
END;
GO
