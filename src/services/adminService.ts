import { fetchApi } from './apiClient';

export interface AdminProfile {
  userId: number;
  email: string;
  fullName: string;
  phoneNumber?: string;
  role: 'Admin';
  status: string;
  createdAt: string;
  permissions: string[];
}

export interface SystemStatusData {
  database: {
    status: 'ONLINE' | 'OFFLINE';
    engine: string;
    databaseName: string;
    tableCount: number;
    storedProcedureCount: number;
    connected: boolean;
  };
  server: {
    status: 'ONLINE' | 'DEGRADED' | 'OFFLINE';
    framework: string;
    runtime: string;
    uptimeSeconds: number;
    memoryRssMB: number;
    memoryHeapUsedMB: number;
    timestamp: string;
  };
  security: {
    rbacEnabled: boolean;
    jwtAlgorithm: string;
    rateLimitEnabled: boolean;
  };
}

export interface AdminOverviewStats {
  users: {
    total: number;
    active: number;
    locked: number;
    admins: number;
  };
  recipes: {
    total: number;
    gym: number;
    vegetarian: number;
    avgCalories: number;
    avgProtein: number;
  };
  ingredients: {
    total: number;
    categories: number;
  };
  stores: {
    totalStores: number;
    totalPrices: number;
    pricedIngredients: number;
  };
  finances: {
    totalTransactions: number;
    totalSpentVND: number;
    avgTransactionVND: number;
  };
  recentAuditLogs: Array<{
    id: number;
    userId: number;
    userFullName: string;
    email: string;
    action: string;
    entityName: string;
    entityId?: string;
    ipAddress?: string;
    loggedAt: string;
  }>;
}

export interface AllergenItem {
  AllergenId: number;
  AllergenCode: string;
  AllergenName: string;
  Description?: string;
  IsActive: boolean;
}

export interface AdminIngredientItem {
  IngredientId: number;
  IngredientCode: string;
  IngredientName: string;
  Category: string;
  DefaultUnit: string;
  CaloriesPer100g: number;
  ProteinPer100g: number;
  CarbsPer100g: number;
  FatPer100g: number;
  AveragePriceVND: number;
  IsVegetarian: boolean;
  AllergenId?: number | null;
  AllergenName?: string | null;
  AllergenCode?: string | null;
  CreatedAt: string;
  TotalCount?: number;
}

export interface PriceMatrixItem {
  IngredientId: number;
  IngredientCode: string;
  IngredientName: string;
  Category: string;
  DefaultUnit: string;
  AveragePriceVND: number;
  PriceBHX: number;
  UpdatedBHX?: string;
  PriceCho: number;
  UpdatedCho?: string;
  PriceWinMart: number;
  UpdatedWinMart?: string;
}

export interface ReceiptQueueItem {
  TransactionId: number;
  UserId: number;
  UserFullName: string;
  UserEmail: string;
  TransactionDate: string;
  AmountVND: number;
  ReceiptImageUrl?: string;
  OcrDetectedDetails?: string;
  Notes?: string;
  ApprovalStatus?: 'Pending' | 'Approved' | 'Rejected';
  StoreName?: string;
  StoreCode?: string;
}

export interface AllergenSubstitutionItem {
  SubstitutionId: number;
  AllergenId: number;
  AllergenCode: string;
  AllergenName: string;
  OriginalIngredientName: string;
  SubstituteIngredientName: string;
  NutritionComparison?: string;
  IsActive: boolean;
  CreatedAt: string;
}

export interface OcrDictionaryItem {
  DictId: number;
  RawKeyword: string;
  CleanIngredientName: string;
  DefaultCategory: string;
  DefaultStorageZone: 'CHILLER' | 'FREEZER' | 'PANTRY' | 'NONE';
  DefaultUnit: string;
  DefaultExpiryDays: number;
  StoreChain?: string;
  CreatedAt: string;
}

export interface AiConfigItem {
  ConfigId: number;
  FeatureCode: 'CHAT_ASSISTANT' | 'ZERO_WASTE_CHEF' | 'RECEIPT_OCR';
  FeatureName: string;
  ModelName: string;
  Temperature: number;
  DailyQuotaPerUser: number;
  StrictAllergenGuard: boolean;
  SystemPromptTemplate: string;
  IsEnabled: boolean;
  UpdatedAt: string;
}

export interface AiUsageLogItem {
  AiLogId: number;
  UserId?: number;
  UserFullName: string;
  UserEmail: string;
  FeatureCode: string;
  PromptSummary: string;
  TokensUsed: number;
  ResponseTimeMs: number;
  SafetyBlocked: boolean;
  Status: string;
  CreatedAt: string;
}

export interface SystemNotificationItem {
  NotificationId: number;
  Title: string;
  Content: string;
  NotificationType: 'PRICE_ALERT' | 'VEGETARIAN_REMINDER' | 'NUTRITION_TIP' | 'SYSTEM';
  TargetAudience: 'ALL' | 'USER' | 'ADMIN';
  PriorityLevel: 'NORMAL' | 'HIGH' | 'URGENT';
  IsActive: boolean;
  CreatedAt: string;
}

export interface SystemConfigItem {
  ConfigKey: string;
  ConfigName: string;
  ConfigValue: string;
  ConfigGroup: string;
  UnitLabel?: string;
  Description?: string;
  UpdatedAt?: string;
}

export interface AdminUserItem {
  UserId: number;
  Email: string;
  FullName: string;
  PhoneNumber?: string;
  Role: 'User' | 'Admin';
  Status: 'Active' | 'Locked' | 'Suspended';
  CreatedAt: string;
  Gender?: string;
  Age?: number;
  HeightCm?: number;
  WeightKg?: number;
  ActivityLevel?: string;
  Goal?: string;
  TargetCalories?: number;
  TargetProteinG?: number;
  TargetCarbsG?: number;
  TargetFatG?: number;
  WeeklyBudgetVND?: number;
  AllergiesList?: string;
  AutoLunarVegetarian?: boolean;
  VegetarianSchedule?: string;
  DislikedIngredients?: string;
  GymVegetarianType?: string;
  TotalCount?: number;
}

export interface AuditLogItem {
  LogId: number;
  UserId?: number;
  UserFullName: string;
  UserEmail: string;
  Action: string;
  EntityName: string;
  EntityId?: string;
  OldValues?: string;
  NewValues?: string;
  IpAddress?: string;
  LoggedAt: string;
  TotalCount?: number;
}

export interface PagedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    totalCount: number;
    currentPage: number;
    pageSize: number;
    totalPages: number;
  };
}

export const adminService = {
  // 1. TỔNG QUAN
  async getProfile(): Promise<AdminProfile> {
    try {
      const res = await fetchApi<{ success: boolean; data: AdminProfile }>('/admin/profile');
      return res.data;
    } catch {
      return {
        userId: 2,
        email: 'admin@smartmeal.vn',
        fullName: 'Quản Trị Viên SmartMeal',
        phoneNumber: '0988888888',
        role: 'Admin',
        status: 'Active',
        createdAt: '2026-11-15T00:00:00Z',
        permissions: ['DASHBOARD_VIEW', 'RECIPES_MANAGE', 'INGREDIENTS_MANAGE', 'PRICING_MANAGE', 'USERS_MANAGE', 'AUDIT_LOGS_VIEW'],
      };
    }
  },

  async getSystemStatus(): Promise<SystemStatusData> {
    try {
      const res = await fetchApi<{ success: boolean; data: SystemStatusData }>('/admin/system-status');
      return res.data;
    } catch {
      return {
        database: {
          status: 'ONLINE',
          engine: 'Microsoft SQL Server 2019',
          databaseName: 'SmartMealVN',
          tableCount: 10,
          storedProcedureCount: 12,
          connected: true,
        },
        server: {
          status: 'ONLINE',
          framework: 'NestJS v10 (Express)',
          runtime: 'Node.js v20+',
          uptimeSeconds: 3600,
          memoryRssMB: 84,
          memoryHeapUsedMB: 48,
          timestamp: new Date().toISOString(),
        },
        security: {
          rbacEnabled: true,
          jwtAlgorithm: 'HS256',
          rateLimitEnabled: true,
        },
      };
    }
  },

  async getOverview(): Promise<AdminOverviewStats> {
    try {
      const res = await fetchApi<{ success: boolean; data: AdminOverviewStats }>('/admin/overview');
      return res.data;
    } catch {
      return {
        users: { total: 5, active: 5, locked: 0, admins: 1 },
        recipes: { total: 32, gym: 24, vegetarian: 12, avgCalories: 485, avgProtein: 38 },
        ingredients: { total: 48, categories: 6 },
        stores: { totalStores: 3, totalPrices: 144, pricedIngredients: 48 },
        finances: { totalTransactions: 15, totalSpentVND: 2450000, avgTransactionVND: 163333 },
        recentAuditLogs: [
          {
            id: 1,
            userId: 2,
            userFullName: 'Quản Trị Viên SmartMeal',
            email: 'admin@smartmeal.vn',
            action: 'LOGIN_SUCCESS',
            entityName: 'Users',
            entityId: '2',
            ipAddress: '127.0.0.1',
            loggedAt: new Date().toISOString(),
          },
        ],
      };
    }
  },

  // 2. NGUYÊN LIỆU & DỊ ỨNG
  async getAllergens(): Promise<AllergenItem[]> {
    try {
      const res = await fetchApi<{ success: boolean; data: AllergenItem[] }>('/admin/allergens');
      return res.data;
    } catch {
      return [
        { AllergenId: 1, AllergenCode: 'ALL_TOM', AllergenName: 'Tôm & Giáp xác', IsActive: true },
        { AllergenId: 2, AllergenCode: 'ALL_DAU_PHONG', AllergenName: 'Đậu phộng', IsActive: true },
        { AllergenId: 3, AllergenCode: 'ALL_TRUNG', AllergenName: 'Trứng gà/vịt', IsActive: true },
        { AllergenId: 4, AllergenCode: 'ALL_SUA', AllergenName: 'Sữa & Lactose', IsActive: true },
        { AllergenId: 5, AllergenCode: 'ALL_DAU_NANH', AllergenName: 'Đậu nành (Soy)', IsActive: true },
        { AllergenId: 6, AllergenCode: 'ALL_LUA_MI', AllergenName: 'Lúa mì (Gluten)', IsActive: true },
        { AllergenId: 7, AllergenCode: 'ALL_CA', AllergenName: 'Hải sản cá biển', IsActive: true },
      ];
    }
  },

  async getIngredients(params: {
    search?: string;
    category?: string;
    allergenId?: number;
    isVegetarian?: boolean;
    page?: number;
    pageSize?: number;
    sortBy?: string;
    sortDir?: string;
  }): Promise<PagedResponse<AdminIngredientItem>> {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.category && params.category !== 'ALL') query.append('category', params.category);
    if (params.allergenId) query.append('allergenId', String(params.allergenId));
    if (params.isVegetarian !== undefined) query.append('isVegetarian', String(params.isVegetarian));
    if (params.page) query.append('page', String(params.page));
    if (params.pageSize) query.append('pageSize', String(params.pageSize));
    if (params.sortBy) query.append('sortBy', params.sortBy);
    if (params.sortDir) query.append('sortDir', params.sortDir);

    try {
      return await fetchApi<PagedResponse<AdminIngredientItem>>(`/admin/ingredients?${query.toString()}`);
    } catch {
      return {
        success: true,
        data: [],
        pagination: { totalCount: 0, currentPage: 1, pageSize: 10, totalPages: 0 },
      };
    }
  },

  async upsertIngredient(data: any): Promise<{ success: boolean; message: string }> {
    if (data.ingredientId) {
      return await fetchApi(`/admin/ingredients/${data.ingredientId}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    } else {
      return await fetchApi('/admin/ingredients', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    }
  },

  async deleteIngredient(id: number): Promise<{ success: boolean; message: string }> {
    return await fetchApi(`/admin/ingredients/${id}`, {
      method: 'DELETE',
    });
  },

  // 3. BẢNG GIÁ SIÊU THỊ & DUYỆT GIÁ OCR
  async getStorePricesMatrix(search?: string, category?: string): Promise<PriceMatrixItem[]> {
    const query = new URLSearchParams();
    if (search) query.append('search', search);
    if (category && category !== 'ALL') query.append('category', category);

    try {
      const res = await fetchApi<{ success: boolean; data: PriceMatrixItem[] }>(`/admin/pricing/matrix?${query.toString()}`);
      return res.data;
    } catch {
      return [];
    }
  },

  async updateStorePrice(payload: { ingredientId: number; storeCode: string; newPrice: number }): Promise<{ success: boolean; message: string }> {
    return await fetchApi('/admin/pricing', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async getReceiptQueue(): Promise<ReceiptQueueItem[]> {
    try {
      const res = await fetchApi<{ success: boolean; data: ReceiptQueueItem[] }>('/admin/pricing/receipt-queue');
      return res.data;
    } catch {
      return [];
    }
  },

  // 4. QUẢN TRỊ NGƯỜI DÙNG & PHÂN QUYỀN RBAC
  async getUsers(params: {
    search?: string;
    role?: string;
    status?: string;
    sortBy?: string;
    sortOrder?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PagedResponse<AdminUserItem>> {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.role && params.role !== 'ALL') query.append('role', params.role);
    if (params.status && params.status !== 'ALL') query.append('status', params.status);
    if (params.sortBy) query.append('sortBy', params.sortBy);
    if (params.sortOrder) query.append('sortOrder', params.sortOrder);
    if (params.page !== undefined) query.append('page', String(params.page));
    if (params.pageSize !== undefined) query.append('pageSize', String(params.pageSize));

    try {
      return await fetchApi<PagedResponse<AdminUserItem>>(`/admin/users?${query.toString()}`);
    } catch {
      return {
        success: true,
        data: [],
        pagination: { totalCount: 0, currentPage: 1, pageSize: 10, totalPages: 0 },
      };
    }
  },

  async createUser(payload: {
    fullName: string;
    email: string;
    phoneNumber?: string;
    password?: string;
    role?: 'Admin' | 'User';
  }): Promise<{ success: boolean; message: string; data?: any }> {
    return await fetchApi('/admin/users/create', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateUserStatus(userId: number, newStatus: string, reason?: string): Promise<{ success: boolean; message: string }> {
    return await fetchApi(`/admin/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: newStatus, reason }),
    });
  },

  async updateUserRole(userId: number, newRole: 'User' | 'Admin', reason?: string): Promise<{ success: boolean; message: string }> {
    return await fetchApi(`/admin/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role: newRole, reason }),
    });
  },

  async resetUserPassword(userId: number, newPassword?: string, reason?: string): Promise<{ success: boolean; message: string; tempPassword?: string }> {
    return await fetchApi(`/admin/users/${userId}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword, reason }),
    });
  },

  // 5. NHẬT KÝ KIỂM TOÁN (AUDIT LOGS)
  async getAuditLogs(params: {
    search?: string;
    entityName?: string;
    action?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PagedResponse<AuditLogItem>> {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.entityName && params.entityName !== 'ALL') query.append('entityName', params.entityName);
    if (params.action && params.action !== 'ALL') query.append('action', params.action);
    if (params.page) query.append('page', String(params.page));
    if (params.pageSize) query.append('pageSize', String(params.pageSize));

    try {
      return await fetchApi<PagedResponse<AuditLogItem>>(`/admin/audit-logs?${query.toString()}`);
    } catch {
      return {
        success: true,
        data: [],
        pagination: { totalCount: 0, currentPage: 1, pageSize: 15, totalPages: 0 },
      };
    }
  },

  // 6. QUẢN LÝ KHO MÓN ĂN & CÔNG THỨC (RECIPES)
  async createRecipe(payload: {
    recipeName: string;
    recipeCode?: string;
    cuisine: string;
    mealType: string;
    totalCalories: number;
    totalProteinG: number;
    totalCarbsG?: number;
    totalFatG?: number;
    estimatedCostVND: number;
    cookingTimeMinutes?: number;
    difficulty?: string;
    isVegetarian?: boolean;
    cookingInstructions: string;
    ingredients?: Array<{
      name: string;
      amount: number;
      unit: string;
      notes?: string;
    }>;
  }): Promise<{ success: boolean; message: string; data?: any }> {
    return await fetchApi('/admin/recipes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // 7. QUẢN LÝ NHÃN DỊ ỨNG & QUY TẮC ĐỔI NGUYÊN LIỆU THAY THẾ
  async upsertAllergen(payload: {
    allergenId?: number;
    allergenCode: string;
    allergenName: string;
    description?: string;
  }): Promise<{ success: boolean; message: string; data?: any }> {
    return await fetchApi('/admin/allergens', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteAllergen(id: number): Promise<{ success: boolean; message: string }> {
    return await fetchApi(`/admin/allergens/${id}`, {
      method: 'DELETE',
    });
  },

  async getAllergenSubstitutions(): Promise<AllergenSubstitutionItem[]> {
    try {
      const res = await fetchApi<{ success: boolean; data: AllergenSubstitutionItem[] }>('/admin/allergen-substitutions');
      return res.data || [];
    } catch {
      return [];
    }
  },

  async upsertAllergenSubstitution(payload: {
    substitutionId?: number;
    allergenId: number;
    originalIngredientName: string;
    substituteIngredientName: string;
    nutritionComparison?: string;
  }): Promise<{ success: boolean; message: string }> {
    return await fetchApi('/admin/allergen-substitutions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteAllergenSubstitution(id: number): Promise<{ success: boolean; message: string }> {
    return await fetchApi(`/admin/allergen-substitutions/${id}`, {
      method: 'DELETE',
    });
  },

  // 8. DUYỆT HÓA ĐƠN OCR & TỪ ĐIỂN VIẾT TẮT SIÊU THỊ
  async reviewReceiptQueue(
    transactionId: number,
    payload: {
      decision: 'Approved' | 'Rejected';
      ingredientId?: number;
      storeCode?: string;
      newPrice?: number;
    }
  ): Promise<{ success: boolean; message: string }> {
    return await fetchApi(`/admin/pricing/receipt-queue/${transactionId}/review`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getOcrDictionary(): Promise<OcrDictionaryItem[]> {
    try {
      const res = await fetchApi<{ success: boolean; data: OcrDictionaryItem[] }>('/admin/pricing/ocr-dictionary');
      return res.data || [];
    } catch {
      return [];
    }
  },

  async addOcrDictionary(payload: {
    rawKeyword: string;
    cleanIngredientName: string;
    defaultCategory?: string;
    defaultStorageZone?: string;
    defaultUnit?: string;
    defaultExpiryDays?: number;
    storeChain?: string;
  }): Promise<{ success: boolean; message: string }> {
    return await fetchApi('/admin/pricing/ocr-dictionary', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteOcrDictionary(id: number): Promise<{ success: boolean; message: string }> {
    return await fetchApi(`/admin/pricing/ocr-dictionary/${id}`, {
      method: 'DELETE',
    });
  },

  // 9. GIÁM SÁT & CẤU HÌNH TRỢ LÝ AI (AI GOVERNANCE CENTER)
  async getAiGovernanceData(): Promise<{
    configs: AiConfigItem[];
    logs: AiUsageLogItem[];
    stats: {
      totalCalls: number;
      totalTokens: number;
      avgResponseMs: number;
      safetySwaps: number;
    };
  }> {
    try {
      const res = await fetchApi<{
        success: boolean;
        data: {
          configs: AiConfigItem[];
          logs: AiUsageLogItem[];
          stats: {
            totalCalls: number;
            totalTokens: number;
            avgResponseMs: number;
            safetySwaps: number;
          };
        };
      }>('/admin/ai-governance');
      return res.data;
    } catch {
      return {
        configs: [],
        logs: [],
        stats: { totalCalls: 0, totalTokens: 0, avgResponseMs: 820, safetySwaps: 0 },
      };
    }
  },

  async updateAiConfig(payload: {
    featureCode: string;
    modelName: string;
    temperature: number;
    dailyQuotaPerUser: number;
    strictAllergenGuard: boolean;
    systemPromptTemplate: string;
    isEnabled: boolean;
  }): Promise<{ success: boolean; message: string }> {
    return await fetchApi('/admin/ai-governance/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  // 10. TRUNG TÂM THÔNG BÁO & CẤU HÌNH THAM SỐ HỆ THỐNG
  async getNotificationsAndConfigs(): Promise<{
    notifications: SystemNotificationItem[];
    configs: SystemConfigItem[];
  }> {
    try {
      const res = await fetchApi<{
        success: boolean;
        data: {
          notifications: SystemNotificationItem[];
          configs: SystemConfigItem[];
        };
      }>('/admin/notifications-configs');
      return res.data;
    } catch {
      return { notifications: [], configs: [] };
    }
  },

  async createNotification(payload: {
    title: string;
    content: string;
    notificationType?: string;
    targetAudience?: string;
    priorityLevel?: string;
  }): Promise<{ success: boolean; message: string }> {
    return await fetchApi('/admin/notifications', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async toggleNotification(id: number, isActive: boolean): Promise<{ success: boolean; message: string }> {
    return await fetchApi(`/admin/notifications/${id}/toggle`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
  },

  async deleteNotification(id: number): Promise<{ success: boolean; message: string }> {
    return await fetchApi(`/admin/notifications/${id}`, {
      method: 'DELETE',
    });
  },

  async updateSystemConfig(payload: {
    configKey: string;
    configValue: string;
  }): Promise<{ success: boolean; message: string }> {
    return await fetchApi('/admin/system-configs', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  // API dùng cho Chuông thông báo User Portal
  async getPublicNotificationsAndConfigs(): Promise<{
    notifications: SystemNotificationItem[];
    configs: SystemConfigItem[];
  }> {
    try {
      const res = await fetchApi<{
        success: boolean;
        data: {
          notifications: SystemNotificationItem[];
          configs: SystemConfigItem[];
        };
      }>('/user/notifications');
      return res.data;
    } catch {
      return { notifications: [], configs: [] };
    }
  },
};
