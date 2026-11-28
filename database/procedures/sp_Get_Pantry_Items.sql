USE SmartMealVN;
GO

-- =========================================================================================
-- STORED PROCEDURE: sp_Get_Pantry_Items
-- MÔ TẢ: Lấy danh sách nguyên liệu trong Tủ Lạnh Ảo theo từng ngăn hoặc toàn bộ
-- TÍNH TOÁN: Số ngày còn lại trước khi hết hạn (DaysRemaining), Nhãn trạng thái (Urgent, Warning, Safe)
-- TUÂN THỦ: 100% TRY...CATCH & SET NOCOUNT ON
-- =========================================================================================

IF OBJECT_ID('sp_Get_Pantry_Items', 'P') IS NOT NULL
    DROP PROCEDURE sp_Get_Pantry_Items;
GO

CREATE PROCEDURE sp_Get_Pantry_Items
    @UserId INT,
    @Compartment NVARCHAR(20) = NULL -- 'CoolChiller', 'Freezer', 'DryPantry' hoặc NULL (Tất cả)
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        SELECT 
            p.PantryItemId,
            p.UserId,
            p.IngredientId,
            i.IngredientCode,
            i.IngredientName,
            i.Category,
            i.IsVegetarian,
            p.Compartment,
            p.CurrentQuantity,
            p.InitialQuantity,
            p.Unit,
            p.PurchaseDate,
            p.ExpiryDate,
            DATEDIFF(DAY, CAST(SYSUTCDATETIME() AS DATE), p.ExpiryDate) AS DaysRemaining,
            CASE 
                WHEN DATEDIFF(DAY, CAST(SYSUTCDATETIME() AS DATE), p.ExpiryDate) <= 1 THEN 'Urgent'   -- Đỏ: Còn <= 1 ngày
                WHEN DATEDIFF(DAY, CAST(SYSUTCDATETIME() AS DATE), p.ExpiryDate) <= 3 THEN 'Warning'  -- Vàng: Còn 2-3 ngày
                ELSE 'Safe'                                                                            -- Xanh: Còn > 3 ngày
            END AS ExpiryStatus,
            ROUND(p.CurrentQuantity * (i.AveragePriceVND / 1000.0), 0) AS EstimatedValueVND
        FROM Virtual_Pantry_Items p
        INNER JOIN Ingredients i ON p.IngredientId = i.IngredientId
        WHERE p.UserId = @UserId
          AND p.IsFinished = 0
          AND p.CurrentQuantity > 0
          AND (@Compartment IS NULL OR p.Compartment = @Compartment)
        ORDER BY 
            p.ExpiryDate ASC, -- Ưu tiên thực phẩm sắp hết hạn lên đầu
            p.Compartment ASC,
            i.IngredientName ASC;

    END TRY
    BEGIN CATCH
        DECLARE @ErrorMessage NVARCHAR(4000) = ERROR_MESSAGE();
        DECLARE @ErrorSeverity INT = ERROR_SEVERITY();
        DECLARE @ErrorState INT = ERROR_STATE();

        RAISERROR(@ErrorMessage, @ErrorSeverity, @ErrorState);
    END CATCH
END;
GO
