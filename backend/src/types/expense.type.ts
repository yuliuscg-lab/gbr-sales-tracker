import { ExpenseType } from '@prisma/client';

export interface CreateExpenseDTO {
    expenseDate: string | Date;
    type?: ExpenseType;
    category: string;
    amount: number;
    note?: string | null;
    materialId?:string|null;
    buyQty?:number|null;
}

export interface UpdateExpenseDTO {
    expenseDate?: string | Date;
    type?: ExpenseType;
    category?: string;
    amount?: number;
    note?: string | null;
    materialId?:string|null;
    buyQty?:number|null;
}

export interface ExpenseFilterDTO {
    type?: ExpenseType;
    category?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
}
