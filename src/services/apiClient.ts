// =========================================================================================
// API CLIENT CHO DỰ ÁN SMARTMEAL-VN
// KẾT NỐI VÀO BACKEND NESTJS TẠI http://localhost:5000/api
// TỰ ĐỘNG ĐÍNH KÈM BEARER TOKEN CỦA USER ĐANG ĐĂNG NHẬP (CÔ LẬP USERID 100%)
// =========================================================================================

// Ưu tiên đọc VITE_API_URL từ biến môi trường (Vercel / Production), fallback localhost khi chạy dev
export const API_BASE_URL = String((import.meta as any).env?.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');

/**
 * Lấy AccessToken hiện tại từ LocalStorage
 */
export function getAccessToken(): string | null {
  try {
    const directToken = localStorage.getItem('smartmeal_auth_token');
    if (directToken) return directToken;

    const userStr = localStorage.getItem('smartmeal_auth_user');
    if (userStr) {
      const user = JSON.parse(userStr);
      return user?.accessToken || null;
    }
  } catch {}
  return null;
}

export async function fetchApi<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const token = getAccessToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'bypass-tunnel-reminder': 'true',
    'ngrok-skip-browser-warning': 'true',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...(options?.headers as Record<string, string> || {}),
  };
  
  try {
    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      // Nếu token hết hạn hoặc 401 Unauthorized
      if (response.status === 401 && !endpoint.includes('/auth/login') && !endpoint.includes('/auth/register')) {
        console.warn(`[API Client] 401 Unauthorized tại ${endpoint}. Phiên làm việc đã hết hạn.`);
      }
      throw new Error(errorData.message || `HTTP Error ${response.status}: ${response.statusText}`);
    }

    return await response.json();
  } catch (error: any) {
    console.warn(`[API Client] Gọi thất bại tới ${endpoint}:`, error.message);
    throw error;
  }
}
