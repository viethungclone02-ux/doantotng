USE SmartMealVN;
GO

-- =========================================================================================
-- STORED PROCEDURE: sp_Checkout_Grocery_List
-- MÔ TẢ: Chốt đơn đi chợ 1-Click:
--        1) Tạo giao dịch chi tiêu mới trong Budget_Transactions (trừ vào Ví ngân sách tuần).
--        2) Cộng toàn bộ khối lượng các món vừa mua vào bảng Virtual_Pantry_Items (Tủ lạnh ảo).
--        3) Nếu có giá mua thực tế, tự động cập nhật lại đơn giá mới nhất vào Store_Prices.
-- TUÂN THỦ: 100% TRY...CATCH, SET NOCOUNT ON & TRANSACTION đồng bộ 3 tầng
-- =========================================================================================

IF OBJECT_ID('sp_Checkout_Grocery_List', 'P') IS NOT NULL
    DROP PROCEDURE sp_Checkout_Grocery_List;
GO

CREATE PROCEDURE sp_Checkout_Grocery_List
    @UserId INT,
    @TotalAmount DECIMAL(18,2),
    @StoreCode VARCHAR(50) = NULL,                -- 'BHX', 'CHO', 'WIN' hoặc NULL nếu mua kết hợp
    @Notes NVARCHAR(255) = N'Chốt giỏ hàng đi chợ thông minh SmartMeal',
    @PurchasedItemsJson NVARCHAR(MAX)             -- JSON array các món đã mua
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. Validate người dùng
        IF NOT EXISTS (SELECT 1 FROM Users WHERE UserId = @UserId)
        BEGIN
            RAISERROR(N'Người dùng không tồn tại!', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        IF @TotalAmount < 0
        BEGIN
            RAISERROR(N'Tổng tiền thanh toán không được âm!', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        -- 2. Tìm StoreId nếu có
        DECLARE @StoreId INT = NULL;
        IF @StoreCode IS NOT NULL
        BEGIN
            SELECT TOP 1 @StoreId = StoreId 
            FROM Store_Locations 
            WHERE StoreCode = @StoreCode;
        END

        -- 3. Ghi nhận giao dịch chi tiêu vào Budget_Transactions
        INSERT INTO Budget_Transactions (
            UserId,
            TransactionDate,
            AmountVND,
            Category,
            StoreId,
            Notes,
            IsDeleted
        )
        VALUES (
            @UserId,
            SYSUTCDATETIME(),
            @TotalAmount,
            N'Đi chợ',
            @StoreId,
            @Notes,
            0
        );

        DECLARE @NewTransactionId INT = SCOPE_IDENTITY();

        -- 4. Bảng tạm đọc danh sách món từ JSON
        DECLARE @ItemsTable TABLE (
            IngredientId INT,
            IngredientName NVARCHAR(150),
            Quantity DECIMAL(8,2),
            Unit NVARCHAR(20),
            ActualPrice DECIMAL(18,2),
            StoreCode VARCHAR(50),
            Compartment NVARCHAR(20),
            ExpiryDays INT
        );

        INSERT INTO @ItemsTable (
            IngredientId,
            IngredientName,
            Quantity,
            Unit,
            ActualPrice,
            StoreCode,
            Compartment,
            ExpiryDays
        )
        SELECT 
            j.IngredientId,
            j.IngredientName,
            ISNULL(j.Quantity, 1),
            ISNULL(j.Unit, 'g'),
            j.ActualPrice,
            j.StoreCode,
            j.Compartment,
            ISNULL(j.ExpiryDays, 5)
        FROM OPENJSON(@PurchasedItemsJson)
        WITH (
            IngredientId INT '$.ingredientId',
            IngredientName NVARCHAR(150) '$.ingredientName',
            Quantity DECIMAL(8,2) '$.quantity',
            Unit NVARCHAR(20) '$.unit',
            ActualPrice DECIMAL(18,2) '$.actualPrice',
            StoreCode VARCHAR(50) '$.storeCode',
            Compartment NVARCHAR(20) '$.compartment',
            ExpiryDays INT '$.expiryDays'
        ) j;

        DECLARE @ItemsCount INT = (SELECT COUNT(*) FROM @ItemsTable);
        DECLARE @PantryItemsAdded INT = 0;
        DECLARE @StorePricesUpdated INT = 0;

        -- 5. Lặp qua từng món để cập nhật Tủ Lạnh Ảo và Bảng Giá
        DECLARE @CurIngId INT;
        DECLARE @CurQty DECIMAL(8,2);
        DECLARE @CurUnit NVARCHAR(20);
        DECLARE @CurPrice DECIMAL(18,2);
        DECLARE @CurStoreCode VARCHAR(50);
        DECLARE @CurCompartment NVARCHAR(20);
        DECLARE @CurExpiryDays INT;
        DECLARE @CurCategory NVARCHAR(50);

        DECLARE item_cursor CURSOR LOCAL FAST_FORWARD FOR
        SELECT 
            t.IngredientId, 
            t.Quantity, 
            t.Unit, 
            t.ActualPrice, 
            t.StoreCode, 
            t.Compartment, 
            t.ExpiryDays,
            i.Category
        FROM @ItemsTable t
        LEFT JOIN Ingredients i ON t.IngredientId = i.IngredientId;

        OPEN item_cursor;
        FETCH NEXT FROM item_cursor INTO 
            @CurIngId, @CurQty, @CurUnit, @CurPrice, @CurStoreCode, @CurCompartment, @CurExpiryDays, @CurCategory;

        WHILE @@FETCH_STATUS = 0
        BEGIN
            -- Xác định ngăn tủ và hạn sử dụng nếu chưa có
            IF @CurCompartment IS NULL OR @CurCompartment NOT IN ('CoolChiller', 'Freezer', 'DryPantry')
            BEGIN
                IF @CurCategory = N'Thịt cá'
                BEGIN
                    SET @CurCompartment = 'Freezer';
                    SET @CurExpiryDays = 14;
                END
                ELSE IF @CurCategory IN (N'Đồ khô & Tinh bột', N'Gia vị')
                BEGIN
                    SET @CurCompartment = 'DryPantry';
                    SET @CurExpiryDays = 60;
                END
                ELSE
                BEGIN
                    SET @CurCompartment = 'CoolChiller';
                    SET @CurExpiryDays = 5;
                END
            END

            DECLARE @ExpiryDate DATE = DATEADD(DAY, @CurExpiryDays, CAST(SYSUTCDATETIME() AS DATE));

            -- Kiểm tra xem đã có dòng cùng ngăn trong Tủ Lạnh Ảo còn hạn không
            DECLARE @ExistingPantryId INT = NULL;

            SELECT TOP 1 @ExistingPantryId = PantryItemId
            FROM Virtual_Pantry_Items
            WHERE UserId = @UserId
              AND IngredientId = @CurIngId
              AND Compartment = @CurCompartment
              AND IsFinished = 0
              AND ExpiryDate >= CAST(SYSUTCDATETIME() AS DATE);

            IF @ExistingPantryId IS NOT NULL
            BEGIN
                -- Cộng dồn số lượng vào nguyên liệu có sẵn
                UPDATE Virtual_Pantry_Items
                SET CurrentQuantity = CurrentQuantity + @CurQty,
                    InitialQuantity = InitialQuantity + @CurQty,
                    ExpiryDate = CASE WHEN @ExpiryDate > ExpiryDate THEN @ExpiryDate ELSE ExpiryDate END
                WHERE PantryItemId = @ExistingPantryId;
            END
            ELSE
            BEGIN
                -- Thêm mới dòng thực phẩm vào Tủ Lạnh Ảo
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
                    @CurIngId,
                    @CurCompartment,
                    @CurQty,
                    @CurQty,
                    @CurUnit,
                    CAST(SYSUTCDATETIME() AS DATE),
                    @ExpiryDate,
                    0
                );
            END

            SET @PantryItemsAdded = @PantryItemsAdded + 1;

            -- Cập nhật giá thực tế vào Store_Prices nếu có
            IF @CurPrice IS NOT NULL AND @CurPrice > 0
            BEGIN
                DECLARE @ItemStoreId INT = NULL;
                IF @CurStoreCode IS NOT NULL
                BEGIN
                    SELECT TOP 1 @ItemStoreId = StoreId FROM Store_Locations WHERE StoreCode = @CurStoreCode;
                END
                IF @ItemStoreId IS NULL
                BEGIN
                    SET @ItemStoreId = ISNULL(@StoreId, 1); -- Mặc định Bách Hóa Xanh nếu không rõ
                END

                IF EXISTS (SELECT 1 FROM Store_Prices WHERE StoreId = @ItemStoreId AND IngredientId = @CurIngId)
                BEGIN
                    UPDATE Store_Prices
                    SET PriceVND = @CurPrice,
                        LastUpdated = SYSUTCDATETIME()
                    WHERE StoreId = @ItemStoreId AND IngredientId = @CurIngId;
                    SET @StorePricesUpdated = @StorePricesUpdated + 1;
                END
                ELSE
                BEGIN
                    INSERT INTO Store_Prices (StoreId, IngredientId, PriceVND, Unit, LastUpdated)
                    VALUES (@ItemStoreId, @CurIngId, @CurPrice, @CurUnit, SYSUTCDATETIME());
                    SET @StorePricesUpdated = @StorePricesUpdated + 1;
                END
            END

            FETCH NEXT FROM item_cursor INTO 
                @CurIngId, @CurQty, @CurUnit, @CurPrice, @CurStoreCode, @CurCompartment, @CurExpiryDays, @CurCategory;
        END;

        CLOSE item_cursor;
        DEALLOCATE item_cursor;

        COMMIT TRANSACTION;

        -- 6. Trả về kết quả hoàn tất
        SELECT 
            @NewTransactionId AS TransactionId,
            @TotalAmount AS TotalAmountVND,
            @ItemsCount AS ItemsCheckedOut,
            @PantryItemsAdded AS PantryItemsAdded,
            @StorePricesUpdated AS StorePricesUpdated,
            N'Đã chốt danh sách đi chợ, trừ tiền ví ngân sách và cất toàn bộ thực phẩm vào Tủ Lạnh Ảo thành công!' AS Message;

    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        IF CURSOR_STATUS('local', 'item_cursor') >= 0
        BEGIN
            CLOSE item_cursor;
            DEALLOCATE item_cursor;
        END

        DECLARE @ErrorMessage NVARCHAR(4000) = ERROR_MESSAGE();
        DECLARE @ErrorSeverity INT = ERROR_SEVERITY();
        DECLARE @ErrorState INT = ERROR_STATE();

        RAISERROR(@ErrorMessage, @ErrorSeverity, @ErrorState);
    END CATCH
END;
GO
