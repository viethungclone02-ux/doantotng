USE SmartMealVN;
GO

-- =========================================================================================
-- STORED PROCEDURE: sp_Upsert_Pantry_Item
-- MÔ TẢ: Thêm mới hoặc cập nhật khối lượng thực phẩm vào Tủ Lạnh Ảo
-- TUÂN THỦ: 100% TRY...CATCH, SET NOCOUNT ON & Transaction
-- =========================================================================================

IF OBJECT_ID('sp_Upsert_Pantry_Item', 'P') IS NOT NULL
    DROP PROCEDURE sp_Upsert_Pantry_Item;
GO

CREATE PROCEDURE sp_Upsert_Pantry_Item
    @UserId INT,
    @IngredientId INT,
    @Compartment NVARCHAR(20),       -- 'CoolChiller', 'Freezer', 'DryPantry'
    @Quantity DECIMAL(8,2),          -- Số lượng thêm vào
    @Unit NVARCHAR(20),              -- 'g', 'kg', 'quả', 'bìa'
    @ExpiryDays INT = 3              -- Số ngày hạn sử dụng kể từ hôm nay
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        -- Validate dữ liệu đầu vào
        IF @Quantity <= 0
        BEGIN
            RAISERROR(N'Số lượng thực phẩm phải lớn hơn 0!', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        IF @Compartment NOT IN ('CoolChiller', 'Freezer', 'DryPantry')
        BEGIN
            RAISERROR(N'Ngăn tủ không hợp lệ! Chỉ chấp nhận: CoolChiller, Freezer, DryPantry', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        DECLARE @CalculatedExpiryDate DATE = DATEADD(DAY, @ExpiryDays, CAST(SYSUTCDATETIME() AS DATE));

        -- Kiểm tra xem đã có nguyên liệu này trong cùng ngăn và còn hạn không
        DECLARE @ExistingPantryItemId INT = NULL;

        SELECT TOP 1 @ExistingPantryItemId = PantryItemId
        FROM Virtual_Pantry_Items
        WHERE UserId = @UserId
          AND IngredientId = @IngredientId
          AND Compartment = @Compartment
          AND IsFinished = 0
          AND ExpiryDate >= CAST(SYSUTCDATETIME() AS DATE)
        ORDER BY ExpiryDate ASC;

        IF @ExistingPantryItemId IS NOT NULL
        BEGIN
            -- Cộng dồn số lượng
            UPDATE Virtual_Pantry_Items
            SET CurrentQuantity = CurrentQuantity + @Quantity,
                InitialQuantity = InitialQuantity + @Quantity,
                ExpiryDate = @CalculatedExpiryDate
            WHERE PantryItemId = @ExistingPantryItemId;

            SELECT @ExistingPantryItemId AS PantryItemId, N'Đã cập nhật thêm số lượng vào nguyên liệu có sẵn' AS Message;
        END
        ELSE
        BEGIN
            -- Thêm mới dòng thực phẩm
            INSERT INTO Virtual_Pantry_Items (
                UserId,
                IngredientId,
                Compartment,
                CurrentQuantity,
                InitialQuantity,
                Unit,
                PurchaseDate,
                ExpiryDate,
                IsFinished
            )
            VALUES (
                @UserId,
                @IngredientId,
                @Compartment,
                @Quantity,
                @Quantity,
                @Unit,
                CAST(SYSUTCDATETIME() AS DATE),
                @CalculatedExpiryDate,
                0
            );

            SELECT SCOPE_IDENTITY() AS PantryItemId, N'Đã thêm nguyên liệu mới vào tủ lạnh' AS Message;
        END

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
