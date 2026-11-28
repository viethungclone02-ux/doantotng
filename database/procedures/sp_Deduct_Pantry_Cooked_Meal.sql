USE SmartMealVN;
GO

-- Xóa thủ tục cũ nếu đã tồn tại để tránh xung đột
IF OBJECT_ID('sp_Deduct_Pantry_Cooked_Meal', 'P') IS NOT NULL
    DROP PROCEDURE sp_Deduct_Pantry_Cooked_Meal;
GO

-- Tạo mới hoàn toàn Stored Procedure
CREATE PROCEDURE sp_Deduct_Pantry_Cooked_Meal
    @UserId INT,
    @PlanItemId INT
AS
BEGIN
    SET NOCOUNT ON;

    -- Kiểm tra giao dịch hiện thời
    DECLARE @TranStarted BIT = 0;

    BEGIN TRY
        -- 1. Kiểm tra quyền sở hữu và tính Idempotent
        DECLARE @RecipeId INT;
        DECLARE @IsCooked BIT;
        DECLARE @RecipeName NVARCHAR(200);

        SELECT 
            @RecipeId = mpi.RecipeId,
            @IsCooked = mpi.IsCookedAndEaten,
            @RecipeName = r.RecipeName
        FROM Meal_Plan_Items mpi
        INNER JOIN Weekly_Meal_Plans p ON mpi.PlanId = p.PlanId
        INNER JOIN Recipes r ON mpi.RecipeId = r.RecipeId
        WHERE mpi.PlanItemId = @PlanItemId 
          AND p.UserId = @UserId;

        IF @RecipeId IS NULL
        BEGIN
            RAISERROR(N'Không tìm thấy món ăn hoặc bạn không có quyền thao tác trên lịch ăn này.', 16, 1);
            RETURN;
        END;

        -- Nếu đã được đánh dấu nấu rồi, không trừ kho lặp lại (Chống Idempotency)
        IF @IsCooked = 1
        BEGIN
            SELECT 1 AS Success, N'Món ăn này đã được ghi nhận trước đó, không trừ kho lặp lại.' AS Message;
            RETURN;
        END;

        -- 2. Bắt đầu Giao dịch Toàn vẹn dữ liệu
        IF @@TRANCOUNT = 0
        BEGIN
            BEGIN TRANSACTION;
            SET @TranStarted = 1;
        END;

        -- 3. Cập nhật trạng thái món ăn trong lịch thực đơn thành Đã nấu
        UPDATE Meal_Plan_Items
        SET IsCookedAndEaten = 1,
            CookedAt = SYSUTCDATETIME()
        WHERE PlanItemId = @PlanItemId;

        -- 4. Khấu trừ định lượng nguyên liệu tương ứng trong Tủ Lạnh Ảo của người dùng
        ;WITH DeductList AS (
            SELECT 
                ri.IngredientId,
                ri.Amount AS RequiredAmount
            FROM Recipe_Ingredients ri
            WHERE ri.RecipeId = @RecipeId
        )
        UPDATE p
        SET 
            p.CurrentQuantity = CASE 
                WHEN p.CurrentQuantity >= d.RequiredAmount THEN p.CurrentQuantity - d.RequiredAmount
                ELSE 0 -- Trừ hết tồn kho nếu không đủ
            END,
            p.IsFinished = CASE 
                WHEN p.CurrentQuantity <= d.RequiredAmount THEN 1
                ELSE p.IsFinished
            END,
            p.FinishedAt = CASE 
                WHEN p.CurrentQuantity <= d.RequiredAmount THEN SYSUTCDATETIME()
                ELSE p.FinishedAt
            END
        FROM Virtual_Pantry_Items p
        INNER JOIN DeductList d ON p.IngredientId = d.IngredientId
        WHERE p.UserId = @UserId 
          AND p.IsFinished = 0;

        -- 5. Ghi nhận Audit Log
        INSERT INTO Audit_Logs (UserId, Action, EntityName, EntityId, NewValues)
        VALUES (
            @UserId, 
            'COOK_MEAL_DEDUCT_PANTRY', 
            'Meal_Plan_Items', 
            CAST(@PlanItemId AS VARCHAR(50)),
            N'Đã nấu món: ' + @RecipeName + N'. Đã khấu trừ nguyên liệu tủ lạnh ảo tương ứng.'
        );

        -- 6. Xác nhận Giao dịch thành công
        IF @TranStarted = 1
        BEGIN
            COMMIT TRANSACTION;
        END;

        SELECT 1 AS Success, N'Đã ghi nhận nấu món và khấu trừ thành công vào Tủ Lạnh Ảo!' AS Message;

    END TRY
    BEGIN CATCH
        IF @TranStarted = 1 AND @@TRANCOUNT > 0
        BEGIN
            ROLLBACK TRANSACTION;
        END;

        DECLARE @ErrorMessage NVARCHAR(4000) = ERROR_MESSAGE();
        DECLARE @ErrorSeverity INT = ERROR_SEVERITY();
        DECLARE @ErrorState INT = ERROR_STATE();

        RAISERROR(@ErrorMessage, @ErrorSeverity, @ErrorState);
    END CATCH
END;
GO