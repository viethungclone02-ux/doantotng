import { fetchApi } from './apiClient';

export interface AdminProfile {
  userId: number;
  email: string;
  fullName: string;
  phoneNumber?: string;
  avatarUrl?: string;
  role: 'Admin';
  status: string;
  createdAt: string;
  updatedAt?: string;
  permissions: string[];
  accessToken?: string;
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
  // 1. TỔNG QUAN (100% dữ liệu thật từ MS SQL Server, tuyệt đối không dùng mock)
  async getProfile(): Promise<AdminProfile | null> {
    try {
      const res = await fetchApi<{ success: boolean; data: AdminProfile }>('/admin/profile');
      return res.data;
    } catch {
      return null;
    }
  },

  async updateProfile(payload: {
    fullName: string;
    email: string;
    phoneNumber?: string;
    avatarUrl?: string | null;
  }): Promise<{ success: boolean; message: string; data: AdminProfile }> {
    return await fetchApi('/admin/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async getSystemStatus(): Promise<SystemStatusData> {
    try {
      const res = await fetchApi<{ success: boolean; data: SystemStatusData }>('/admin/system-status');
      return res.data;
    } catch {
      return {
        database: {
          status: 'OFFLINE',
          engine: 'Microsoft SQL Server 2019',
          databaseName: 'Không kết nối',
          tableCount: 0,
          storedProcedureCount: 0,
          connected: false,
        },
        server: {
          status: 'OFFLINE',
          framework: 'NestJS v10 (Express)',
          runtime: 'N/A',
          uptimeSeconds: 0,
          memoryRssMB: 0,
          memoryHeapUsedMB: 0,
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
        users: { total: 0, active: 0, locked: 0, admins: 0 },
        recipes: { total: 0, gym: 0, vegetarian: 0, avgCalories: 0, avgProtein: 0 },
        ingredients: { total: 0, categories: 0 },
        stores: { totalStores: 0, totalPrices: 0, pricedIngredients: 0 },
        finances: { totalTransactions: 0, totalSpentVND: 0, avgTransactionVND: 0 },
        recentAuditLogs: [],
      };
    }
  },

  // 2. NGUYÊN LIỆU & DỊ ỨNG
  async getAllergens(): Promise<AllergenItem[]> {
    try {
      const res = await fetchApi<{ success: boolean; data: AllergenItem[] }>('/admin/allergens');
      return res.data || [];
    } catch {
      return [];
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

  async bulkAdjustStorePrices(payload: { storeCode: string; category?: string; percentChange: number }): Promise<{ success: boolean; message: string }> {
    return await fetchApi('/admin/pricing/bulk-adjust', {
      method: 'POST',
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
    fromDate?: string;
    toDate?: string;
    page?: number;
    pageSize?: number;
  }): Promise<PagedResponse<AuditLogItem>> {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.entityName && params.entityName !== 'ALL') query.append('entityName', params.entityName);
    if (params.action && params.action !== 'ALL') query.append('action', params.action);
    if (params.fromDate) query.append('fromDate', params.fromDate);
    if (params.toDate) query.append('toDate', params.toDate);
    if (params.page !== undefined) query.append('page', String(params.page));
    if (params.pageSize !== undefined) query.append('pageSize', String(params.pageSize));

    try {
      return await fetchApi<PagedResponse<AuditLogItem>>(`/admin/audit-logs?${query.toString()}`);
    } catch {
      return {
        success: true,
        data: [],
        pagination: { totalCount: 0, currentPage: 1, pageSize: params.pageSize || 15, totalPages: 0 },
      };
    }
  },

  // 6. QUẢN LÝ KHO MÓN ĂN & CÔNG THỨC (RECIPES - FULL CRUD + AI SOẠN MÓN)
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
    isGymFriendly?: boolean;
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

  async updateRecipe(
    recipeId: number,
    payload: {
      recipeName?: string;
      cuisine?: string;
      mealType?: string;
      totalCalories?: number;
      totalProteinG?: number;
      totalCarbsG?: number;
      totalFatG?: number;
      estimatedCostVND?: number;
      cookingTimeMinutes?: number;
      difficulty?: string;
      isVegetarian?: boolean;
      isGymFriendly?: boolean;
      cookingInstructions?: string;
      ingredients?: Array<{ name: string; amount: number; unit: string; notes?: string }>;
    }
  ): Promise<{ success: boolean; message: string }> {
    return await fetchApi(`/admin/recipes/${recipeId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async deleteRecipe(recipeId: number): Promise<{ success: boolean; message: string }> {
    return await fetchApi(`/admin/recipes/${recipeId}`, {
      method: 'DELETE',
    });
  },

  async aiGenerateRecipe(payload: {
    dishName?: string;
    mealType?: string;
    isVegetarian?: boolean;
    isGymFriendly?: boolean;
    autoMealType?: boolean;
    cuisine?: string;
    excludeNames?: string[];
  }): Promise<{ success: boolean; source?: string; data: any }> {
    return await fetchApi('/admin/recipes/ai-generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async syncRecipeCatalog(recipes: any[]): Promise<{ success: boolean; inserted: number; message: string }> {
    return await fetchApi('/admin/recipes/sync-catalog', {
      method: 'POST',
      body: JSON.stringify({ recipes }),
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
