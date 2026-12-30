import {
    MatrixProductItem,
    MatrixUpdatePayload,
    UnderCostSummary,
} from '@/types/priceMatrix.type';
import { api } from './client';

export const priceMatrixApi = {
    // Mendapatkan katalog produk lengkap dengan harga custom customer
    async getByCustomerId(customerId: string): Promise<MatrixProductItem[]> {
        const res = await api.get<{
            success: boolean;
            data: MatrixProductItem[];
        }>(`/price-matrix/${customerId}`);
        return res.data.data;
    },

    // Lookup 1 harga spesifik customer & unit (dipakai di OrderFormPage)
    async lookup(
        customerId: string,
        productUnitId: string
    ): Promise<{ price: number | null }> {
        const res = await api.get<{
            success: boolean;
            data: { price: number | null };
        }>(`/price-matrix/lookup`, { params: { customerId, productUnitId } });
        return res.data.data;
    },

    // Ringkasan global harga tersimpan yang <= HPP terbaru
    async getUnderCostSummary(): Promise<UnderCostSummary> {
        const res = await api.get<{ success: boolean; data: UnderCostSummary }>(
            `/price-matrix/under-cost-summary`
        );
        return res.data.data;
    },

    // Simpan/update harga massal untuk customer ini
    async updateMatrix(
        customerId: string,
        payload: MatrixUpdatePayload
    ): Promise<void> {
        await api.put(`/price-matrix/${customerId}`, payload);
    },
};
