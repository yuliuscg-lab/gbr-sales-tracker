import { prisma } from '../config/prisma';
import {
    CreateMaterialDTO,
    UpdateMaterialDTO,
    BulkUpdateMaterialPriceItem,
} from '../types/material.type';
import { Prisma } from '@prisma/client';

export class MaterialRepository {
    async findMany(search?: string) {
        const where: Prisma.MaterialWhereInput = search
            ? {
                  name: { contains: search, mode: 'insensitive' },
              }
            : {};

        return prisma.material.findMany({
            where,
            orderBy: { name: 'asc' },
        });
    }

    async findById(id: string) {
        return prisma.material.findUnique({
            where: { id },
        });
    }

    async findByName(name: string) {
        return prisma.material.findFirst({
            where: { name: { equals: name, mode: 'insensitive' } },
        });
    }

    async create(data: CreateMaterialDTO) {
        const price =
            data.lastBuyPrice !== undefined ? Number(data.lastBuyPrice) : 0;
        const convQty =
            data.conversionQty !== undefined ? Number(data.conversionQty) : 1;

        return prisma.material.create({
            data: {
                name: data.name.trim(),
                purchaseUnit: data.purchaseUnit.trim(),
                productionUnit: data.productionUnit.trim(),
                conversionQty: convQty > 0 ? convQty : 1,
                lastBuyPrice: price,
                lastBuyDate: data.lastBuyDate
                    ? new Date(data.lastBuyDate)
                    : price > 0
                      ? new Date()
                      : null,
            },
        });
    }

    async update(
        id: string,
        data: UpdateMaterialDTO,
        tx?: Prisma.TransactionClient
    ) {
        const db = tx || prisma;
        const updateData: Prisma.MaterialUpdateInput = {};

        if (data.name !== undefined) updateData.name = data.name.trim();
        if (data.purchaseUnit !== undefined)
            updateData.purchaseUnit = data.purchaseUnit.trim();
        if (data.productionUnit !== undefined)
            updateData.productionUnit = data.productionUnit.trim();
        if (data.conversionQty !== undefined)
            updateData.conversionQty = Number(data.conversionQty);
        if (data.lastBuyPrice !== undefined) {
            updateData.lastBuyPrice = data.lastBuyPrice;
            updateData.lastBuyDate = data.lastBuyDate
                ? new Date(data.lastBuyDate)
                : new Date();
        }

        return db.material.update({
            where: { id },
            data: updateData,
        });
    }

    async bulkUpdatePrices(
        items: BulkUpdateMaterialPriceItem[],
        tx?: Prisma.TransactionClient
    ) {
        const db = tx || prisma;
        const now = new Date();
        const results = [];

        for (const item of items) {
            const updated = await db.material.update({
                where: { id: item.id },
                data: {
                    lastBuyPrice: item.lastBuyPrice,
                    lastBuyDate: now,
                },
            });
            results.push(updated);
        }

        return results;
    }

    async delete(id: string) {
        return prisma.material.delete({
            where: { id },
        });
    }
}

export const materialRepository = new MaterialRepository();
