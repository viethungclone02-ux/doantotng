import { fetchApi } from './apiClient';

export interface UserAccount {
  userId: number;
  email: string;
  fullName: string;
  phoneNumber?: string;
  avatarUrl?: string;
  role: 'User' | 'Admin';
  status: 'Active' | 'Locked' | 'Suspended';
  hasCompletedOnboarding: boolean;
  accessToken?: string;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  data: UserAccount;
}

export interface LoginParams {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterParams {
  fullName: string;
  email: string;
  password: string;
  phoneNumber?: string;
}

export const authService = {
  /**
   * Gọi API đăng nhập xác thực mật khẩu đã băm (PBKDF2-SHA256) từ Backend & SQL Server
   */
  async login(params: LoginParams): Promise<AuthResponse> {
    try {
      const res = await fetchApi<AuthResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: params.email,
          password: params.password,
          rememberMe: params.rememberMe,
        }),
      });

      if (res.success && res.data?.accessToken) {
        try {
          localStorage.setItem('smartmeal_auth_token', res.data.accessToken);
        } catch {}
      }

      return res;
    } catch (err: any) {
      if (err?.message && err.message.includes('Failed to fetch')) {
        throw new Error('Không thể kết nối tới máy chủ xác thực. Vui lòng kiểm tra Backend API đang hoạt động.');
      }
      throw err;
    }
  },

  /**
   * Gọi API đăng ký tài khoản mới (mật khẩu được băm PBKDF2-SHA256 tại Backend trước khi lưu DB)
   */
  async register(params: RegisterParams): Promise<AuthResponse> {
    try {
      const res = await fetchApi<AuthResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: params.fullName,
          email: params.email,
          password: params.password,
          phoneNumber: params.phoneNumber,
        }),
      });

      if (res.success && res.data?.accessToken) {
        try {
          localStorage.setItem('smartmeal_auth_token', res.data.accessToken);
        } catch {}
      }

      return res;
    } catch (err: any) {
      if (err?.message && err.message.includes('Failed to fetch')) {
        throw new Error('Không thể kết nối tới máy chủ đăng ký. Vui lòng kiểm tra Backend API đang hoạt động.');
      }
      throw err;
    }
  },

  async forgotPassword(email: string): Promise<{ success: boolean; message: string }> {
    return fetchApi('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  async verifyOtp(email: string, otp: string): Promise<{ success: boolean; message: string }> {
    return fetchApi('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, otp }),
    });
  },

  async resetPassword(
    email: string,
    otp: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string }> {
    return fetchApi('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, otp, newPassword }),
    });
  },
};
