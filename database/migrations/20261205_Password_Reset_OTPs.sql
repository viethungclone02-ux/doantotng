-- =========================================================================
-- SMARTMEAL VN - QUÊN MẬT KHẨU & ĐẶT LẠI MẬT KHẨU BẰNG MÃ OTP QUA GMAIL
-- Hệ quản trị: Microsoft SQL Server 2019
-- =========================================================================

IF OBJECT_ID('dbo.Password_Reset_OTPs', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Password_Reset_OTPs (
        OtpID        INT IDENTITY(1,1) PRIMARY KEY,
        UserID       INT NOT NULL,
        OtpHash      NVARCHAR(255) NOT NULL,
        ExpiresAt    DATETIME2 NOT NULL,
        IsUsed       BIT NOT NULL DEFAULT 0,
        AttemptCount INT NOT NULL DEFAULT 0,
        CreatedAt    DATETIME2 NOT NULL DEFAULT GETDATE(),
        CONSTRAINT FK_PasswordResetOTPs_Users FOREIGN KEY (UserID) REFERENCES dbo.Users(UserId)
    );

    CREATE INDEX IX_Password_Reset_OTPs_UserID_Active
        ON dbo.Password_Reset_OTPs (UserID, IsUsed, ExpiresAt DESC);
END
GO

-- =========================================================================
-- 1. sp_CreatePasswordResetOtp
-- Kiểm tra email tồn tại trong Users, vô hiệu hóa các OTP cũ chưa dùng,
-- lưu bản ghi OTP mới (đã hash) trong Transaction.
-- =========================================================================
CREATE OR ALTER PROCEDURE dbo.sp_CreatePasswordResetOtp
    @Email     NVARCHAR(255),
    @OtpHash   NVARCHAR(255),
    @ExpiresAt DATETIME2
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @UserId INT;
        DECLARE @FullName NVARCHAR(255);

        SELECT TOP 1
            @UserId = UserId,
            @FullName = FullName
        FROM dbo.Users
        WHERE LOWER(LTRIM(RTRIM(Email))) = LOWER(LTRIM(RTRIM(@Email)))
          AND IsDeleted = 0
          AND Status = 'Active';

        IF @UserId IS NULL
        BEGIN
            ROLLBACK TRANSACTION;
            SELECT 0 AS UserExists, NULL AS UserId, NULL AS FullName, NULL AS OtpID;
            RETURN;
        END

        -- Vô hiệu hóa toàn bộ OTP cũ chưa sử dụng của User này
        UPDATE dbo.Password_Reset_OTPs
        SET IsUsed = 1
        WHERE UserID = @UserId
          AND IsUsed = 0;

        -- Lưu bản ghi OTP mới
        INSERT INTO dbo.Password_Reset_OTPs (UserID, OtpHash, ExpiresAt, IsUsed, AttemptCount, CreatedAt)
        VALUES (@UserId, @OtpHash, @ExpiresAt, 0, 0, GETDATE());

        DECLARE @NewOtpId INT = SCOPE_IDENTITY();

        COMMIT TRANSACTION;

        SELECT 1 AS UserExists, @UserId AS UserId, @FullName AS FullName, @NewOtpId AS OtpID;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        DECLARE @ErrMsg NVARCHAR(4000) = ERROR_MESSAGE();
        RAISERROR(@ErrMsg, 16, 1);
    END CATCH
END
GO

-- =========================================================================
-- 2. sp_VerifyPasswordResetOtp
-- Kiểm tra OTP còn hạn (ExpiresAt > GETDATE()), chưa sử dụng (IsUsed = 0)
-- và số lần thử sai < 5. Nếu sai tăng AttemptCount.
-- =========================================================================
CREATE OR ALTER PROCEDURE dbo.sp_VerifyPasswordResetOtp
    @Email   NVARCHAR(255),
    @OtpHash NVARCHAR(255)
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @UserId INT;
        SELECT TOP 1 @UserId = UserId
        FROM dbo.Users
        WHERE LOWER(LTRIM(RTRIM(Email))) = LOWER(LTRIM(RTRIM(@Email)))
          AND IsDeleted = 0;

        IF @UserId IS NULL
        BEGIN
            ROLLBACK TRANSACTION;
            SELECT 0 AS IsValid, N'Mã OTP không hợp lệ hoặc đã hết hạn.' AS Message, NULL AS OtpID;
            RETURN;
        END

        DECLARE @OtpID INT;
        DECLARE @StoredHash NVARCHAR(255);
        DECLARE @ExpiresAt DATETIME2;
        DECLARE @AttemptCount INT;

        SELECT TOP 1
            @OtpID = OtpID,
            @StoredHash = OtpHash,
            @ExpiresAt = ExpiresAt,
            @AttemptCount = AttemptCount
        FROM dbo.Password_Reset_OTPs
        WHERE UserID = @UserId
          AND IsUsed = 0
        ORDER BY CreatedAt DESC, OtpID DESC;

        IF @OtpID IS NULL
        BEGIN
            ROLLBACK TRANSACTION;
            SELECT 0 AS IsValid, N'Mã OTP không tồn tại hoặc đã được sử dụng. Vui lòng yêu cầu mã mới.' AS Message, NULL AS OtpID;
            RETURN;
        END

        IF @ExpiresAt <= GETDATE()
        BEGIN
            UPDATE dbo.Password_Reset_OTPs SET IsUsed = 1 WHERE OtpID = @OtpID;
            COMMIT TRANSACTION;
            SELECT 0 AS IsValid, N'Mã OTP đã hết hạn (quá 5 phút). Vui lòng gửi lại mã mới.' AS Message, NULL AS OtpID;
            RETURN;
        END

        IF @AttemptCount >= 5
        BEGIN
            UPDATE dbo.Password_Reset_OTPs SET IsUsed = 1 WHERE OtpID = @OtpID;
            COMMIT TRANSACTION;
            SELECT 0 AS IsValid, N'Bạn đã nhập sai OTP quá 5 lần. Vui lòng yêu cầu mã mới.' AS Message, NULL AS OtpID;
            RETURN;
        END

        IF @StoredHash <> @OtpHash
        BEGIN
            UPDATE dbo.Password_Reset_OTPs
            SET AttemptCount = AttemptCount + 1
            WHERE OtpID = @OtpID;

            DECLARE @NewAttempts INT = @AttemptCount + 1;
            IF @NewAttempts >= 5
            BEGIN
                UPDATE dbo.Password_Reset_OTPs SET IsUsed = 1 WHERE OtpID = @OtpID;
            END

            COMMIT TRANSACTION;
            SELECT 0 AS IsValid,
                   CASE
                       WHEN @NewAttempts >= 5 THEN N'Bạn đã nhập sai OTP quá 5 lần. Vui lòng yêu cầu mã mới.'
                       ELSE N'Mã OTP không chính xác. Bạn còn ' + CAST(5 - @NewAttempts AS NVARCHAR(10)) + N' lần thử.'
                   END AS Message,
                   NULL AS OtpID;
            RETURN;
        END

        COMMIT TRANSACTION;
        SELECT 1 AS IsValid, N'Xác thực OTP thành công.' AS Message, @OtpID AS OtpID;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        DECLARE @ErrMsg NVARCHAR(4000) = ERROR_MESSAGE();
        RAISERROR(@ErrMsg, 16, 1);
    END CATCH
END
GO

-- =========================================================================
-- 3. sp_ResetPasswordWithOtp
-- Trong cùng 1 Transaction: cập nhật PasswordHash mới vào bảng Users,
-- đánh dấu IsUsed = 1 ở bảng Password_Reset_OTPs, và ghi Audit_Logs
-- (Action = 'RESET_PASSWORD', tuyệt đối không ghi mật khẩu hay OTP vào log).
-- =========================================================================
CREATE OR ALTER PROCEDURE dbo.sp_ResetPasswordWithOtp
    @Email           NVARCHAR(255),
    @NewPasswordHash NVARCHAR(255),
    @OtpID           INT
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @UserId INT;
        SELECT TOP 1 @UserId = UserId
        FROM dbo.Users
        WHERE LOWER(LTRIM(RTRIM(Email))) = LOWER(LTRIM(RTRIM(@Email)))
          AND IsDeleted = 0;

        IF @UserId IS NULL
        BEGIN
            ROLLBACK TRANSACTION;
            RAISERROR(N'Không tìm thấy tài khoản người dùng.', 16, 1);
            RETURN;
        END

        IF NOT EXISTS (
            SELECT 1
            FROM dbo.Password_Reset_OTPs
            WHERE OtpID = @OtpID
              AND UserID = @UserId
              AND IsUsed = 0
              AND ExpiresAt > GETDATE()
        )
        BEGIN
            ROLLBACK TRANSACTION;
            RAISERROR(N'Mã OTP không hợp lệ hoặc đã hết hạn.', 16, 1);
            RETURN;
        END

        -- 1. Cập nhật mật khẩu mới cho User
        UPDATE dbo.Users
        SET PasswordHash = @NewPasswordHash,
            UpdatedAt = SYSUTCDATETIME()
        WHERE UserId = @UserId;

        -- 2. Đánh dấu OTP đã sử dụng
        UPDATE dbo.Password_Reset_OTPs
        SET IsUsed = 1
        WHERE OtpID = @OtpID;

        -- 3. Ghi Audit_Logs (tuyệt đối không ghi mật khẩu hay OTP)
        INSERT INTO dbo.Audit_Logs (UserId, Action, EntityName, EntityId, NewValues, IpAddress, LoggedAt)
        VALUES (
            @UserId,
            'RESET_PASSWORD',
            'Users',
            CAST(@UserId AS NVARCHAR(50)),
            N'Đặt lại mật khẩu thành công qua xác thực OTP Email',
            '127.0.0.1',
            SYSUTCDATETIME()
        );

        COMMIT TRANSACTION;
        SELECT 1 AS Success, N'Đặt lại mật khẩu thành công!' AS Message;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        DECLARE @ErrMsg NVARCHAR(4000) = ERROR_MESSAGE();
        RAISERROR(@ErrMsg, 16, 1);
    END CATCH
END
GO
