import { api } from './client';

export interface MaterialRecord {
    id: string;
    name: string;
    purchaseUnit: string;
    productionUnit: string;
    conversionQty: number;
    lastBuyPrice: number;
    lastBuyDate?: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface MaterialPayload {
    name: string;
    purchaseUnit: string;
    productionUnit: string;
    conversionQty: number;
    lastBuyPrice?: number;
    lastBuyDate?: string | null;
}

export interface BulkMaterialPriceItem {
    id: string;
    lastBuyPrice: number;
}

export const materialApi = {
    async getAll(search?: string): Promise<MaterialRecord[]> {
        const res = await api.get<{ success: boolean; data: MaterialRecord[] }>(
            '/materials',
            {
                params: search ? { search } : undefined,
            }
        );
        return res.data.data;
    },

    async create(payload: MaterialPayload): Promise<MaterialRecord> {
        const res = await api.post<{ success: boolean; data: MaterialRecord }>(
            '/materials',
            payload
        );
        return res.data.data;
    },

    async update(
        id: string,
        payload: Partial<MaterialPayload>
    ): Promise<MaterialRecord> {
        const res = await api.put<{ success: boolean; data: MaterialRecord }>(
            `/materials/${id}`,
            payload
        );
        return res.data.data;
    },

    async bulkUpdatePrices(
        items: BulkMaterialPriceItem[]
    ): Promise<MaterialRecord[]> {
        const res = await api.put<{ success: boolean; data: MaterialRecord[] }>(
            '/materials/bulk-prices',
            {
                items,
            }
        );
        return res.data.data;
    },

    async delete(id: string): Promise<void> {
        await api.delete(`/materials/${id}`);
    },
};
