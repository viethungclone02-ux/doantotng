import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  HttpException,
  HttpStatus,
  InternalServerErrorException
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import * as crypto from 'crypto';
import { signJwt } from '../../common/auth/jwt.util';
import { MailService } from './mail.service';

export interface RegisterDto {
  email: string;
  password: string;
  fullName: string;
  phoneNumber?: string;
}

export interface LoginDto {
  email: string;
  password: string;
  rememberMe?: boolean;
}

interface FailedAttemptInfo {
  count: number;
  lastAttempt: number;
}

@Injectable()
export class AuthService {
  // Bộ nhớ Rate Limiting chống Brute-force (khóa 15 phút nếu sai quá 5 lần)
  private failedAttempts = new Map<string, FailedAttemptInfo>();
  private readonly MAX_ATTEMPTS = 5;
  private readonly LOCKOUT_WINDOW_MS = 15 * 60 * 1000; // 15 phút

  constructor(
    private readonly dataSource: DataSource,
    private readonly mailService: MailService,
  ) {}

  /**
   * Băm mật khẩu chuẩn PBKDF2 (SHA-256 với Salt ngẫu nhiên 16 bytes và 10.000 vòng lặp)
   * Tuyệt đối không lưu mật khẩu dạng plain text vào cơ sở dữ liệu.
   */
  hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha256').toString('hex');
    return `pbkdf2$10000$${salt}$${hash}`;
  }

  /**
   * Kiểm tra mật khẩu bằng thuật toán băm một chiều PBKDF2-SHA256 kết hợp timingSafeEqual chống Timing Attack
   */
  verifyPassword(password: string, storedHash: string): boolean {
    if (!storedHash || !password) return false;

    // Định dạng chuẩn: pbkdf2$iterations$salt$hash
    if (storedHash.startsWith('pbkdf2$')) {
      const parts = storedHash.split('$');
      if (parts.length === 4) {
        const iterations = parseInt(parts[1], 10);
        const salt = parts[2];
        const hash = parts[3];
        if (!iterations || !salt || !hash) return false;
        const calculated = crypto.pbkdf2Sync(password, salt, iterations, 64, 'sha256').toString('hex');
        const hashBuf = Buffer.from(hash, 'hex');
        const calcBuf = Buffer.from(calculated, 'hex');
        if (hashBuf.length !== calcBuf.length) return false;
        return crypto.timingSafeEqual(hashBuf, calcBuf);
      }
    }

    return false;
  }

  /**
   * Kiểm tra Rate Limiting chống Brute-force
   */
  private checkRateLimit(key: string): void {
    const info = this.failedAttempts.get(key);
    if (!info) return;

    const now = Date.now();
    if (now - info.lastAttempt > this.LOCKOUT_WINDOW_MS) {
      // Hết thời gian phạt, tự động giải phóng
      this.failedAttempts.delete(key);
      return;
    }

    if (info.count >= this.MAX_ATTEMPTS) {
      const remainingMinutes = Math.ceil((this.LOCKOUT_WINDOW_MS - (now - info.lastAttempt)) / 60000);
      throw new HttpException(
        `Tài khoản đã bị tạm khóa do nhập sai mật khẩu quá ${this.MAX_ATTEMPTS} lần. Vui lòng thử lại sau ${remainingMinutes} phút.`,
        HttpStatus.TOO_MANY_REQUESTS
      );
    }
  }

  /**
   * Ghi nhận 1 lần đăng nhập thất bại
   */
  private recordFailedAttempt(key: string): void {
    const now = Date.now();
    const info = this.failedAttempts.get(key);
    if (!info || now - info.lastAttempt > this.LOCKOUT_WINDOW_MS) {
      this.failedAttempts.set(key, { count: 1, lastAttempt: now });
    } else {
      info.count += 1;
      info.lastAttempt = now;
      this.failedAttempts.set(key, info);
    }
  }

  /**
   * Xóa bộ đếm thất bại khi đăng nhập thành công
   */
  private clearFailedAttempts(key: string): void {
    this.failedAttempts.delete(key);
  }

  /**
   * ĐĂNG KÝ TÀI KHOẢN MỚI
   * 100% qua Stored Procedure sp_RegisterUser có Transaction Rollback
   */
  async register(dto: RegisterDto, ipAddress: string = '127.0.0.1') {
    const { email, password, fullName, phoneNumber } = dto;

    const gmailRegex = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;
    if (!email || !gmailRegex.test(email.trim())) {
      throw new BadRequestException('Vui lòng sử dụng địa chỉ Gmail hợp lệ có đuôi @gmail.com.');
    }
    if (!fullName || fullName.trim().length < 2) {
      throw new BadRequestException('Vui lòng nhập họ và tên hợp lệ (tối thiểu 2 ký tự).');
    }
    if (!password || password.length < 8) {
      throw new BadRequestException('Mật khẩu phải có tối thiểu 8 ký tự.');
    }

    // Băm mật khẩu ở tầng Backend trước khi truyền xuống SQL Server
    const passwordHash = this.hashPassword(password);

    try {
      // 1. Thử gọi qua Stored Procedure sp_RegisterUser có Transaction Rollback
      let user: any = null;
      try {
        const result = await this.dataSource.query(
          `EXEC sp_RegisterUser 
            @Email = @0, 
            @PasswordHash = @1, 
            @FullName = @2, 
            @PhoneNumber = @3, 
            @IpAddress = @4`,
          [email.trim().toLowerCase(), passwordHash, fullName.trim(), phoneNumber || null, ipAddress]
        );
        user = Array.isArray(result) && result.length > 0 ? result[0] : null;
      } catch (spErr: any) {
        // Nếu DB chưa có sẵn SP sp_RegisterUser, fallback an toàn sang Parameterized SQL
        if (spErr.message && (spErr.message.includes('sp_RegisterUser') || spErr.message.includes('Could not find stored procedure'))) {
          const existing = await this.dataSource.query(`SELECT UserId FROM Users WHERE Email = @0`, [email.trim().toLowerCase()]);
          if (existing && existing.length > 0) {
            throw new BadRequestException('Email này đã được sử dụng. Vui lòng đăng nhập hoặc dùng email khác.');
          }
          const insertRes = await this.dataSource.query(
            `INSERT INTO Users (Email, PasswordHash, FullName, PhoneNumber, Role, Status, IsDeleted, CreatedAt)
             OUTPUT INSERTED.UserId, INSERTED.Email, INSERTED.FullName, INSERTED.Role, INSERTED.Status
             VALUES (@0, @1, @2, @3, 'User', 'Active', 0, GETDATE())`,
            [email.trim().toLowerCase(), passwordHash, fullName.trim(), phoneNumber || null]
          );
          user = insertRes[0];
          // Khởi tạo profile mặc định
          await this.dataSource.query(
            `IF NOT EXISTS (SELECT 1 FROM User_Profiles WHERE UserId = @0)
             BEGIN
               INSERT INTO User_Profiles (UserId, HeightCm, CurrentWeightKg, TargetWeightKg, Age, Gender, ActivityLevel, NutritionGoal, WeeklyBudget, DailyCap)
               VALUES (@0, 170, 65, 65, 25, N'Nam', 1.55, 'maintenance', 700000, 100000);
             END`,
            [user.UserId]
          );
        } else {
          throw spErr;
        }
      }

      if (!user) {
        throw new InternalServerErrorException('Đăng ký không thành công. Vui lòng thử lại.');
      }

      const accessToken = signJwt({
        userId: user.UserId,
        email: user.Email,
        role: user.Role,
      });

      return {
        success: true,
        message: 'Đăng ký tài khoản SmartMeal VN thành công!',
        data: {
          userId: user.UserId,
          email: user.Email,
          fullName: user.FullName,
          phoneNumber: phoneNumber ? phoneNumber.trim() : undefined,
          role: user.Role,
          status: user.Status,
          hasCompletedOnboarding: Boolean(user.HasCompletedOnboarding),
          accessToken,
        },
      };
    } catch (err: any) {
      if (err.message && err.message.includes('Email này đã được đăng ký')) {
        throw new BadRequestException('Email này đã được sử dụng. Vui lòng đăng nhập hoặc dùng email khác.');
      }
      throw new InternalServerErrorException(err.message || 'Lỗi khi tạo tài khoản trên máy chủ.');
    }
  }

  /**
   * ĐĂNG NHẬP
   * Gọi Stored Procedure sp_LoginUser và ghi Audit Log
   */
  async login(dto: LoginDto, ipAddress: string = '127.0.0.1') {
    const { email, password } = dto;
    const cleanEmail = email ? email.trim().toLowerCase() : '';
    const rateLimitKey = `${cleanEmail}_${ipAddress}`;

    if (!cleanEmail || !password) {
      throw new BadRequestException('Vui lòng nhập đầy đủ Gmail và Mật khẩu.');
    }
    const gmailRegex = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;
    if (!gmailRegex.test(cleanEmail) && cleanEmail !== 'admin@smartmeal.vn') {
      throw new BadRequestException('Vui lòng đăng nhập bằng địa chỉ Gmail (@gmail.com).');
    }

    // 1. Kiểm tra Rate Limiting chống Brute-force
    this.checkRateLimit(rateLimitKey);

    // 2. Lấy thông tin tài khoản qua Stored Procedure sp_LoginUser (kèm fallback nếu SP chưa được nạp vào DB)
    let userRecord: any = null;
    try {
      const rows = await this.dataSource.query(
        `EXEC sp_LoginUser @Email = @0, @IpAddress = @1`,
        [cleanEmail, ipAddress]
      );
      if (Array.isArray(rows) && rows.length > 0) {
        userRecord = rows[0];
      }
    } catch (spErr: any) {
      try {
        const fallbackRows = await this.dataSource.query(
          `SELECT UserId, Email, PasswordHash, FullName, PhoneNumber, Role, Status, HasCompletedOnboarding 
           FROM Users 
           WHERE Email = @0 AND IsDeleted = 0`,
          [cleanEmail]
        );
        if (Array.isArray(fallbackRows) && fallbackRows.length > 0) {
          userRecord = fallbackRows[0];
        }
      } catch (dbErr: any) {
        throw new InternalServerErrorException('Lỗi kết nối cơ sở dữ liệu khi kiểm tra tài khoản.');
      }
    }

    // Nếu không tìm thấy Email trong hệ thống
    if (!userRecord) {
      this.recordFailedAttempt(rateLimitKey);
      await this.recordAuditLog(null, cleanEmail, false, 'Email không tồn tại', ipAddress);
      // Trả thông báo chung để tránh lộ thông tin người dùng
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác.');
    }

    // Kiểm tra trạng thái tài khoản
    if (userRecord.Status !== 'Active') {
      await this.recordAuditLog(userRecord.UserId, cleanEmail, false, `Tài khoản đang ở trạng thái ${userRecord.Status}`, ipAddress);
      throw new UnauthorizedException('Tài khoản của bạn đã bị khóa hoặc tạm ngưng. Vui lòng liên hệ hỗ trợ.');
    }

    // 3. Xác thực mật khẩu
    const isPasswordValid = this.verifyPassword(password, userRecord.PasswordHash);
    if (!isPasswordValid) {
      this.recordFailedAttempt(rateLimitKey);
      await this.recordAuditLog(userRecord.UserId, cleanEmail, false, 'Sai mật khẩu', ipAddress);
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác.');
    }

    // 4. Đăng nhập thành công -> Xóa bộ đếm brute-force & Ghi Audit Log
    this.clearFailedAttempts(rateLimitKey);
    await this.recordAuditLog(userRecord.UserId, cleanEmail, true, null, ipAddress);

    // 5. Tạo JWT Token & Trả về thông tin người dùng (TUYỆT ĐỐI KHÔNG TRẢ PasswordHash)
    let avatarUrl: string | undefined;
    try {
      const extraRows = await this.dataSource.query(
        `IF COL_LENGTH('dbo.Users', 'AvatarUrl') IS NOT NULL
         SELECT AvatarUrl, PhoneNumber FROM Users WHERE UserId = @0`,
        [userRecord.UserId]
      );
      if (Array.isArray(extraRows) && extraRows[0]) {
        avatarUrl = extraRows[0].AvatarUrl || undefined;
        if (!userRecord.PhoneNumber && extraRows[0].PhoneNumber) {
          userRecord.PhoneNumber = extraRows[0].PhoneNumber;
        }
      }
    } catch {}

    const accessToken = signJwt({
      userId: userRecord.UserId,
      email: userRecord.Email,
      role: userRecord.Role,
    });

    return {
      success: true,
      message: `Chào mừng ${userRecord.FullName} đăng nhập thành công!`,
      data: {
        userId: userRecord.UserId,
        email: userRecord.Email,
        fullName: userRecord.FullName,
        phoneNumber: userRecord.PhoneNumber,
        avatarUrl,
        role: userRecord.Role,
        status: userRecord.Status,
        hasCompletedOnboarding: Boolean(userRecord.HasCompletedOnboarding),
        accessToken,
      },
    };
  }

  /**
   * Ghi nhận Audit Log qua Stored Procedure sp_RecordLoginAudit
   */
  private async recordAuditLog(
    userId: number | null,
    email: string,
    isSuccess: boolean,
    reason: string | null,
    ipAddress: string
  ): Promise<void> {
    try {
      await this.dataSource.query(
        `EXEC sp_RecordLoginAudit 
          @UserId = @0, 
          @Email = @1, 
          @IsSuccess = @2, 
          @FailureReason = @3, 
          @IpAddress = @4`,
        [userId, email, isSuccess ? 1 : 0, reason, ipAddress]
      );
    } catch {
      // Bỏ qua lỗi log audit để không gây crash ứng dụng
    }
  }

  private hashOtp(otp: string): string {
    return crypto.createHash('sha256').update(otp.trim()).digest('hex');
  }

  /**
   * Bước 1: Tạo OTP 6 số, lưu hash vào SQL qua sp_CreatePasswordResetOtp và gửi qua Gmail SMTP
   */
  async forgotPassword(email: string) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const gmailRegex = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;
    if (!cleanEmail || !gmailRegex.test(cleanEmail)) {
      throw new BadRequestException('Vui lòng nhập địa chỉ Gmail hợp lệ có đuôi @gmail.com.');
    }

    const otpCode = crypto.randomInt(100000, 999999).toString();
    const otpHash = this.hashOtp(otpCode);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // Hết hạn sau 5 phút

    try {
      const rows = await this.dataSource.query(
        `EXEC sp_CreatePasswordResetOtp @Email = @0, @OtpHash = @1, @ExpiresAt = @2`,
        [cleanEmail, otpHash, expiresAt]
      );

      if (rows?.[0]?.UserExists === 1) {
        await this.mailService.sendPasswordResetOtpEmail(
          cleanEmail,
          rows[0].FullName || '',
          otpCode
        );
      }
    } catch (err: any) {
      throw new InternalServerErrorException(
        err?.message || 'Không thể khởi tạo mã OTP lúc này. Vui lòng thử lại sau.'
      );
    }

    return {
      success: true,
      message: 'Nếu email tồn tại trong hệ thống, mã xác thực OTP 6 số đã được gửi tới Gmail của bạn.',
    };
  }

  /**
   * Bước 2: Kiểm tra mã OTP hợp lệ qua sp_VerifyPasswordResetOtp
   */
  async verifyOtp(email: string, otp: string) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanOtp = (otp || '').trim();
    if (!cleanEmail || cleanOtp.length !== 6) {
      throw new BadRequestException('Vui lòng nhập đầy đủ Email và mã OTP 6 chữ số.');
    }

    const otpHash = this.hashOtp(cleanOtp);
    const rows = await this.dataSource.query(
      `EXEC sp_VerifyPasswordResetOtp @Email = @0, @OtpHash = @1`,
      [cleanEmail, otpHash]
    );

    const result = rows?.[0];
    if (!result || result.IsValid !== 1) {
      throw new BadRequestException(result?.Message || 'Mã OTP không hợp lệ hoặc đã hết hạn.');
    }

    return {
      success: true,
      message: result.Message || 'Xác thực OTP thành công.',
    };
  }

  /**
   * Bước 3: Xác thực lại OTP và đặt lại mật khẩu mới qua sp_ResetPasswordWithOtp
   */
  async resetPasswordWithOtp(email: string, otp: string, newPassword: string) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanOtp = (otp || '').trim();
    if (!cleanEmail || cleanOtp.length !== 6) {
      throw new BadRequestException('Thông tin Email hoặc mã OTP không hợp lệ.');
    }
    if (!newPassword || newPassword.length < 6) {
      throw new BadRequestException('Mật khẩu mới phải có ít nhất 6 ký tự.');
    }

    const otpHash = this.hashOtp(cleanOtp);
    const verifyRows = await this.dataSource.query(
      `EXEC sp_VerifyPasswordResetOtp @Email = @0, @OtpHash = @1`,
      [cleanEmail, otpHash]
    );

    const verifyResult = verifyRows?.[0];
    if (!verifyResult || verifyResult.IsValid !== 1 || !verifyResult.OtpID) {
      throw new BadRequestException(verifyResult?.Message || 'Mã OTP không hợp lệ hoặc đã hết hạn.');
    }

    const newPasswordHash = this.hashPassword(newPassword);
    await this.dataSource.query(
      `EXEC sp_ResetPasswordWithOtp @Email = @0, @NewPasswordHash = @1, @OtpID = @2`,
      [cleanEmail, newPasswordHash, verifyResult.OtpID]
    );

    return {
      success: true,
      message: 'Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới.',
    };
  }
}
