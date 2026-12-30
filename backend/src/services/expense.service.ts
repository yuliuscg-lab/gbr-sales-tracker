import { expenseRepository } from '../repositories/expense.repository';
import {
    CreateExpenseDTO,
    UpdateExpenseDTO,
    ExpenseFilterDTO,
} from '../types/expense.type';
import { AppError } from '../errors/AppError';
import { ExpenseType } from '@prisma/client';
import { materialRepository } from '../repositories/material.repository';
import { prisma } from '../config/prisma';
import { create } from 'domain';
import { recalculateProductsByMaterialIds } from '../utils/recipeCostCalculator';

export class ExpenseService {
    async getAllExpenses(filters?: ExpenseFilterDTO) {
        if (
            filters?.type &&
            !Object.values(ExpenseType).includes(filters.type)
        ) {
            throw new AppError(
                'Tipe pengeluaran tidak valid. Gunakan OPERATIONAL atau MATERIAL',
                400
            );
        }
        return expenseRepository.findMany(filters);
    }

    async getExpenseById(id: string) {
        const expense = await expenseRepository.findById(id);
        if (!expense) {
            throw new AppError('Data pengeluaran tidak ditemukan', 404);
        }
        return expense;
    }

    async createExpense(data: CreateExpenseDTO) {
        if (!data.expenseDate) {
            throw new AppError('Tanggal pengeluaran wajib diisi', 400);
        }

        if (data.category !== undefined && !data.category?.trim()) {
            throw new AppError('Kategori pengeluaran wajib diisi', 400);
        }

        const amount = Number(data.amount);
        if (isNaN(amount) || amount <= 0) {
            throw new AppError(
                'Nominal pengeluaran harus berupa angka lebih dari 0',
                400
            );
        }

        if (data.type && !Object.values(ExpenseType).includes(data.type)) {
            throw new AppError(
                'Tipe pengeluaran harus OPERATIONAL atau MATERIAL',
                400
            );
        }

        if (data.type === ExpenseType.MATERIAL && data.materialId) {
            const material = await materialRepository.findById(data.materialId);

            if (!material) {
                throw new AppError(
                    'Material yang dipilih tidak ditemukan',
                    404
                );
            }

            const buyQty =
                data.buyQty !== undefined && data.buyQty !== null
                    ? Number(data.buyQty)
                    : 1;
            if (isNaN(buyQty) || buyQty <= 0) {
                throw new AppError(
                    'Kuantitas beli material harus lebih dari 0',
                    400
                );
            }

            const calculatedUnitPrice = Math.round(amount / buyQty);

            return prisma.$transaction(async (tx) => {
                const createdExpense = await expenseRepository.create(
                    {
                        ...data,
                        type: data.type,
                        category: data.category?.trim(),
                        amount,
                        materialId: material.id,
                        buyQty,
                        unitPrice: calculatedUnitPrice,
                    } as any,
                    tx
                );

                await materialRepository.update(
                    material.id,
                    {
                        lastBuyPrice: calculatedUnitPrice,
                        lastBuyDate: data.expenseDate,
                    },
                    tx
                );

                await recalculateProductsByMaterialIds([material.id], tx);

                return createdExpense;
            });
        }

        return expenseRepository.create({
            ...data,
            type: data.type,
            category: data.category.trim(),
            amount,
            materialId: null,
            buyQty: null,
            unitPrice: null,
        } as any);
    }

    async updateExpense(id: string, data: UpdateExpenseDTO) {
        const existing = await expenseRepository.findById(id);
        if (!existing) {
            throw new AppError('Data pengeluaran tidak ditemukan', 404);
        }

        const effectiveType = data.type ?? existing.type;
        const effectiveAmount =
            data.amount !== undefined
                ? Number(data.amount)
                : Number(existing.amount);

        if (isNaN(effectiveAmount) || effectiveAmount <= 0) {
            throw new AppError(
                'Nominal pengeluaran harus lebih besar dari 0',
                400
            );
        }

        const effectiveMaterialId =
            effectiveType === ExpenseType.MATERIAL
                ? data.materialId !== undefined
                    ? data.materialId
                    : existing.materialId
                : null;

        if (effectiveType === ExpenseType.MATERIAL && effectiveMaterialId) {
            const material =
                await materialRepository.findById(effectiveMaterialId);
            if (!material) {
                throw new AppError(
                    'Material yang dipilih tidak ditemukan',
                    404
                );
            }

            const effectiveBuyQty =
                data.buyQty !== undefined && data.buyQty !== null
                    ? Number(data.buyQty)
                    : existing.buyQty
                      ? Number(existing.buyQty)
                      : 1;

            if (isNaN(effectiveBuyQty) || effectiveBuyQty <= 0) {
                throw new AppError(
                    'Kuantitas beli material harus lebih dari 0',
                    400
                );
            }

            const calculatedUnitPrice = Math.round(
                effectiveAmount / effectiveBuyQty
            );
            const effectiveDate = data.expenseDate ?? existing.expenseDate;

            return prisma.$transaction(async (tx) => {
                // 1. Update record Expense
                const updatedExpense = await expenseRepository.update(
                    id,
                    {
                        ...(data.expenseDate !== undefined && {
                            expenseDate: data.expenseDate,
                        }),
                        type: effectiveType,
                        ...(data.category !== undefined && {
                            category: data.category.trim(),
                        }),
                        amount: effectiveAmount,
                        ...(data.note !== undefined && { note: data.note }),
                        materialId: material.id,
                        buyQty: effectiveBuyQty,
                        unitPrice: calculatedUnitPrice,
                    } as any,
                    tx
                );

                // Otomatis update harga terakhir di master Material saat nominal/material diedit
                await materialRepository.update(
                    material.id,
                    {
                        lastBuyPrice: calculatedUnitPrice,
                        lastBuyDate: effectiveDate,
                    },
                    tx
                );

                await recalculateProductsByMaterialIds([material.id], tx);

                return updatedExpense;
            });
        }

        if (data.category !== undefined && !data.category.trim()) {
            throw new AppError('Kategori pengeluaran tidak boleh kosong', 400);
        }

        return expenseRepository.update(id, {
            ...(data.expenseDate !== undefined && {
                expenseDate: data.expenseDate,
            }),
            type: effectiveType,
            ...(data.category !== undefined && {
                category: data.category.trim(),
            }),
            amount: effectiveAmount,
            ...(data.note !== undefined && { note: data.note }),
            materialId: null,
            buyQty: null,
            unitPrice: null,
        } as any);
    }

    async deleteExpense(id: string) {
        const existing = await expenseRepository.findById(id);
        if (!existing) {
            throw new AppError('Data pengeluaran tidak ditemukan', 404);
        }

        await expenseRepository.delete(id);
    }
}

export const expenseService = new ExpenseService();
