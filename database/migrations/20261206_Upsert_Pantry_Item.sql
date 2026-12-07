-- =========================================================================================
-- MIGRATION: KHỞI TẠO STORED PROCEDURE sp_Upsert_Pantry_Item PHỤC VỤ QUÉT HÓA ĐƠN AI OCR & TỦ LẠNH ẢO
-- =========================================================================================

CREATE OR ALTER PROCEDURE dbo.sp_Upsert_Pantry_Item
    @UserId INT,
    @IngredientId INT,
    @Compartment NVARCHAR(20) = 'CoolChiller',
    @Quantity DECIMAL(8,2),
    @Unit NVARCHAR(20) = 'g',
    @ExpiryDays INT = 5
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @SafeCompartment NVARCHAR(20) = CASE
        WHEN @Compartment IN ('CoolChiller', 'Freezer', 'DryPantry') THEN @Compartment
        ELSE 'CoolChiller'
    END;
    DECLARE @SafeQty DECIMAL(8,2) = CASE WHEN @Quantity IS NULL OR @Quantity <= 0 THEN 1 ELSE @Quantity END;
    DECLARE @SafeDays INT = CASE WHEN @ExpiryDays IS NULL OR @ExpiryDays <= 0 THEN 5 ELSE @ExpiryDays END;
    DECLARE @Today DATE = CAST(SYSUTCDATETIME() AS DATE);
    DECLARE @TargetExpiry DATE = DATEADD(DAY, @SafeDays, @Today);

    DECLARE @ExistingId INT = NULL;
    SELECT TOP 1 @ExistingId = PantryItemId
    FROM dbo.Virtual_Pantry_Items
    WHERE UserId = @UserId
      AND IngredientId = @IngredientId
      AND Compartment = @SafeCompartment
      AND IsFinished = 0
    ORDER BY ExpiryDate DESC, PantryItemId DESC;

    IF @ExistingId IS NOT NULL
    BEGIN
        UPDATE dbo.Virtual_Pantry_Items
        SET CurrentQuantity = CASE WHEN CurrentQuantity + @SafeQty > 999999 THEN 999999 ELSE CurrentQuantity + @SafeQty END,
            InitialQuantity = CASE
                WHEN InitialQuantity < CurrentQuantity + @SafeQty THEN
                    CASE WHEN CurrentQuantity + @SafeQty > 999999 THEN 999999 ELSE CurrentQuantity + @SafeQty END
                ELSE InitialQuantity
            END,
            Unit = COALESCE(NULLIF(@Unit, ''), Unit),
            PurchaseDate = @Today,
            ExpiryDate = CASE WHEN @TargetExpiry > ExpiryDate THEN @TargetExpiry ELSE ExpiryDate END
        WHERE PantryItemId = @ExistingId;

        SELECT * FROM dbo.Virtual_Pantry_Items WHERE PantryItemId = @ExistingId;
    END
    ELSE
    BEGIN
        INSERT INTO dbo.Virtual_Pantry_Items (
            UserId, IngredientId, Compartment, CurrentQuantity, InitialQuantity, Unit, PurchaseDate, ExpiryDate, IsFinished
        )
        VALUES (
            @UserId, @IngredientId, @SafeCompartment, @SafeQty, @SafeQty, ISNULL(NULLIF(@Unit, ''), 'g'), @Today, @TargetExpiry, 0
        );

        DECLARE @NewId INT = SCOPE_IDENTITY();
        SELECT * FROM dbo.Virtual_Pantry_Items WHERE PantryItemId = @NewId;
    END
END;
GO
