export interface User {
  id: string;
  email: string;
  name: string;
}

export interface Wallet {
  id: string;
  name: string;
  type: 'cash' | 'bank' | 'ewallet' | 'other';
  initial_balance: number;
  color: string;
  is_archived: number;
  balance: number;
  created_at?: string;
}

export interface Category {
  id: string;
  name: string;
  type: 'income' | 'expense';
  icon: string;
  color: string;
}

export interface Transaction {
  id: string;
  wallet_id: string;
  to_wallet_id: string | null;
  category_id: string | null;
  type: 'income' | 'expense' | 'transfer';
  amount: number;
  description: string;
  tx_date: string;
  debt_payment_id: string | null;
  created_at: string;
  wallet_name: string;
  to_wallet_name: string | null;
  category_name: string | null;
  category_icon: string | null;
  category_color: string | null;
}

export interface Debt {
  id: string;
  direction: 'debt' | 'receivable';
  person_name: string;
  amount: number;
  paid_amount: number;
  due_date: string | null;
  note: string;
  status: 'unpaid' | 'partial' | 'paid';
  sort_order?: number;
  created_at: string;
}

export interface DebtPayment {
  id: string;
  debt_id: string;
  wallet_id: string | null;
  wallet_name: string | null;
  amount: number;
  paid_date: string;
  note: string;
  created_at: string;
}

export interface BudgetItem {
  id: string;
  category_id: string;
  month: string;
  amount: number;
  spent: number;
  category_name: string;
  category_icon: string;
  category_color: string;
}

export interface RecurringTransaction {
  id: string;
  wallet_id: string;
  category_id: string | null;
  type: 'income' | 'expense';
  amount: number;
  description: string;
  day_of_month: number;
  last_applied_month: string | null;
  wallet_name: string;
  category_name: string | null;
  category_icon: string | null;
}

export interface DashboardData {
  month: string;
  totalBalance: number;
  monthIncome: number;
  monthExpense: number;
  totalDebt: number;
  totalReceivable: number;
  wallets: Array<{ id: string; name: string; type: string; color: string; balance: number }>;
  dueSoon: Array<{
    id: string;
    direction: 'debt' | 'receivable';
    person_name: string;
    amount: number;
    paid_amount: number;
    due_date: string;
    status: string;
  }>;
  cashflowTrend: Array<{ month: string; income: number; expense: number }>;
  expenseByCategory: Array<{ name: string; color: string; total: number }>;
  recentTransactions: Array<{
    id: string;
    type: 'income' | 'expense' | 'transfer';
    amount: number;
    description: string;
    tx_date: string;
    wallet_name: string;
    to_wallet_name: string | null;
    category_name: string | null;
    category_icon: string | null;
  }>;
}
