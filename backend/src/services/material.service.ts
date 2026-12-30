import { prisma } from '../config/prisma';
import { materialRepository } from '../repositories/material.repository';
import {
    CreateMaterialDTO,
    UpdateMaterialDTO,
    BulkUpdateMaterialPriceItem,
} from '../types/material.type';
import { AppError } from '../errors/AppError';
import { recalculateProductsByMaterialIds } from '../utils/recipeCostCalculator';

export class MaterialService {
    async getAllMaterials(search?: string) {
        return materialRepository.findMany(search);
    }

    async getMaterialById(id: string) {
        const material = await materialRepository.findById(id);
        if (!material) {
            throw new AppError('Material tidak ditemukan', 404);
        }
        return material;
    }

    async createMaterial(data: CreateMaterialDTO) {
        const trimmedName = data.name?.trim();
        const trimmedPurchaseUnit = data.purchaseUnit?.trim();
        const trimmedProductionUnit = data.productionUnit?.trim();

        if (!trimmedName) throw new AppError('Nama material wajib diisi', 400);
        if (!trimmedPurchaseUnit)
            throw new AppError('Satuan beli wajib diisi', 400);
        if (!trimmedProductionUnit)
            throw new AppError('Satuan produksi wajib diisi', 400);

        const conversionQty =
            data.conversionQty !== undefined ? Number(data.conversionQty) : 1;
        if (isNaN(conversionQty) || conversionQty <= 0) {
            throw new AppError(
                'Konversi isi per satuan beli harus lebih dari 0',
                400
            );
        }

        const price =
            data.lastBuyPrice !== undefined ? Number(data.lastBuyPrice) : 0;
        if (isNaN(price) || price < 0) {
            throw new AppError('Harga beli tidak boleh negatif', 400);
        }

        const existing = await materialRepository.findByName(trimmedName);
        if (existing) {
            throw new AppError('Nama material sudah terdaftar', 409);
        }

        return materialRepository.create({
            name: trimmedName,
            purchaseUnit: trimmedPurchaseUnit,
            productionUnit: trimmedProductionUnit,
            conversionQty,
            lastBuyPrice: price,
            lastBuyDate: data.lastBuyDate,
        });
    }

    async updateMaterial(id: string, data: UpdateMaterialDTO) {
        const current = await materialRepository.findById(id);
        if (!current) {
            throw new AppError('Material tidak ditemukan', 404);
        }

        const updatePayload: UpdateMaterialDTO = {};

        if (data.name !== undefined) {
            const trimmedName = data.name.trim();
            if (!trimmedName)
                throw new AppError('Nama material tidak boleh kosong', 400);
            const existing = await materialRepository.findByName(trimmedName);
            if (existing && existing.id !== id) {
                throw new AppError(
                    'Nama material sudah digunakan oleh item lain',
                    409
                );
            }
            updatePayload.name = trimmedName;
        }

        if (data.purchaseUnit !== undefined) {
            const trimmed = data.purchaseUnit.trim();
            if (!trimmed)
                throw new AppError('Satuan beli tidak boleh kosong', 400);
            updatePayload.purchaseUnit = trimmed;
        }

        if (data.productionUnit !== undefined) {
            const trimmed = data.productionUnit.trim();
            if (!trimmed)
                throw new AppError('Satuan produksi tidak boleh kosong', 400);
            updatePayload.productionUnit = trimmed;
        }

        if (data.conversionQty !== undefined) {
            const conv = Number(data.conversionQty);
            if (isNaN(conv) || conv <= 0) {
                throw new AppError(
                    'Konversi isi per satuan beli harus lebih dari 0',
                    400
                );
            }
            updatePayload.conversionQty = conv;
        }

        if (data.lastBuyPrice !== undefined) {
            const price = Number(data.lastBuyPrice);
            if (isNaN(price) || price < 0) {
                throw new AppError('Harga beli tidak boleh negatif', 400);
            }
            updatePayload.lastBuyPrice = price;
            updatePayload.lastBuyDate = data.lastBuyDate;
        }

        const shouldRecalculate =
            updatePayload.lastBuyPrice !== undefined ||
            updatePayload.conversionQty !== undefined ||
            updatePayload.productionUnit !== undefined;

        return prisma.$transaction(async (tx) => {
            const updated = await materialRepository.update(
                id,
                updatePayload,
                tx
            );
            if (shouldRecalculate) {
                await recalculateProductsByMaterialIds([id], tx);
            }
            return updated;
        });
    }

    async bulkUpdatePrices(items: BulkUpdateMaterialPriceItem[]) {
        if (!Array.isArray(items) || items.length === 0) {
            throw new AppError('Tidak ada item harga yang dikirim', 400);
        }

        const sanitized = items.map((item) => {
            const price = Number(item.lastBuyPrice);
            if (!item.id || isNaN(price) || price < 0) {
                throw new AppError('Data harga material tidak valid', 400);
            }
            return { id: item.id, lastBuyPrice: price };
        });

        return prisma.$transaction(async (tx) => {
            const updated = await materialRepository.bulkUpdatePrices(
                sanitized,
                tx
            );
            await recalculateProductsByMaterialIds(
                sanitized.map((i) => i.id),
                tx
            );
            return updated;
        });
    }

    async deleteMaterial(id: string) {
        const current = await materialRepository.findById(id);
        if (!current) {
            throw new AppError('Material tidak ditemukan', 404);
        }

        try {
            await materialRepository.delete(id);
        } catch (err: any) {
            if (err?.code === 'P2003') {
                throw new AppError(
                    'Material tidak dapat dihapus karena masih digunakan pada resep produk',
                    400
                );
            }
            throw err;
        }
    }
}

export const materialService = new MaterialService();
