-- =========================================================================================
-- HỆ THỐNG XÁC THỰC SMARTMEAL-VN - STORED PROCEDURES ĐĂNG KÝ, ĐĂNG NHẬP & AUDIT LOG
-- TUÂN THỦ CHUẨN MICROSOFT SQL SERVER 2019 + TRANSACTION ROLLBACK + AUDIT LOGGING
-- =========================================================================================

USE SmartMealVN;
GO

-- 1. THỦ TỤC ĐĂNG KÝ TÀI KHOẢN MỚI (sp_RegisterUser)
IF OBJECT_ID('sp_RegisterUser', 'P') IS NOT NULL
    DROP PROCEDURE sp_RegisterUser;
GO

CREATE PROCEDURE sp_RegisterUser
    @Email NVARCHAR(150),
    @PasswordHash NVARCHAR(255),
    @FullName NVARCHAR(100),
    @PhoneNumber VARCHAR(15) = NULL,
    @IpAddress VARCHAR(45) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @NewUserId INT;
    DECLARE @CleanEmail NVARCHAR(150) = LOWER(LTRIM(RTRIM(@Email)));

    BEGIN TRY
        -- 1. Kiểm tra Email đã tồn tại chưa
        IF EXISTS (SELECT 1 FROM Users WHERE LOWER(Email) = @CleanEmail AND IsDeleted = 0)
        BEGIN
            ;THROW 50001, N'Email này đã được đăng ký trong hệ thống. Vui lòng đăng nhập hoặc dùng email khác.', 1;
        END

        -- 2. Khởi tạo Giao dịch Transaction toàn vẹn (ACID)
        BEGIN TRANSACTION;

        -- 2.1 Tạo bản ghi User mới
        INSERT INTO Users (
            Email,
            PasswordHash,
            FullName,
            PhoneNumber,
            Role,
            Status,
            IsDeleted,
            CreatedAt,
            UpdatedAt
        )
        VALUES (
            @CleanEmail,
            @PasswordHash,
            LTRIM(RTRIM(@FullName)),
            @PhoneNumber,
            'User',
            'Active',
            0,
            SYSUTCDATETIME(),
            SYSUTCDATETIME()
        );

        SET @NewUserId = SCOPE_IDENTITY();

        -- 2.2 Khởi tạo quy tắc ăn uống & ăn chay Âm lịch ban đầu (Hồ sơ dinh dưỡng User_Health_Profiles sẽ được tạo khi người dùng hoàn tất Onboarding)
        INSERT INTO User_Dietary_Rules (
            UserId,
            AutoLunarVegetarian,
            VegetarianSchedule,
            GymVegetarianType,
            DislikedIngredients,
            UpdatedAt
        )
        VALUES (
            @NewUserId,
            0,
            'None',
            'OvoLacto',
            NULL,
            SYSUTCDATETIME()
        );

        -- 2.3 Ghi nhận sự kiện vào Audit Log
        INSERT INTO Audit_Logs (
            UserId,
            Action,
            EntityName,
            EntityId,
            OldValues,
            NewValues,
            IpAddress,
            LoggedAt
        )
        VALUES (
            @NewUserId,
            'REGISTER',
            'Users',
            CAST(@NewUserId AS VARCHAR(50)),
            NULL,
            N'Đăng ký tài khoản mới: ' + @CleanEmail + N' (' + @FullName + N')',
            @IpAddress,
            SYSUTCDATETIME()
        );

        -- Hoàn tất giao dịch
        COMMIT TRANSACTION;

        -- 3. Trả về thông tin người dùng mới (TUYỆT ĐỐI KHÔNG TRẢ PASSWORD HASH)
        SELECT 
            u.UserId,
            u.Email,
            u.FullName,
            u.PhoneNumber,
            u.Role,
            u.Status,
            u.CreatedAt,
            CAST(0 AS BIT) AS HasCompletedOnboarding
        FROM Users u
        WHERE u.UserId = @NewUserId;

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

-- 2. THỦ TỤC LẤY THÔNG TIN ĐĂNG NHẬP (sp_LoginUser)
IF OBJECT_ID('sp_LoginUser', 'P') IS NOT NULL
    DROP PROCEDURE sp_LoginUser;
GO

CREATE PROCEDURE sp_LoginUser
    @Email NVARCHAR(150),
    @IpAddress VARCHAR(45) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @CleanEmail NVARCHAR(150) = LOWER(LTRIM(RTRIM(@Email)));

    BEGIN TRY
        -- Lấy thông tin tài khoản đang hoạt động
        SELECT 
            u.UserId,
            u.Email,
            u.PasswordHash,
            u.FullName,
            u.PhoneNumber,
            u.Role,
            u.Status,
            u.CreatedAt,
            -- Kiểm tra xem người dùng đã hoàn thành Onboarding hay chưa:
            CASE 
                WHEN EXISTS (
                    SELECT 1 FROM User_Health_Profiles p 
                    WHERE p.UserId = u.UserId
                ) OR EXISTS (
                    SELECT 1 FROM User_Allergies a WHERE a.UserId = u.UserId
                ) OR EXISTS (
                    SELECT 1 FROM Meal_Plan_Items m JOIN Weekly_Meal_Plans wp ON m.PlanId = wp.PlanId WHERE wp.UserId = u.UserId
                ) THEN CAST(1 AS BIT)
                ELSE CAST(0 AS BIT)
            END AS HasCompletedOnboarding
        FROM Users u
        WHERE LOWER(u.Email) = @CleanEmail
          AND u.IsDeleted = 0;

    END TRY
    BEGIN CATCH
        DECLARE @ErrorMessage NVARCHAR(4000) = ERROR_MESSAGE();
        RAISERROR(@ErrorMessage, 16, 1);
    END CATCH
END;
GO

-- 3. THỦ TỤC GHI NHẬN AUDIT LOG ĐĂNG NHẬP (sp_RecordLoginAudit)
IF OBJECT_ID('sp_RecordLoginAudit', 'P') IS NOT NULL
    DROP PROCEDURE sp_RecordLoginAudit;
GO

CREATE PROCEDURE sp_RecordLoginAudit
    @UserId INT = NULL,
    @Email NVARCHAR(150),
    @IsSuccess BIT,
    @FailureReason NVARCHAR(255) = NULL,
    @IpAddress VARCHAR(45) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        INSERT INTO Audit_Logs (
            UserId,
            Action,
            EntityName,
            EntityId,
            OldValues,
            NewValues,
            IpAddress,
            LoggedAt
        )
        VALUES (
            @UserId,
            CASE WHEN @IsSuccess = 1 THEN 'LOGIN_SUCCESS' ELSE 'LOGIN_FAILED' END,
            'Users',
            CASE WHEN @UserId IS NOT NULL THEN CAST(@UserId AS VARCHAR(50)) ELSE NULL END,
            NULL,
            CASE 
                WHEN @IsSuccess = 1 THEN N'Đăng nhập thành công: ' + @Email
                ELSE N'Đăng nhập thất bại: ' + @Email + N' (Lý do: ' + ISNULL(@FailureReason, N'Sai mật khẩu') + N')'
            END,
            @IpAddress,
            SYSUTCDATETIME()
        );
    END TRY
    BEGIN CATCH
        -- Bỏ qua lỗi ghi log để không làm gián đoạn luồng chính
    END CATCH
END;
GO