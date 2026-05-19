import { Timestamp } from "firebase/firestore";

export interface Transaction {
  id: string;
  userId: string;
  title: string;
  amount: number;
  category: string;
  type: 'income' | 'expense';
  date: Timestamp;
  createdAt: Timestamp;
}

export const CATEGORIES = [
  "Food",
  "Transport",
  "Rent",
  "Utilities",
  "Entertainment",
  "Health",
  "Shopping",
  "Salary",
  "Freelance",
  "Investment",
  "Other"
];

export const INCOME_CATEGORIES = ["Salary", "Freelance", "Investment", "Other"];
export const EXPENSE_CATEGORIES = ["Food", "Transport", "Rent", "Utilities", "Entertainment", "Health", "Shopping", "Other"];
