import { fetchApi } from './apiClient';
import { BudgetStatus } from '../types';

export interface BudgetTransactionData {
  TransactionId: number;
  TransactionDate: string;
  AmountVND: number;
  Category: string;
  StoreName: string;
  StoreCode: string;
  Notes?: string;
  OcrDetectedDetails?: string | null;
}

export interface BudgetSummaryResponse {
  success: boolean;
  data: BudgetStatus & { percentage: number };
}

export interface BudgetTransactionsResponse {
  success: boolean;
  data: BudgetTransactionData[];
}

export interface CreateManualTransactionPayload {
  userId?: number;
  amountVND: number;
  category?: string;
  storeName?: string;
  notes?: string;
  transactionDate?: string;
  foodItems?: Array<{
    cleanName: string;
    quantity: number;
    unit: string;
    price?: number;
    compartment?: 'CoolChiller' | 'Freezer' | 'DryPantry';
    estimatedExpiryDays?: number;
  }>;
}

export const budgetService = {
  // Lấy tổng quan ngân sách thực tế từ Database SQL Server (JWT xác thực)
  async getSummary(userId?: number): Promise<BudgetSummaryResponse> {
    return fetchApi<BudgetSummaryResponse>('/budget/summary');
  },

  // Lấy lịch sử chi tiêu từ Database SQL Server (JWT xác thực)
  async getTransactions(userId?: number): Promise<BudgetTransactionsResponse> {
    return fetchApi<BudgetTransactionsResponse>('/budget/transactions');
  },

  // Thêm giao dịch chi tiêu nhập tay thủ công
  async createTransaction(payload: CreateManualTransactionPayload) {
    return fetchApi<{ success: boolean; message: string; data: any }>('/budget/transactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
