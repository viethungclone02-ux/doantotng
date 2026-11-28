USE SmartMealVN;
GO

-- =========================================================================================
-- STORED PROCEDURE: sp_Transfer_Pantry_Compartment
-- MÔ TẢ: Chuyển ngăn lưu trữ thực phẩm (VD: từ Ngăn Mát lên Ngăn Đông Đá)
-- TÁC VỤ: Cập nhật Compartment và gia hạn thêm số ngày bảo quản (mặc định +14 ngày khi cấp đông)
-- TUÂN THỦ: TRY...CATCH, SET NOCOUNT ON & TRANSACTION
-- =========================================================================================

IF OBJECT_ID('sp_Transfer_Pantry_Compartment', 'P') IS NOT NULL
    DROP PROCEDURE sp_Transfer_Pantry_Compartment;
GO

CREATE PROCEDURE sp_Transfer_Pantry_Compartment
    @UserId INT,
    @PantryItemId INT,
    @TargetCompartment NVARCHAR(20) = 'Freezer', -- 'Freezer', 'CoolChiller', 'DryPantry'
    @ExtendDays INT = 14                        -- Mặc định gia hạn thêm 14 ngày khi cấp đông
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. Kiểm tra nguyên liệu có thuộc đúng UserId và chưa bị dùng hết
        IF NOT EXISTS (
            SELECT 1 
            FROM Virtual_Pantry_Items 
            WHERE PantryItemId = @PantryItemId 
              AND UserId = @UserId 
              AND IsFinished = 0
        )
        BEGIN
            RAISERROR(N'Không tìm thấy nguyên liệu hợp lệ trong tủ lạnh của người dùng!', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        -- 2. Kiểm tra ngăn đích hợp lệ
        IF @TargetCompartment NOT IN ('CoolChiller', 'Freezer', 'DryPantry')
        BEGIN
            RAISERROR(N'Ngăn tủ không hợp lệ! Chỉ chấp nhận: CoolChiller, Freezer, DryPantry', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        -- 3. Cập nhật ngăn và gia hạn ngày hết hạn
        UPDATE Virtual_Pantry_Items
        SET 
            Compartment = @TargetCompartment,
            ExpiryDate = DATEADD(DAY, @ExtendDays, CASE 
                WHEN ExpiryDate < CAST(SYSUTCDATETIME() AS DATE) THEN CAST(SYSUTCDATETIME() AS DATE)
                ELSE ExpiryDate 
            END)
        WHERE PantryItemId = @PantryItemId 
          AND UserId = @UserId;

        -- 4. Trả về thông tin bản ghi sau khi chuyển ngăn
        SELECT 
            p.PantryItemId,
            p.UserId,
            p.IngredientId,
            i.IngredientName,
            p.Compartment,
            p.CurrentQuantity,
            p.Unit,
            p.PurchaseDate,
            p.ExpiryDate,
            DATEDIFF(DAY, CAST(SYSUTCDATETIME() AS DATE), p.ExpiryDate) AS DaysRemaining,
            CASE 
                WHEN DATEDIFF(DAY, CAST(SYSUTCDATETIME() AS DATE), p.ExpiryDate) <= 1 THEN 'Urgent'
                WHEN DATEDIFF(DAY, CAST(SYSUTCDATETIME() AS DATE), p.ExpiryDate) <= 3 THEN 'Warning'
                ELSE 'Safe'
            END AS ExpiryStatus,
            N'Đã chuyển nguyên liệu lên Ngăn Đông Đá và gia hạn thêm ngày bảo quản thành công!' AS Message
        FROM Virtual_Pantry_Items p
        INNER JOIN Ingredients i ON p.IngredientId = i.IngredientId
        WHERE p.PantryItemId = @PantryItemId;

        COMMIT TRANSACTION;

    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 
            ROLLBACK TRANSACTION;

        DECLARE @ErrorMessage NVARCHAR(4000) = ERROR_MESSAGE();
        DECLARE @ErrorSeverity INT = ERROR_SEVERITY();
        DECLARE @ErrorState INT = ERROR_STATE();

        RAISERROR(@ErrorMessage, @ErrorSeverity, @ErrorState);
    END CATCH
END;
GO
