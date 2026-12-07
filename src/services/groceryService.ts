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
  customStoreName?: string;
  compartment?: 'CoolChiller' | 'Freezer' | 'DryPantry';
  expiryDays?: number;
}

export interface CheckoutGroceryPayload {
  totalAmount: number;
  storeCode?: string;
  customStoreName?: string;
  notes?: string;
  items: CheckoutItemPayload[];
}

export interface OtherStorePriceInfo {
  storeId: number;
  storeCode: string;
  storeName: string;
  priceVND: number;
  unit: string;
  lastUpdated: string | null;
}

export interface MarketPriceBoardItem {
  ingredientId: number;
  ingredientCode: string;
  ingredientName: string;
  category: string;
  defaultUnit: string;
  displayUnit: string;
  averagePriceVND: number;
  priceBHX: number;
  updatedBHX: string | null;
  priceCho: number;
  updatedCho: string | null;
  priceWinMart: number;
  updatedWinMart: string | null;
  otherStores: OtherStorePriceInfo[];
  cheapestStoreCode: string;
  cheapestStoreName: string;
  cheapestPriceVND: number;
  latestUpdatedAt: string | null;
}

export interface CustomStoreOption {
  storeId: number;
  storeCode: string;
  storeName: string;
  storeType: string;
}

export interface UpsertMarketPricePayload {
  ingredientId?: number;
  ingredientName?: string;
  category?: string;
  unit?: string;
  quantity?: number;
  paidPriceVND: number;
  storeCodeOrName: string;
}

export interface SchedulePreviewRecipeInput {
  recipeId?: number;
  servings: number;
  dishName?: string;
  scheduledDate?: string;
  ingredients?: Array<{
    name: string;
    amount: number;
    unit: string;
  }>;
}

export interface ShoppingScheduleItem {
  scheduleItemId?: number;
  ingredientId?: number | null;
  ingredientName: string;
  category: string;
  unit: string;
  neededQuantityG: number;
  inPantryQuantityG: number;
  customQuantityG: number;
  unitPriceVND: number;
  estimatedCostVND: number;
  cheapestStoreCode?: string;
  isChecked: boolean;
}

export interface ShoppingScheduleRecord {
  scheduleId: number;
  scheduleTitle: string;
  startDate: string;
  endDate: string;
  totalEstimatedCost: number;
  status: 'PLANNED' | 'COMPLETED' | 'CANCELLED';
  completedAt?: string | null;
  createdAt: string;
  checkedItemsCount: number;
  selectedRecipes: any[];
  items: ShoppingScheduleItem[];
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
   * Lấy Bảng Giá Tham Khảo Thị Trường (3 nơi chính + các siêu thị/cửa hàng khác mà User quét OCR / tự cập nhật)
   */
  async getMarketPrices(search?: string, category?: string) {
    const q = new URLSearchParams();
    if (search) q.append('search', search);
    if (category && category !== 'ALL') q.append('category', category);
    return fetchApi<{
      success: boolean;
      data: {
        items: MarketPriceBoardItem[];
        customStores: CustomStoreOption[];
      };
    }>(`/grocery/market-prices?${q.toString()}`);
  },

  /**
   * Cập nhật giá thực tế vừa mua tại bất kỳ siêu thị / chợ / cửa hàng nào
   */
  async upsertMarketPrice(payload: UpsertMarketPricePayload) {
    return fetchApi<{
      success: boolean;
      message: string;
      data?: {
        ingredientId: number;
        ingredientName: string;
        storeId: number;
        storeCode: string;
        storeName: string;
        normalizedPriceVND: number;
        unit: string;
      };
    }>('/grocery/market-prices', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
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

  async previewSchedule(recipes: SchedulePreviewRecipeInput[]) {
    return fetchApi<{
      success: boolean;
      data: {
        items: ShoppingScheduleItem[];
        totalEstimatedCost: number;
      };
    }>('/grocery/schedules/preview', {
      method: 'POST',
      body: JSON.stringify({ recipes }),
    });
  },

  async saveSchedule(payload: {
    scheduleTitle: string;
    startDate: string;
    endDate: string;
    selectedRecipes: any[];
    totalEstimatedCost: number;
    items: ShoppingScheduleItem[];
  }) {
    return fetchApi<{
      success: boolean;
      message: string;
      data: { scheduleId: number };
    }>('/grocery/schedules', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getSchedules(params: {
    search?: string;
    status?: string;
    sortBy?: string;
    sortOrder?: 'ASC' | 'DESC';
    page?: number;
    pageSize?: string;
  }) {
    const q = new URLSearchParams();
    if (params.search) q.append('search', params.search);
    if (params.status && params.status !== 'ALL') q.append('status', params.status);
    if (params.sortBy) q.append('sortBy', params.sortBy);
    if (params.sortOrder) q.append('sortOrder', params.sortOrder);
    if (params.page) q.append('page', String(params.page));
    if (params.pageSize) q.append('pageSize', params.pageSize);

    return fetchApi<{
      success: boolean;
      data: ShoppingScheduleRecord[];
      pagination: {
        totalRecords: number;
        totalPages: number;
        currentPage: number;
        pageSize: string;
      };
    }>(`/grocery/schedules?${q.toString()}`);
  },

  async completeSchedule(scheduleId: number) {
    return fetchApi<{
      success: boolean;
      message: string;
      data?: {
        ScheduleId: number;
        PantryItemsAdded: number;
        TotalSpentVND: number;
        TransactionId?: number;
      };
    }>(`/grocery/schedules/${scheduleId}/complete`, {
      method: 'POST',
    });
  },
};
