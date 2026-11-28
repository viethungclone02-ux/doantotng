import { fetchApi } from './apiClient';

export interface GroceryItemData {
  IngredientId: number;
  IngredientCode: string;
  IngredientName: string;
  Category: string;
  DefaultUnit: string;
  TotalNeeded: number;
  InPantry: number;
  ToBuyAmount: number;
  PriceBHX: number;
  PriceCho: number;
  PriceWinMart: number;
  PriceAverage: number;
  CostBHX: number;
  CostCho: number;
  CostWinMart: number;
  CheapestStoreCode: 'BHX' | 'CHO' | 'WIN';
  CheapestCost: number;
  LastUpdated: string;
}

export interface StoreGroupDetail {
  storeCode: string;
  storeName: string;
  items: GroceryItemData[];
  groupTotalCost: number;
}

export interface GroceryApiResponse {
  success: boolean;
  data: {
    items: GroceryItemData[];
    summary: {
      totalRequiredItems: number;
      deductedFromPantryCount: number;
      needToBuyCount: number;
      daysRange: number;
      totalCostPA1: number;
      totalCostBHX: number;
      totalCostWinMart: number;
      totalCostCho: number;
      savingsComparedToSingleStore: number;
    };
    groupedByCheapestStore: {
      bachHoaXanh: StoreGroupDetail;
      choDanSinh: StoreGroupDetail;
      winMart: StoreGroupDetail;
    };
  };
}

export interface CheckoutItemPayload {
  ingredientId: number;
  ingredientName?: string;
  quantity: number;
  unit: string;
  actualPrice?: number;
  storeCode?: string;
  compartment?: 'CoolChiller' | 'Freezer' | 'DryPantry';
  expiryDays?: number;
}

export interface CheckoutGroceryPayload {
  totalAmount: number;
  storeCode?: string;
  notes?: string;
  items: CheckoutItemPayload[];
}

export const groceryService = {
  /**
   * Lấy danh sách nguyên liệu và so sánh giá 3 nơi từ Stored Procedure sp_Get_Smart_Grocery_List
   */
  async getComparison(userId?: number, daysAhead: number = 3): Promise<GroceryApiResponse> {
    const query = new URLSearchParams();
    if (daysAhead) query.append('daysAhead', String(daysAhead));

    return fetchApi<GroceryApiResponse>(`/grocery/compare?${query.toString()}`);
  },

  /**
   * Chốt đơn đi chợ 1-Click: Ghi chi tiêu, cập nhật tủ lạnh và lưu giá mới
   */
  async checkout(payload: CheckoutGroceryPayload) {
    return fetchApi<{
      success: boolean;
      message: string;
      data?: {
        TransactionId: number;
        TotalAmountVND: number;
        ItemsCheckedOut: number;
        PantryItemsAdded: number;
        StorePricesUpdated: number;
      };
    }>('/grocery/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
