import { fetchApi } from './apiClient';

export interface PantryItemData {
  PantryItemId: number;
  UserId: number;
  IngredientId: number;
  IngredientCode: string;
  IngredientName: string;
  Category: string;
  IsVegetarian: boolean;
  Compartment: 'CoolChiller' | 'Freezer' | 'DryPantry';
  CurrentQuantity: number;
  InitialQuantity: number;
  Unit: string;
  PurchaseDate: string;
  ExpiryDate: string;
  DaysRemaining: number;
  ExpiryStatus: 'Urgent' | 'Warning' | 'Safe';
  EstimatedValueVND: number;
}

export interface PantryApiResponse {
  success: boolean;
  data: {
    all: PantryItemData[];
    compartments: {
      chiller: PantryItemData[];
      freezer: PantryItemData[];
      dryPantry: PantryItemData[];
    };
    summary: {
      totalItems: number;
      expiringSoonCount: number;
      expiringSoonItems: PantryItemData[];
    };
  };
}

export const pantryService = {
  async getPantry(userId?: number, compartment?: string): Promise<PantryApiResponse> {
    const query = new URLSearchParams();
    if (compartment) query.append('compartment', compartment);

    const qs = query.toString();
    return fetchApi<PantryApiResponse>(`/pantry${qs ? `?${qs}` : ''}`);
  },

  async cookMealAndDeduct(userId?: number, planItemId?: number) {
    const pId = typeof userId === 'number' && planItemId === undefined ? userId : planItemId;
    return fetchApi<{ success: boolean; message: string }>('/pantry/cook-meal', {
      method: 'POST',
      body: JSON.stringify({ planItemId: pId }),
    });
  },

  async upsertItem(userIdOrItem: any, maybeItem?: any) {
    const item = maybeItem || userIdOrItem;
    return fetchApi<{ success: boolean; data: any }>('/pantry', {
      method: 'POST',
      body: JSON.stringify(item),
    });
  },

  /**
   * Chuyển ngăn lưu trữ (VD: Ngăn Mát lên Ngăn Đông Đá) & Gia hạn ngày bảo quản
   */
  async transferCompartment(
    pantryItemId: number | string,
    targetCompartment: 'CoolChiller' | 'Freezer' | 'DryPantry' = 'Freezer',
    extendDays: number = 14
  ) {
    return fetchApi<{ success: boolean; message: string; data?: any }>(`/pantry/${pantryItemId}/transfer`, {
      method: 'POST',
      body: JSON.stringify({ targetCompartment, extendDays }),
    });
  },

  /**
   * Đồng bộ hóa đơn quét OCR tự động:
   * - Lưu thực phẩm vào Tủ Lạnh Ảo theo từng ngăn
   * - Tự động cập nhật Bản Đồ Giá Thực Tế (Store_Prices)
   * - Ghi vào Sổ Lịch Sử Chi Tiêu Đi Chợ Tháng Đó
   */
  async syncReceipt(payload: {
    userId?: number;
    storeName: string;
    receiptCode?: string | null;
    transactionTitle?: string;
    transactionDate?: string;
    totalBillAmount: number;
    foodTotalAmount: number;
    householdTotalAmount: number;
    foodItems: Array<{
      cleanName: string;
      rawName?: string;
      category: 'FOOD';
      subCategory?: string;
      compartment?: 'CoolChiller' | 'Freezer' | 'DryPantry';
      quantity: number;
      unit: string;
      price: number;
      estimatedExpiryDays: number;
    }>;
    householdItems: Array<{
      cleanName: string;
      rawName?: string;
      category: 'HOUSEHOLD';
      subCategory?: string;
      quantity?: number;
      unit?: string;
      price: number;
    }>;
  }) {
    return fetchApi<{
      success: boolean;
      message: string;
      data?: {
        pantryItemsSaved: number;
        storePricesUpdated: number;
        transactionId: number;
        storeName: string;
        totalBillAmount: number;
      };
    }>('/pantry/sync-receipt', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
