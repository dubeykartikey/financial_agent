export interface User {
  id: string;
  email: string;
  name: string;
}

export const TransactionType = {
  INCOME: 'income',
  EXPENSE: 'expense',
} as const;

export type TransactionType = typeof TransactionType[keyof typeof TransactionType];

export const TransactionCategory = {
  FOOD: 'food',
  TRANSPORT: 'transport',
  ENTERTAINMENT: 'entertainment',
  SHOPPING: 'shopping',
  BILLS: 'bills',
  HEALTHCARE: 'healthcare',
  EDUCATION: 'education',
  SALARY: 'salary',
  INVESTMENT: 'investment',
  OTHER: 'other',
} as const;

export type TransactionCategory = typeof TransactionCategory[keyof typeof TransactionCategory];

export interface Transaction {
  id: string;
  amount: number;
  type: TransactionType;
  category: TransactionCategory;
  description: string;
  date: string;
  notes?: string;
  createdAt: string;
}

export interface Budget {
  id: string;
  category: TransactionCategory;
  amount: number;
  period: 'monthly' | 'weekly' | 'yearly';
  spent?: number;
  remaining?: number;
  percentage?: number;
}

export interface Stats {
  totalIncome: number;
  totalExpense: number;
  balance: number;
  categoryBreakdown: Record<string, number>;
  transactionCount: number;
}
