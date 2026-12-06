-- =========================================================================================
-- SMARTMEAL VN - PHÂN HỆ LÊN LỊCH ĐI CHỢ (SHOPPING SCHEDULER)
-- Hệ quản trị: Microsoft SQL Server 2019
-- Tuân thủ: 100% Stored Procedure có SET NOCOUNT ON, TRY...CATCH, TRANSACTION & UserID Isolation
-- =========================================================================================

IF OBJECT_ID('dbo.Shopping_Schedules', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Shopping_Schedules (
        ScheduleId          INT IDENTITY(1,1) PRIMARY KEY,
        UserID              INT NOT NULL,
        ScheduleTitle       NVARCHAR(200) NOT NULL,
        StartDate           DATE NOT NULL,
        EndDate             DATE NOT NULL,
        SelectedRecipesJson NVARCHAR(MAX) NULL,
        TotalEstimatedCost  DECIMAL(18,2) NOT NULL DEFAULT 0 CHECK (TotalEstimatedCost >= 0),
        Status              VARCHAR(20) NOT NULL DEFAULT 'PLANNED' CHECK (Status IN ('PLANNED', 'COMPLETED', 'CANCELLED')),
        CompletedAt         DATETIME2 NULL,
        CreatedAt           DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        UpdatedAt           DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_ShoppingSchedules_Users FOREIGN KEY (UserID) REFERENCES dbo.Users(UserId)
    );

    CREATE NONCLUSTERED INDEX IX_ShoppingSchedules_User_Created
        ON dbo.Shopping_Schedules (UserID, Status, CreatedAt DESC);
END
GO

IF OBJECT_ID('dbo.Shopping_Schedule_Items', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Shopping_Schedule_Items (
        ScheduleItemId     INT IDENTITY(1,1) PRIMARY KEY,
        ScheduleId         INT NOT NULL,
        IngredientId       INT NULL,
        IngredientName     NVARCHAR(150) NOT NULL,
        Category           NVARCHAR(50) NOT NULL DEFAULT N'Rau củ',
        Unit               NVARCHAR(20) NOT NULL DEFAULT N'g',
        NeededQuantityG    DECIMAL(10,2) NOT NULL DEFAULT 0,
        InPantryQuantityG  DECIMAL(10,2) NOT NULL DEFAULT 0,
        CustomQuantityG    DECIMAL(10,2) NOT NULL DEFAULT 0,
        UnitPriceVND       DECIMAL(18,2) NOT NULL DEFAULT 0,
        EstimatedCostVND   DECIMAL(18,2) NOT NULL DEFAULT 0,
        CheapestStoreCode  VARCHAR(30) NULL,
        IsChecked          BIT NOT NULL DEFAULT 1,
        CONSTRAINT FK_ShoppingScheduleItems_Schedule
            FOREIGN KEY (ScheduleId) REFERENCES dbo.Shopping_Schedules(ScheduleId) ON DELETE CASCADE
    );

    CREATE NONCLUSTERED INDEX IX_ShoppingScheduleItems_Schedule
        ON dbo.Shopping_Schedule_Items (ScheduleId, IsChecked);
END
GO

-- =========================================================================================
-- 1. sp_Generate_Shopping_List_From_Recipes
-- Nhận @UserID và @RecipesJson (danh sách món + khẩu phần + nguyên liệu dự phòng từ kho món),
-- cộng dồn nguyên liệu trùng nhau, đối chiếu Virtual_Pantry_Items của @UserID và giá Store_Prices.
-- =========================================================================================
CREATE OR ALTER PROCEDURE dbo.sp_Generate_Shopping_List_From_Recipes
    @UserID      INT,
    @RecipesJson NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        IF NOT EXISTS (SELECT 1 FROM dbo.Users WITH (NOLOCK) WHERE UserId = @UserID AND IsDeleted = 0)
        BEGIN
            RAISERROR(N'Tài khoản người dùng không hợp lệ.', 16, 1);
            RETURN;
        END

        -- Bảng tạm chứa danh sách món người dùng chọn + hệ số khẩu phần
        DECLARE @SelectedRecipes TABLE (
            RowIdx   INT IDENTITY(1,1),
            RecipeId INT NULL,
            Servings DECIMAL(8,2) NOT NULL DEFAULT 1,
            RawItem  NVARCHAR(MAX) NULL
        );

        INSERT INTO @SelectedRecipes (RecipeId, Servings, RawItem)
        SELECT
            TRY_CAST(JSON_VALUE(value, '$.recipeId') AS INT),
            ISNULL(NULLIF(TRY_CAST(JSON_VALUE(value, '$.servings') AS DECIMAL(8,2)), 0), 1),
            value
        FROM OPENJSON(@RecipesJson);

        -- Bảng tạm gom nguyên liệu thô
        DECLARE @RawIngredients TABLE (
            IngredientId   INT NULL,
            IngredientName NVARCHAR(150) NOT NULL,
            Category       NVARCHAR(50) NULL,
            Amount         DECIMAL(10,2) NOT NULL,
            Unit           NVARCHAR(20) NOT NULL
        );

        -- 1A. Lấy từ bảng Recipe_Ingredients cho các món đã có liên kết chuẩn trong DB
        INSERT INTO @RawIngredients (IngredientId, IngredientName, Category, Amount, Unit)
        SELECT
            i.IngredientId,
            i.IngredientName,
            i.Category,
            ri.Amount * sr.Servings,
            ISNULL(NULLIF(ri.Unit, ''), i.DefaultUnit)
        FROM @SelectedRecipes sr
        INNER JOIN dbo.Recipe_Ingredients ri WITH (NOLOCK) ON sr.RecipeId = ri.RecipeId
        INNER JOIN dbo.Ingredients i WITH (NOLOCK) ON ri.IngredientId = i.IngredientId AND i.IsDeleted = 0;

        -- 1B. Với các món lấy từ Kho món ăn có mảng ingredients gửi kèm (khi chưa có dòng trong Recipe_Ingredients)
        INSERT INTO @RawIngredients (IngredientId, IngredientName, Category, Amount, Unit)
        SELECT
            iMatch.IngredientId,
            COALESCE(iMatch.IngredientName, LTRIM(RTRIM(ing.IngName))),
            COALESCE(iMatch.Category,
                CASE
                    WHEN ing.IngName LIKE N'%gà%' OR ing.IngName LIKE N'%bò%' OR ing.IngName LIKE N'%heo%' OR ing.IngName LIKE N'%sườn%' OR ing.IngName LIKE N'%cá%' OR ing.IngName LIKE N'%tôm%' OR ing.IngName LIKE N'%thịt%' OR ing.IngName LIKE N'%mực%' THEN N'Thịt cá'
                    WHEN ing.IngName LIKE N'%trứng%' OR ing.IngName LIKE N'%sữa%' OR ing.IngName LIKE N'%phô mai%' THEN N'Trứng sữa'
                    WHEN ing.IngName LIKE N'%gạo%' OR ing.IngName LIKE N'%cơm%' OR ing.IngName LIKE N'%bún%' OR ing.IngName LIKE N'%phở%' OR ing.IngName LIKE N'%yến mạch%' OR ing.IngName LIKE N'%miến%' OR ing.IngName LIKE N'%mì%' OR ing.IngName LIKE N'%bánh mì%' OR ing.IngName LIKE N'%dầu%' OR ing.IngName LIKE N'%muối%' OR ing.IngName LIKE N'%tiêu%' OR ing.IngName LIKE N'%tương%' OR ing.IngName LIKE N'%mắm%' THEN N'Đồ khô & Tinh bột'
                    WHEN ing.IngName LIKE N'%đậu hũ%' OR ing.IngName LIKE N'%tàu hũ%' OR ing.IngName LIKE N'%chay%' THEN N'Đồ chay'
                    ELSE N'Rau củ'
                END
            ),
            ISNULL(NULLIF(ing.IngAmount, 0), 100) * sr.Servings,
            ISNULL(NULLIF(LTRIM(RTRIM(ing.IngUnit)), ''), N'g')
        FROM @SelectedRecipes sr
        CROSS APPLY OPENJSON(sr.RawItem, '$.ingredients')
        WITH (
            IngName   NVARCHAR(150) '$.name',
            IngAmount DECIMAL(10,2) '$.amount',
            IngUnit   NVARCHAR(20)  '$.unit'
        ) ing
        LEFT JOIN dbo.Ingredients iMatch WITH (NOLOCK)
            ON iMatch.IsDeleted = 0
           AND LOWER(LTRIM(RTRIM(iMatch.IngredientName))) = LOWER(LTRIM(RTRIM(ing.IngName)))
        WHERE (sr.RecipeId IS NULL OR NOT EXISTS (SELECT 1 FROM dbo.Recipe_Ingredients ri2 WITH (NOLOCK) WHERE ri2.RecipeId = sr.RecipeId))
          AND ing.IngName IS NOT NULL
          AND LTRIM(RTRIM(ing.IngName)) <> '';

        -- Chuẩn hóa khối lượng về đơn vị gốc (kg -> g, l -> ml) và cộng dồn
        ;WITH Normalized AS (
            SELECT
                r.IngredientId,
                r.IngredientName,
                ISNULL(r.Category, N'Rau củ') AS Category,
                CASE
                    WHEN LOWER(r.Unit) = 'kg' THEN N'g'
                    WHEN LOWER(r.Unit) IN ('l', 'lit', N'lít') THEN N'ml'
                    ELSE r.Unit
                END AS NormalizedUnit,
                CASE
                    WHEN LOWER(r.Unit) = 'kg' THEN r.Amount * 1000.0
                    WHEN LOWER(r.Unit) IN ('l', 'lit', N'lít') THEN r.Amount * 1000.0
                    ELSE r.Amount
                END AS NormalizedAmount
            FROM @RawIngredients r
        ),
        Aggregated AS (
            SELECT
                MAX(IngredientId) AS IngredientId,
                IngredientName,
                MAX(Category) AS Category,
                MAX(NormalizedUnit) AS Unit,
                SUM(NormalizedAmount) AS NeededQuantityG
            FROM Normalized
            GROUP BY IngredientName
        ),
        PantryStock AS (
            SELECT
                v.IngredientId,
                i.IngredientName,
                SUM(
                    CASE
                        WHEN LOWER(v.Unit) = 'kg' THEN v.CurrentQuantity * 1000.0
                        WHEN LOWER(v.Unit) IN ('l', 'lit', N'lít') THEN v.CurrentQuantity * 1000.0
                        ELSE v.CurrentQuantity
                    END
                ) AS InPantryQty
            FROM dbo.Virtual_Pantry_Items v WITH (NOLOCK)
            INNER JOIN dbo.Ingredients i WITH (NOLOCK) ON v.IngredientId = i.IngredientId
            WHERE v.UserId = @UserID
              AND v.IsFinished = 0
              AND v.CurrentQuantity > 0
              AND v.ExpiryDate >= CAST(SYSUTCDATETIME() AS DATE)
            GROUP BY v.IngredientId, i.IngredientName
        ),
        -- Chuẩn hóa đơn giá trong Store_Prices về đúng đơn vị chuẩn (mỗi 1kg/1lít cho g/ml, hoặc mỗi 1 quả/bìa)
        NormalizedStorePrices AS (
            SELECT
                sp.IngredientId,
                s.StoreCode,
                CASE
                    WHEN sp.Unit LIKE N'%10 quả%' OR sp.Unit LIKE N'%10 trứng%' THEN sp.PriceVND / 10.0
                    WHEN sp.Unit LIKE N'%6 bìa%' OR sp.Unit LIKE N'%6 miếng%' THEN sp.PriceVND / 6.0
                    WHEN sp.Unit LIKE N'%4 hộp%' OR sp.Unit LIKE N'%lốc 4%' THEN sp.PriceVND / 4.0
                    WHEN sp.Unit LIKE N'%500g%' OR sp.Unit LIKE N'%500ml%' THEN sp.PriceVND * 2.0
                    WHEN sp.Unit LIKE N'%250g%' OR sp.Unit LIKE N'%250ml%' THEN sp.PriceVND * 4.0
                    WHEN sp.Unit LIKE N'%200g%' OR sp.Unit LIKE N'%200ml%' THEN sp.PriceVND * 5.0
                    WHEN sp.Unit LIKE N'%100g%' OR sp.Unit LIKE N'%100ml%' THEN sp.PriceVND * 10.0
                    ELSE sp.PriceVND
                END AS NormUnitPrice
            FROM dbo.Store_Prices sp WITH (NOLOCK)
            INNER JOIN dbo.Store_Locations s WITH (NOLOCK) ON sp.StoreId = s.StoreId
        ),
        StorePricePivot AS (
            SELECT
                IngredientId,
                MAX(CASE WHEN StoreCode = 'BHX' THEN NormUnitPrice END) AS PriceBHX,
                MAX(CASE WHEN StoreCode = 'CHO' THEN NormUnitPrice END) AS PriceCho,
                MAX(CASE WHEN StoreCode = 'WIN' THEN NormUnitPrice END) AS PriceWinMart
            FROM NormalizedStorePrices
            GROUP BY IngredientId
        )
        SELECT
            a.IngredientId,
            a.IngredientName,
            a.Category,
            a.Unit,
            ROUND(a.NeededQuantityG, 0) AS NeededQuantityG,
            ROUND(ISNULL(p.InPantryQty, 0), 0) AS InPantryQuantityG,
            ROUND(
                CASE
                    WHEN a.NeededQuantityG - ISNULL(p.InPantryQty, 0) > 0
                    THEN a.NeededQuantityG - ISNULL(p.InPantryQty, 0)
                    ELSE 0
                END, 0
            ) AS SuggestedBuyQuantityG,
            -- Đơn giá chuẩn xác: ưu tiên giá rẻ nhất từ Store_Prices -> Ingredients.AveragePriceVND -> Giá chợ Việt sát thực tế theo tên & đơn vị
            ROUND(
                COALESCE(
                    (SELECT MIN(v) FROM (VALUES (sp.PriceCho), (sp.PriceBHX), (sp.PriceWinMart), (NULLIF(i.AveragePriceVND, 0))) AS value_list(v) WHERE v IS NOT NULL AND v > 0),
                    CASE
                        WHEN LOWER(a.Unit) IN (N'quả', N'trứng') THEN 3200
                        WHEN LOWER(a.Unit) IN (N'bìa', N'miếng') THEN 4000
                        WHEN LOWER(a.Unit) IN (N'hộp', N'lon', N'bịch') THEN 8000
                        WHEN LOWER(a.Unit) IN (N'ổ', N'cái', N'cuộn', N'lá') THEN 5000
                        WHEN LOWER(a.Unit) IN (N'thìa', N'muỗng', N'tép', N'nhánh', N'ít') THEN 500
                        WHEN LOWER(a.Unit) IN (N'củ', N'bắp', N'trái') THEN 6000
                        WHEN a.IngredientName LIKE N'%cá hồi%' THEN 380000
                        WHEN a.IngredientName LIKE N'%bò%' THEN 240000
                        WHEN a.IngredientName LIKE N'%tôm%' OR a.IngredientName LIKE N'%mực%' OR a.IngredientName LIKE N'%hải sản%' THEN 180000
                        WHEN a.IngredientName LIKE N'%heo%' OR a.IngredientName LIKE N'%lợn%' OR a.IngredientName LIKE N'%sườn%' THEN 135000
                        WHEN a.IngredientName LIKE N'%cá%' THEN 95000
                        WHEN a.IngredientName LIKE N'%gà%' THEN 75000
                        WHEN a.IngredientName LIKE N'%nấm%' THEN 60000
                        WHEN a.IngredientName LIKE N'%yến mạch%' OR a.IngredientName LIKE N'%hạt%' THEN 85000
                        WHEN a.IngredientName LIKE N'%sữa%' THEN 35000
                        WHEN a.IngredientName LIKE N'%gạo%' OR a.IngredientName LIKE N'%bún%' OR a.IngredientName LIKE N'%phở%' OR a.IngredientName LIKE N'%khoai%' THEN 30000
                        WHEN a.Category = N'Thịt cá' THEN 110000
                        WHEN a.Category = N'Đồ chay' THEN 45000
                        WHEN a.Category = N'Đồ khô & Tinh bột' THEN 38000
                        ELSE 25000
                    END
                ), 0
            ) AS UnitPriceVND,
            CASE
                WHEN sp.PriceCho IS NOT NULL AND (sp.PriceBHX IS NULL OR sp.PriceCho <= sp.PriceBHX) AND (sp.PriceWinMart IS NULL OR sp.PriceCho <= sp.PriceWinMart) THEN 'CHO'
                WHEN sp.PriceBHX IS NOT NULL AND (sp.PriceWinMart IS NULL OR sp.PriceBHX <= sp.PriceWinMart) THEN 'BHX'
                WHEN sp.PriceWinMart IS NOT NULL THEN 'WIN'
                WHEN a.Category IN (N'Rau củ', N'Đồ chay') THEN 'CHO'
                ELSE 'BHX'
            END AS CheapestStoreCode
        FROM Aggregated a
        LEFT JOIN dbo.Ingredients i WITH (NOLOCK) ON a.IngredientId = i.IngredientId
        LEFT JOIN PantryStock p
            ON (a.IngredientId IS NOT NULL AND p.IngredientId = a.IngredientId)
            OR (a.IngredientId IS NULL AND LOWER(p.IngredientName) = LOWER(a.IngredientName))
        LEFT JOIN StorePricePivot sp ON a.IngredientId = sp.IngredientId
        ORDER BY a.Category ASC, a.IngredientName ASC;
    END TRY
    BEGIN CATCH
        DECLARE @ErrMsg NVARCHAR(4000) = ERROR_MESSAGE();
        RAISERROR(@ErrMsg, 16, 1);
    END CATCH
END
GO

-- =========================================================================================
-- 2. sp_Save_Shopping_Schedule
-- Lưu lịch đi chợ + chi tiết nguyên liệu đã tùy chỉnh trong cùng 1 Transaction.
-- =========================================================================================
CREATE OR ALTER PROCEDURE dbo.sp_Save_Shopping_Schedule
    @UserID              INT,
    @ScheduleTitle       NVARCHAR(200),
    @StartDate           DATE,
    @EndDate             DATE,
    @SelectedRecipesJson NVARCHAR(MAX),
    @TotalEstimatedCost  DECIMAL(18,2),
    @ItemsJson           NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE UserId = @UserID AND IsDeleted = 0)
        BEGIN
            ROLLBACK TRANSACTION;
            RAISERROR(N'Người dùng không tồn tại.', 16, 1);
            RETURN;
        END

        INSERT INTO dbo.Shopping_Schedules (
            UserID,
            ScheduleTitle,
            StartDate,
            EndDate,
            SelectedRecipesJson,
            TotalEstimatedCost,
            Status,
            CreatedAt,
            UpdatedAt
        )
        VALUES (
            @UserID,
            ISNULL(NULLIF(LTRIM(RTRIM(@ScheduleTitle)), ''), N'Lịch đi chợ SmartMeal'),
            @StartDate,
            @EndDate,
            @SelectedRecipesJson,
            ISNULL(@TotalEstimatedCost, 0),
            'PLANNED',
            SYSUTCDATETIME(),
            SYSUTCDATETIME()
        );

        DECLARE @NewScheduleId INT = SCOPE_IDENTITY();

        INSERT INTO dbo.Shopping_Schedule_Items (
            ScheduleId,
            IngredientId,
            IngredientName,
            Category,
            Unit,
            NeededQuantityG,
            InPantryQuantityG,
            CustomQuantityG,
            UnitPriceVND,
            EstimatedCostVND,
            CheapestStoreCode,
            IsChecked
        )
        SELECT
            @NewScheduleId,
            j.IngredientId,
            ISNULL(j.IngredientName, N'Nguyên liệu'),
            ISNULL(j.Category, N'Rau củ'),
            ISNULL(j.Unit, N'g'),
            ISNULL(j.NeededQuantityG, 0),
            ISNULL(j.InPantryQuantityG, 0),
            ISNULL(j.CustomQuantityG, 0),
            ISNULL(j.UnitPriceVND, 0),
            ISNULL(j.EstimatedCostVND, 0),
            j.CheapestStoreCode,
            ISNULL(j.IsChecked, 1)
        FROM OPENJSON(@ItemsJson)
        WITH (
            IngredientId      INT           '$.ingredientId',
            IngredientName    NVARCHAR(150) '$.ingredientName',
            Category          NVARCHAR(50)  '$.category',
            Unit              NVARCHAR(20)  '$.unit',
            NeededQuantityG   DECIMAL(10,2) '$.neededQuantityG',
            InPantryQuantityG DECIMAL(10,2) '$.inPantryQuantityG',
            CustomQuantityG   DECIMAL(10,2) '$.customQuantityG',
            UnitPriceVND      DECIMAL(18,2) '$.unitPriceVND',
            EstimatedCostVND  DECIMAL(18,2) '$.estimatedCostVND',
            CheapestStoreCode VARCHAR(30)   '$.cheapestStoreCode',
            IsChecked         BIT           '$.isChecked'
        ) j;

        COMMIT TRANSACTION;

        SELECT
            @NewScheduleId AS ScheduleId,
            N'Đã lưu lịch đi chợ thành công!' AS Message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        DECLARE @ErrMsg NVARCHAR(4000) = ERROR_MESSAGE();
        RAISERROR(@ErrMsg, 16, 1);
    END CATCH
END
GO

-- =========================================================================================
-- 3. sp_Get_Shopping_Schedules
-- Lấy danh sách lịch đi chợ đã tạo của đúng @UserID (Tìm kiếm, Lọc trạng thái, Sắp xếp, Phân trang).
-- =========================================================================================
CREATE OR ALTER PROCEDURE dbo.sp_Get_Shopping_Schedules
    @UserID    INT,
    @Search    NVARCHAR(150) = NULL,
    @Status    VARCHAR(20)   = NULL,
    @SortBy    VARCHAR(30)   = 'CreatedAt',
    @SortOrder VARCHAR(4)    = 'DESC',
    @Page      INT           = 1,
    @PageSize  INT           = 10 -- 0 = Tất cả
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        DECLARE @CleanSearch NVARCHAR(150) = NULLIF(LTRIM(RTRIM(@Search)), '');
        DECLARE @CleanStatus VARCHAR(20) = CASE WHEN @Status IS NULL OR @Status = 'ALL' OR @Status = '' THEN NULL ELSE @Status END;
        DECLARE @SafePage INT = CASE WHEN @Page IS NULL OR @Page < 1 THEN 1 ELSE @Page END;
        DECLARE @EffectiveSize INT = CASE WHEN @PageSize IS NULL THEN 10 WHEN @PageSize <= 0 THEN 10000 ELSE @PageSize END;
        DECLARE @Offset INT = (@SafePage - 1) * @EffectiveSize;

        ;WITH Filtered AS (
            SELECT
                s.ScheduleId,
                s.UserID,
                s.ScheduleTitle,
                s.StartDate,
                s.EndDate,
                s.SelectedRecipesJson,
                s.TotalEstimatedCost,
                s.Status,
                s.CompletedAt,
                s.CreatedAt,
                (
                    SELECT COUNT(*)
                    FROM dbo.Shopping_Schedule_Items si
                    WHERE si.ScheduleId = s.ScheduleId AND si.IsChecked = 1
                ) AS CheckedItemsCount,
                (
                    SELECT
                        si.ScheduleItemId AS scheduleItemId,
                        si.IngredientId AS ingredientId,
                        si.IngredientName AS ingredientName,
                        si.Category AS category,
                        si.Unit AS unit,
                        si.NeededQuantityG AS neededQuantityG,
                        si.InPantryQuantityG AS inPantryQuantityG,
                        si.CustomQuantityG AS customQuantityG,
                        si.UnitPriceVND AS unitPriceVND,
                        si.EstimatedCostVND AS estimatedCostVND,
                        si.CheapestStoreCode AS cheapestStoreCode,
                        si.IsChecked AS isChecked
                    FROM dbo.Shopping_Schedule_Items si
                    WHERE si.ScheduleId = s.ScheduleId
                    FOR JSON PATH
                ) AS ItemsJson,
                COUNT(*) OVER() AS TotalRecords
            FROM dbo.Shopping_Schedules s
            WHERE s.UserID = @UserID
              AND (@CleanStatus IS NULL OR s.Status = @CleanStatus)
              AND (
                  @CleanSearch IS NULL
                  OR s.ScheduleTitle LIKE N'%' + @CleanSearch + N'%'
                  OR s.SelectedRecipesJson LIKE N'%' + @CleanSearch + N'%'
                  OR EXISTS (
                      SELECT 1
                      FROM dbo.Shopping_Schedule_Items si2
                      WHERE si2.ScheduleId = s.ScheduleId
                        AND si2.IngredientName LIKE N'%' + @CleanSearch + N'%'
                  )
              )
        )
        SELECT *
        FROM Filtered
        ORDER BY
            CASE WHEN @SortBy = 'StartDate' AND @SortOrder = 'ASC' THEN StartDate END ASC,
            CASE WHEN @SortBy = 'StartDate' AND @SortOrder = 'DESC' THEN StartDate END DESC,
            CASE WHEN @SortBy = 'TotalEstimatedCost' AND @SortOrder = 'ASC' THEN TotalEstimatedCost END ASC,
            CASE WHEN @SortBy = 'TotalEstimatedCost' AND @SortOrder = 'DESC' THEN TotalEstimatedCost END DESC,
            CASE WHEN @SortBy = 'CreatedAt' AND @SortOrder = 'ASC' THEN CreatedAt END ASC,
            CreatedAt DESC
        OFFSET @Offset ROWS FETCH NEXT @EffectiveSize ROWS ONLY;
    END TRY
    BEGIN CATCH
        DECLARE @ErrMsg NVARCHAR(4000) = ERROR_MESSAGE();
        RAISERROR(@ErrMsg, 16, 1);
    END CATCH
END
GO

-- =========================================================================================
-- 4. sp_Complete_Shopping_Schedule
-- Chốt "Đã mua xong": Đổi trạng thái COMPLETED, tự động nạp nguyên liệu đã tick vào
-- Virtual_Pantry_Items và ghi nhận giao dịch vào Budget_Transactions trong 1 Transaction.
-- =========================================================================================
CREATE OR ALTER PROCEDURE dbo.sp_Complete_Shopping_Schedule
    @UserID     INT,
    @ScheduleId INT
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @CurrentStatus VARCHAR(20);
        DECLARE @ScheduleTitle NVARCHAR(200);
        DECLARE @TotalCost DECIMAL(18,2);

        SELECT
            @CurrentStatus = Status,
            @ScheduleTitle = ScheduleTitle,
            @TotalCost = TotalEstimatedCost
        FROM dbo.Shopping_Schedules
        WHERE ScheduleId = @ScheduleId
          AND UserID = @UserID;

        IF @CurrentStatus IS NULL
        BEGIN
            ROLLBACK TRANSACTION;
            RAISERROR(N'Không tìm thấy lịch đi chợ của bạn.', 16, 1);
            RETURN;
        END

        IF @CurrentStatus = 'COMPLETED'
        BEGIN
            ROLLBACK TRANSACTION;
            RAISERROR(N'Lịch đi chợ này đã được chốt hoàn tất trước đó.', 16, 1);
            RETURN;
        END

        -- Cập nhật trạng thái lịch đi chợ
        UPDATE dbo.Shopping_Schedules
        SET Status = 'COMPLETED',
            CompletedAt = SYSUTCDATETIME(),
            UpdatedAt = SYSUTCDATETIME()
        WHERE ScheduleId = @ScheduleId
          AND UserID = @UserID;

        -- Duyệt các nguyên liệu đã tick mua để nạp vào Tủ Lạnh Ảo
        DECLARE @CurIngId INT;
        DECLARE @CurIngName NVARCHAR(150);
        DECLARE @CurCat NVARCHAR(50);
        DECLARE @CurUnit NVARCHAR(20);
        DECLARE @CurQty DECIMAL(10,2);
        DECLARE @PantryAddedCount INT = 0;

        DECLARE pantry_cursor CURSOR LOCAL FAST_FORWARD FOR
        SELECT IngredientId, IngredientName, Category, Unit, CustomQuantityG
        FROM dbo.Shopping_Schedule_Items
        WHERE ScheduleId = @ScheduleId
          AND IsChecked = 1
          AND CustomQuantityG > 0;

        OPEN pantry_cursor;
        FETCH NEXT FROM pantry_cursor INTO @CurIngId, @CurIngName, @CurCat, @CurUnit, @CurQty;

        WHILE @@FETCH_STATUS = 0
        BEGIN
            -- Nếu chưa có IngredientId, tìm theo tên hoặc khởi tạo vào Ingredients để liên kết FK chuẩn
            IF @CurIngId IS NULL
            BEGIN
                SELECT TOP 1 @CurIngId = IngredientId
                FROM dbo.Ingredients
                WHERE IsDeleted = 0
                  AND LOWER(LTRIM(RTRIM(IngredientName))) = LOWER(LTRIM(RTRIM(@CurIngName)));

                IF @CurIngId IS NULL
                BEGIN
                    DECLARE @SafeCat NVARCHAR(50) = CASE
                        WHEN @CurCat IN (N'Thịt cá', N'Trứng sữa', N'Rau củ', N'Đồ khô & Tinh bột', N'Gia vị', N'Đồ chay') THEN @CurCat
                        ELSE N'Rau củ'
                    END;
                    DECLARE @NewCode VARCHAR(50) = 'ING_SCH_' + CAST(ABS(CHECKSUM(NEWID())) % 1000000 AS VARCHAR(20));

                    INSERT INTO dbo.Ingredients (IngredientCode, IngredientName, Category, DefaultUnit, AveragePriceVND, IsVegetarian)
                    VALUES (@NewCode, @CurIngName, @SafeCat, @CurUnit, 30000, CASE WHEN @SafeCat IN (N'Rau củ', N'Đồ chay') THEN 1 ELSE 0 END);

                    SET @CurIngId = SCOPE_IDENTITY();
                END
            END

            DECLARE @Comp NVARCHAR(20) = CASE
                WHEN @CurCat = N'Thịt cá' THEN 'Freezer'
                WHEN @CurCat IN (N'Đồ khô & Tinh bột', N'Gia vị') THEN 'DryPantry'
                ELSE 'CoolChiller'
            END;
            DECLARE @ExpDays INT = CASE
                WHEN @Comp = 'Freezer' THEN 14
                WHEN @Comp = 'DryPantry' THEN 60
                ELSE 5
            END;
            DECLARE @ExpDate DATE = DATEADD(DAY, @ExpDays, CAST(SYSUTCDATETIME() AS DATE));

            DECLARE @ExistingPantryId INT = NULL;
            SELECT TOP 1 @ExistingPantryId = PantryItemId
            FROM dbo.Virtual_Pantry_Items
            WHERE UserId = @UserID
              AND IngredientId = @CurIngId
              AND Compartment = @Comp
              AND IsFinished = 0
              AND ExpiryDate >= CAST(SYSUTCDATETIME() AS DATE);

            IF @ExistingPantryId IS NOT NULL
            BEGIN
                UPDATE dbo.Virtual_Pantry_Items
                SET CurrentQuantity = CurrentQuantity + @CurQty,
                    InitialQuantity = InitialQuantity + @CurQty
                WHERE PantryItemId = @ExistingPantryId;
            END
            ELSE
            BEGIN
                INSERT INTO dbo.Virtual_Pantry_Items (
                    UserId, IngredientId, Compartment, CurrentQuantity, InitialQuantity, Unit, PurchaseDate, ExpiryDate, IsFinished
                )
                VALUES (
                    @UserID, @CurIngId, @Comp, @CurQty, @CurQty, @CurUnit, CAST(SYSUTCDATETIME() AS DATE), @ExpDate, 0
                );
            END

            SET @PantryAddedCount = @PantryAddedCount + 1;
            FETCH NEXT FROM pantry_cursor INTO @CurIngId, @CurIngName, @CurCat, @CurUnit, @CurQty;
        END

        CLOSE pantry_cursor;
        DEALLOCATE pantry_cursor;

        -- Tính lại tổng chi thực tế từ các món đã tick
        DECLARE @FinalSpent DECIMAL(18,2) = ISNULL((
            SELECT SUM(EstimatedCostVND)
            FROM dbo.Shopping_Schedule_Items
            WHERE ScheduleId = @ScheduleId AND IsChecked = 1
        ), @TotalCost);

        DECLARE @NewTxId INT = NULL;
        IF @FinalSpent > 0
        BEGIN
            INSERT INTO dbo.Budget_Transactions (
                UserId, TransactionDate, AmountVND, Category, Notes, IsDeleted
            )
            VALUES (
                @UserID,
                SYSUTCDATETIME(),
                @FinalSpent,
                N'Đi chợ',
                N'Hoàn tất lịch đi chợ: ' + @ScheduleTitle,
                0
            );
            SET @NewTxId = SCOPE_IDENTITY();
        END

        COMMIT TRANSACTION;

        SELECT
            @ScheduleId AS ScheduleId,
            @PantryAddedCount AS PantryItemsAdded,
            @FinalSpent AS TotalSpentVND,
            @NewTxId AS TransactionId,
            N'Đã chốt mua xong, tự động nạp nguyên liệu vào Tủ Lạnh Ảo và trừ Ví chợ thành công!' AS Message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        IF CURSOR_STATUS('local', 'pantry_cursor') >= 0
        BEGIN
            CLOSE pantry_cursor;
            DEALLOCATE pantry_cursor;
        END

        DECLARE @ErrMsg NVARCHAR(4000) = ERROR_MESSAGE();
        RAISERROR(@ErrMsg, 16, 1);
    END CATCH
END
GO
