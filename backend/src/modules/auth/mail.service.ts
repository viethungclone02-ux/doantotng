import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  private createTransporter() {
    const host = process.env.MAIL_HOST || 'smtp.gmail.com';
    const port = Number(process.env.MAIL_PORT || 587);
    const user = (process.env.MAIL_USER || '').trim();
    const pass = (process.env.MAIL_PASS || '').replace(/\s+/g, '');

    return nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: user && pass ? { user, pass } : undefined,
    });
  }

  /**
   * Gửi email HTML tiếng Việt chứa mã OTP 6 số đặt lại mật khẩu
   */
  async sendPasswordResetOtpEmail(toEmail: string, fullName: string, otpCode: string): Promise<boolean> {
    const mailUser = process.env.MAIL_USER || '';
    const mailPass = process.env.MAIL_PASS || '';

    if (!mailUser || !mailPass) {
      this.logger.warn(
        `Chưa cấu hình MAIL_USER / MAIL_PASS trong backend/.env. Không thể gửi email tới ${toEmail}.`
      );
      return false;
    }

    const transporter = this.createTransporter();
    const safeName = fullName || 'bạn';

    const html = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #f8fafc; border-radius: 16px; border: 1px solid #e2e8f0;">
        <div style="text-align: center; margin-bottom: 20px;">
          <span style="display: inline-block; background: #059669; color: #ffffff; font-weight: 800; font-size: 16px; padding: 8px 18px; border-radius: 999px;">
            SmartMeal VN
          </span>
        </div>
        <div style="background: #ffffff; padding: 24px; border-radius: 12px; border: 1px solid #e2e8f0;">
          <h2 style="margin: 0 0 12px; color: #0f172a; font-size: 18px;">Xin chào ${safeName},</h2>
          <p style="margin: 0 0 16px; color: #475569; font-size: 14px; line-height: 1.6;">
            Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản <strong>SmartMeal VN</strong> của bạn. Vui lòng nhập mã xác thực OTP bên dưới:
          </p>
          <div style="text-align: center; margin: 22px 0;">
            <span style="display: inline-block; font-size: 32px; font-weight: 900; letter-spacing: 8px; color: #059669; background: #ecfdf5; border: 2px dashed #10b981; padding: 14px 26px; border-radius: 12px;">
              ${otpCode}
            </span>
          </div>
          <p style="margin: 0 0 8px; color: #b91c1c; font-size: 13px; font-weight: 600;">
            ⏱ Mã OTP có hiệu lực trong vòng 5 phút và chỉ sử dụng được 1 lần.
          </p>
          <p style="margin: 0; color: #64748b; font-size: 12px; line-height: 1.5;">
            Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email này. Tài khoản của bạn vẫn an toàn.
          </p>
        </div>
        <p style="text-align: center; color: #94a3b8; font-size: 11px; margin-top: 16px;">
          © 2026 SmartMeal VN • Hệ thống Dinh dưỡng &amp; Chi tiêu Thông minh
        </p>
      </div>
    `;

    try {
      await transporter.sendMail({
        from: `"SmartMeal VN" <${mailUser}>`,
        to: toEmail,
        subject: '[SmartMeal VN] Mã xác thực OTP đặt lại mật khẩu',
        html,
      });
      return true;
    } catch (err: any) {
      this.logger.error(`Lỗi gửi Gmail SMTP tới ${toEmail}: ${err?.message || err}`);
      return false;
    }
  }
}
