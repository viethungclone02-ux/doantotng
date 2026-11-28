USE SmartMealVN;
GO

-- =========================================================================================
-- STORED PROCEDURES: QUẢN TRỊ NGƯỜI DÙNG & PHÂN QUYỀN HỆ THỐNG (RBAC & AUDIT LOGS)
-- Cung cấp đầy đủ:
-- 1. sp_Admin_GetUsers_Paged: Lấy danh sách phân trang, lọc, sắp xếp động và thông tin hồ sơ
-- 2. sp_Admin_ToggleUserStatus: Khóa/Mở khóa tài khoản có lý do, chống tự khóa
-- 3. sp_Admin_UpdateUserRole: Phân quyền Admin/User có lý do, chống tự hạ quyền
-- 4. sp_Admin_ResetPassword: Đặt lại mật khẩu bảo mật, ghi audit log
-- 5. sp_Admin_CreateUser: Tạo tài khoản mới có kiểm tra trùng lặp email và ghi audit log
-- =========================================================================================

-- 1. PROCEDURE: sp_Admin_GetUsers_Paged
IF OBJECT_ID('sp_Admin_GetUsers_Paged', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_GetUsers_Paged;
GO

CREATE PROCEDURE sp_Admin_GetUsers_Paged
    @Search NVARCHAR(100) = NULL,
    @Role NVARCHAR(20) = NULL,
    @Status NVARCHAR(20) = NULL,
    @SortBy NVARCHAR(50) = 'UserId',
    @SortOrder NVARCHAR(10) = 'DESC',
    @Page INT = 1,
    @PageSize INT = 10
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @CleanSearch NVARCHAR(100) = NULL;
    IF @Search IS NOT NULL AND LTRIM(RTRIM(@Search)) <> ''
        SET @CleanSearch = '%' + LTRIM(RTRIM(@Search)) + '%';

    -- Chuẩn hóa sắp xếp
    SET @SortBy = LOWER(ISNULL(@SortBy, 'userid'));
    SET @SortOrder = UPPER(ISNULL(@SortOrder, 'DESC'));
    IF @SortOrder NOT IN ('ASC', 'DESC') SET @SortOrder = 'DESC';

    -- Đếm tổng số bản ghi thỏa điều kiện lọc
    DECLARE @TotalCount INT;
    SELECT @TotalCount = COUNT(*)
    FROM Users u
    WHERE u.IsDeleted = 0
      AND (@CleanSearch IS NULL OR u.FullName LIKE @CleanSearch OR u.Email LIKE @CleanSearch OR u.PhoneNumber LIKE @CleanSearch)
      AND (@Role IS NULL OR @Role = '' OR @Role = 'ALL' OR u.Role = @Role)
      AND (@Status IS NULL OR @Status = '' OR @Status = 'ALL' OR u.Status = @Status);

    -- Xử lý trường hợp lấy Tất Cả (@PageSize <= 0 hoặc @PageSize >= 9999)
    DECLARE @IsAll BIT = 0;
    IF @PageSize <= 0 OR @PageSize >= 9999
    BEGIN
        SET @IsAll = 1;
        SET @Page = 1;
        SET @PageSize = CASE WHEN @TotalCount = 0 THEN 1 ELSE @TotalCount END;
    END;

    DECLARE @Offset INT = (@Page - 1) * @PageSize;
    IF @Offset < 0 SET @Offset = 0;

    -- Truy vấn dữ liệu người dùng kết hợp hồ sơ thể chất & dinh dưỡng
    SELECT 
        u.UserId,
        u.Email,
        u.FullName,
        u.PhoneNumber,
        u.Role,
        u.Status,
        u.CreatedAt,
        u.UpdatedAt,
        -- Thông tin thể chất (User_Health_Profiles)
        hp.Gender,
        hp.Age,
        hp.HeightCm,
        hp.WeightKg,
        hp.ActivityLevel,
        hp.Goal,
        hp.TargetCalories,
        hp.TargetProteinG,
        hp.TargetCarbsG,
        hp.TargetFatG,
        hp.WeeklyBudgetVND,
        -- Danh sách nhãn dị ứng đã được phân tách dấu phẩy
        (
            SELECT STRING_AGG(a.AllergenName, N', ')
            FROM User_Allergies ua
            JOIN Allergens a ON ua.AllergenId = a.AllergenId
            WHERE ua.UserId = u.UserId
        ) AS AllergiesList,
        -- Quy tắc ăn chay & Khẩu vị
        ISNULL(dr.AutoLunarVegetarian, 0) AS AutoLunarVegetarian,
        ISNULL(dr.VegetarianSchedule, 'None') AS VegetarianSchedule,
        dr.GymVegetarianType,
        dr.DislikedIngredients,
        @TotalCount AS TotalCount,
        @Page AS CurrentPage,
        @PageSize AS PageSize,
        CEILING(CAST(@TotalCount AS FLOAT) / CAST(CASE WHEN @PageSize = 0 THEN 1 ELSE @PageSize END AS FLOAT)) AS TotalPages
    FROM Users u
    LEFT JOIN User_Health_Profiles hp ON u.UserId = hp.UserId
    LEFT JOIN User_Dietary_Rules dr ON u.UserId = dr.UserId
    WHERE u.IsDeleted = 0
      AND (@CleanSearch IS NULL OR u.FullName LIKE @CleanSearch OR u.Email LIKE @CleanSearch OR u.PhoneNumber LIKE @CleanSearch)
      AND (@Role IS NULL OR @Role = '' OR @Role = 'ALL' OR u.Role = @Role)
      AND (@Status IS NULL OR @Status = '' OR @Status = 'ALL' OR u.Status = @Status)
    ORDER BY 
        CASE WHEN @SortOrder = 'ASC' AND @SortBy = 'userid' THEN u.UserId END ASC,
        CASE WHEN @SortOrder = 'DESC' AND @SortBy = 'userid' THEN u.UserId END DESC,
        CASE WHEN @SortOrder = 'ASC' AND @SortBy = 'fullname' THEN u.FullName END ASC,
        CASE WHEN @SortOrder = 'DESC' AND @SortBy = 'fullname' THEN u.FullName END DESC,
        CASE WHEN @SortOrder = 'ASC' AND @SortBy = 'email' THEN u.Email END ASC,
        CASE WHEN @SortOrder = 'DESC' AND @SortBy = 'email' THEN u.Email END DESC,
        CASE WHEN @SortOrder = 'ASC' AND @SortBy = 'role' THEN u.Role END ASC,
        CASE WHEN @SortOrder = 'DESC' AND @SortBy = 'role' THEN u.Role END DESC,
        CASE WHEN @SortOrder = 'ASC' AND @SortBy = 'status' THEN u.Status END ASC,
        CASE WHEN @SortOrder = 'DESC' AND @SortBy = 'status' THEN u.Status END DESC,
        CASE WHEN @SortOrder = 'ASC' AND @SortBy = 'createdat' THEN u.CreatedAt END ASC,
        CASE WHEN @SortOrder = 'DESC' AND @SortBy = 'createdat' THEN u.CreatedAt END DESC
    OFFSET @Offset ROWS
    FETCH NEXT @PageSize ROWS ONLY;
END;
GO

-- 2. PROCEDURE: sp_Admin_ToggleUserStatus
-- Khóa hoặc mở khóa tài khoản, chặn tự khóa tài khoản Admin đang đăng nhập, ghi Audit Log
IF OBJECT_ID('sp_Admin_ToggleUserStatus', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_ToggleUserStatus;
GO

CREATE PROCEDURE sp_Admin_ToggleUserStatus
    @TargetUserId INT,
    @NewStatus NVARCHAR(20),     -- 'Active', 'Locked', 'Suspended'
    @AdminUserId INT,
    @Reason NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. Kiểm tra tài khoản đích có tồn tại không
        IF NOT EXISTS (SELECT 1 FROM Users WHERE UserId = @TargetUserId AND IsDeleted = 0)
        BEGIN
            RAISERROR(N'Tài khoản người dùng không tồn tại hoặc đã bị xóa!', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        -- 2. BẢO VỆ TÀI KHOẢN ADMIN: Chặn tự khóa chính mình
        IF @TargetUserId = @AdminUserId AND @NewStatus = 'Locked'
        BEGIN
            RAISERROR(N'Bảo mật hệ thống: Bạn không thể tự khóa tài khoản quản trị viên của chính mình!', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        -- 3. Lấy trạng thái cũ
        DECLARE @OldStatus NVARCHAR(20);
        SELECT @OldStatus = Status FROM Users WHERE UserId = @TargetUserId;

        -- 4. Cập nhật trạng thái
        UPDATE Users
        SET Status = @NewStatus,
            UpdatedAt = SYSUTCDATETIME()
        WHERE UserId = @TargetUserId;

        -- 5. Ghi Audit Log trong cùng Transaction
        DECLARE @ActionDesc NVARCHAR(500);
        SET @ActionDesc = CONCAT(
            N'Cập nhật trạng thái từ [', @OldStatus, N'] sang [', @NewStatus, N']',
            CASE WHEN @Reason IS NOT NULL AND LTRIM(RTRIM(@Reason)) <> '' 
                 THEN CONCAT(N'. Lý do: ', LTRIM(RTRIM(@Reason))) 
                 ELSE N'' END
        );

        INSERT INTO Audit_Logs (
            UserId, Action, EntityName, EntityId, OldValues, NewValues, IpAddress, LoggedAt
        )
        VALUES (
            @AdminUserId,
            'TOGGLE_STATUS',
            'Users',
            CAST(@TargetUserId AS VARCHAR(50)),
            CONCAT(N'Status: ', @OldStatus),
            @ActionDesc,
            '127.0.0.1',
            SYSUTCDATETIME()
        );

        COMMIT TRANSACTION;
        SELECT 1 AS Success, CONCAT(N'Đã cập nhật trạng thái tài khoản sang ', @NewStatus, N' thành công!') AS Message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 3. PROCEDURE: sp_Admin_UpdateUserRole
-- Phân quyền Admin / User, chặn tự hạ quyền chính mình, ghi Audit Log
IF OBJECT_ID('sp_Admin_UpdateUserRole', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_UpdateUserRole;
GO

CREATE PROCEDURE sp_Admin_UpdateUserRole
    @TargetUserId INT,
    @NewRole NVARCHAR(20),       -- 'Admin', 'User'
    @AdminUserId INT,
    @Reason NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. Kiểm tra tài khoản đích
        IF NOT EXISTS (SELECT 1 FROM Users WHERE UserId = @TargetUserId AND IsDeleted = 0)
        BEGIN
            RAISERROR(N'Tài khoản người dùng không tồn tại hoặc đã bị xóa!', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        -- 2. Kiểm tra vai trò hợp lệ
        IF @NewRole NOT IN ('Admin', 'User')
        BEGIN
            RAISERROR(N'Vai trò không hợp lệ. Chỉ chấp nhận Admin hoặc User!', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        -- 3. BẢO VỆ TÀI KHOẢN ADMIN: Chặn tự hạ quyền chính mình về User
        IF @TargetUserId = @AdminUserId AND @NewRole = 'User'
        BEGIN
            RAISERROR(N'Bảo mật hệ thống: Bạn không thể tự hạ quyền quản trị viên của chính mình!', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        -- 4. Lấy vai trò cũ
        DECLARE @OldRole NVARCHAR(20);
        SELECT @OldRole = Role FROM Users WHERE UserId = @TargetUserId;

        -- 5. Cập nhật vai trò
        UPDATE Users
        SET Role = @NewRole,
            UpdatedAt = SYSUTCDATETIME()
        WHERE UserId = @TargetUserId;

        -- 6. Ghi Audit Log trong cùng Transaction
        DECLARE @RoleDesc NVARCHAR(500);
        SET @RoleDesc = CONCAT(
            N'Phân quyền vai trò từ [', @OldRole, N'] sang [', @NewRole, N']',
            CASE WHEN @Reason IS NOT NULL AND LTRIM(RTRIM(@Reason)) <> '' 
                 THEN CONCAT(N'. Lý do: ', LTRIM(RTRIM(@Reason))) 
                 ELSE N'' END
        );

        INSERT INTO Audit_Logs (
            UserId, Action, EntityName, EntityId, OldValues, NewValues, IpAddress, LoggedAt
        )
        VALUES (
            @AdminUserId,
            'UPDATE_ROLE',
            'Users',
            CAST(@TargetUserId AS VARCHAR(50)),
            CONCAT(N'Role: ', @OldRole),
            @RoleDesc,
            '127.0.0.1',
            SYSUTCDATETIME()
        );

        COMMIT TRANSACTION;
        SELECT 1 AS Success, CONCAT(N'Đã phân quyền tài khoản thành ', @NewRole, N' thành công!') AS Message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 4. PROCEDURE: sp_Admin_ResetPassword
-- Đặt lại mật khẩu hash bảo mật, ghi Audit Log (không ghi plain-text hay hash vào log)
IF OBJECT_ID('sp_Admin_ResetPassword', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_ResetPassword;
GO

CREATE PROCEDURE sp_Admin_ResetPassword
    @TargetUserId INT,
    @NewPasswordHash NVARCHAR(255),
    @AdminUserId INT,
    @Reason NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. Kiểm tra tài khoản đích
        IF NOT EXISTS (SELECT 1 FROM Users WHERE UserId = @TargetUserId AND IsDeleted = 0)
        BEGIN
            RAISERROR(N'Tài khoản người dùng không tồn tại!', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        IF @NewPasswordHash IS NULL OR LTRIM(RTRIM(@NewPasswordHash)) = ''
        BEGIN
            RAISERROR(N'Chuỗi mã hóa mật khẩu không được để trống!', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        -- 2. Cập nhật mật khẩu mới
        UPDATE Users
        SET PasswordHash = @NewPasswordHash,
            UpdatedAt = SYSUTCDATETIME()
        WHERE UserId = @TargetUserId;

        -- 3. Ghi Audit Log (Bảo mật: Tuyệt đối không ghi mật khẩu vào log)
        DECLARE @AuditDesc NVARCHAR(500);
        SET @AuditDesc = CONCAT(
            N'Quản trị viên đã cấp lại mật khẩu tạm thời cho tài khoản',
            CASE WHEN @Reason IS NOT NULL AND LTRIM(RTRIM(@Reason)) <> '' 
                 THEN CONCAT(N'. Lý do: ', LTRIM(RTRIM(@Reason))) 
                 ELSE N'' END
        );

        INSERT INTO Audit_Logs (
            UserId, Action, EntityName, EntityId, OldValues, NewValues, IpAddress, LoggedAt
        )
        VALUES (
            @AdminUserId,
            'RESET_PASSWORD',
            'Users',
            CAST(@TargetUserId AS VARCHAR(50)),
            N'PasswordHash: [PROTECTED]',
            @AuditDesc,
            '127.0.0.1',
            SYSUTCDATETIME()
        );

        COMMIT TRANSACTION;
        SELECT 1 AS Success, N'Đã đặt lại mật khẩu mới cho tài khoản thành công!' AS Message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

-- 5. PROCEDURE: sp_Admin_CreateUser
-- Tạo tài khoản người dùng hoặc quản trị mới, kiểm tra trùng email, ghi Audit Log
IF OBJECT_ID('sp_Admin_CreateUser', 'P') IS NOT NULL
    DROP PROCEDURE sp_Admin_CreateUser;
GO

CREATE PROCEDURE sp_Admin_CreateUser
    @FullName NVARCHAR(100),
    @Email NVARCHAR(255),
    @PhoneNumber NVARCHAR(20) = NULL,
    @PasswordHash NVARCHAR(255),
    @Role NVARCHAR(20) = 'User',
    @AdminUserId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. Validate dữ liệu
        IF @Email IS NULL OR LTRIM(RTRIM(@Email)) = ''
        BEGIN
            RAISERROR(N'Email không được để trống!', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        IF @FullName IS NULL OR LTRIM(RTRIM(@FullName)) = ''
        BEGIN
            RAISERROR(N'Họ và tên không được để trống!', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        IF @Role NOT IN ('Admin', 'User')
        BEGIN
            SET @Role = 'User';
        END

        -- 2. Kiểm tra trùng Email
        IF EXISTS (SELECT 1 FROM Users WHERE Email = LTRIM(RTRIM(@Email)))
        BEGIN
            RAISERROR(N'Email này đã được sử dụng bởi một tài khoản khác trong hệ thống!', 16, 1);
            ROLLBACK TRANSACTION;
            RETURN;
        END

        -- 3. Tạo tài khoản trong bảng Users
        INSERT INTO Users (
            Email, PasswordHash, FullName, PhoneNumber, Role, Status, CreatedAt, UpdatedAt, IsDeleted
        )
        VALUES (
            LTRIM(RTRIM(@Email)),
            @PasswordHash,
            LTRIM(RTRIM(@FullName)),
            NULLIF(LTRIM(RTRIM(@PhoneNumber)), ''),
            @Role,
            'Active',
            SYSUTCDATETIME(),
            SYSUTCDATETIME(),
            0
        );

        DECLARE @NewUserId INT = SCOPE_IDENTITY();

        -- 4. Tạo hồ sơ thể chất mặc định (để tránh lỗi NULL khi query)
        INSERT INTO User_Health_Profiles (
            UserId, Gender, Age, HeightCm, WeightKg, ActivityLevel, Goal, TargetCalories, TargetProteinG, TargetCarbsG, TargetFatG, WeeklyBudgetVND, CreatedAt, UpdatedAt
        )
        VALUES (
            @NewUserId, 'Male', 25, 170.0, 65.0, 'Moderate', 'Maintain', 2000, 120, 250, 55, 500000, SYSUTCDATETIME(), SYSUTCDATETIME()
        );

        -- 5. Tạo quy tắc ăn chay mặc định
        INSERT INTO User_Dietary_Rules (
            UserId, AutoLunarVegetarian, VegetarianSchedule, GymVegetarianType, DislikedIngredients, UpdatedAt
        )
        VALUES (
            @NewUserId, 0, 'None', 'OvoLacto', NULL, SYSUTCDATETIME()
        );

        -- 6. Ghi Audit Log trong cùng Transaction
        INSERT INTO Audit_Logs (
            UserId, Action, EntityName, EntityId, OldValues, NewValues, IpAddress, LoggedAt
        )
        VALUES (
            @AdminUserId,
            'CREATE_USER',
            'Users',
            CAST(@NewUserId AS VARCHAR(50)),
            NULL,
            CONCAT(N'Tạo tài khoản mới: ', @FullName, N' (', @Email, N') - Vai trò: ', @Role),
            '127.0.0.1',
            SYSUTCDATETIME()
        );

        COMMIT TRANSACTION;
        SELECT 1 AS Success, N'Tạo tài khoản người dùng mới thành công!' AS Message, @NewUserId AS NewUserId;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

PRINT N'Cập nhật thành công toàn bộ 5 Stored Procedures Quản Trị Người Dùng & Phân Quyền (RBAC + Audit Logs)!';
GO
