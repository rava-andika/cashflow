export type TxType = 'expense' | 'income';

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: TxType;
  isDefault: boolean;
}

export interface Transaction {
  id: string;
  amount: number;
  type: TxType;
  categoryId: string | null;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  description: string;
  rawInput: string | null;
  date: string; // YYYY-MM-DD
  createdAt: string; // ISO
}

export interface Budget {
  monthYear: string; // YYYY-MM
  amountLimit: number;
}

export interface CategoryBudget {
  monthYear: string; // YYYY-MM
  categoryId: string;
  amountLimit: number;
}

export interface Recurring {
  id: string;
  description: string;
  amount: number;
  type: TxType;
  categoryId: string | null;
  dayOfMonth: number; // 1–28
  isActive: boolean;
}

export interface PeriodSummary {
  expense: number;
  income: number;
  count: number;
}

export interface DayPoint {
  date: string; // YYYY-MM-DD
  label: string;
  expense: number;
  income: number;
}

export interface CategoryTotal {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  total: number;
  share: number;
}

export interface NewTransaction {
  amount: number;
  type: TxType;
  categoryId: string;
  description: string;
  rawInput?: string | null;
  date: string;
}

export type TabId = 'home' | 'reports' | 'budget' | 'settings';
