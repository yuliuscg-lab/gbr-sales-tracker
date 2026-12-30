import { api } from './client';
import { ProductFormData } from '../validation/product.validation';
import { CostPriceAlertItem, Product } from '@/types/product.type';

export const productApi = {
    async getAll(search?: string): Promise<Product[]> {
        const res = await api.get<{ success: boolean; data: Product[] }>('/products', {
            params: search ? { search } : undefined,
        });
        return res.data.data;
    },

    async getById(id: string): Promise<Product> {
        const res = await api.get<{ success: boolean; data: Product }>(`/products/${id}`);
        return res.data.data;
    },

    async create(data: ProductFormData): Promise<Product> {
        const res = await api.post<{ success: boolean; data: Product }>('/products', data);
        return res.data.data;
    },

    async createMany(data: ProductFormData[]): Promise<Product[]> {
        const res = await api.post<{ success: boolean; data: Product[] }>('/products/mass-upload', {
            products: data,
        });
        return res.data.data;
    },

    async update(id: string, data: ProductFormData): Promise<Product> {
        const res = await api.put<{ success: boolean; data: Product }>(`/products/${id}`, data);
        return res.data.data;
    },

    async delete(id: string): Promise<{ success: boolean; message: string }> {
        const res = await api.delete<{ success: boolean; message: string }>(`/products/${id}`);
        return res.data;
    },

    async getCostAlerts(): Promise<CostPriceAlertItem[]> {
        const res = await api.get<{ success: boolean; data: CostPriceAlertItem[] }>('/products/cost-alerts');
        return res.data.data;
    },

    async dismissCostAlerts(): Promise<{ dismissed: boolean }> {
        const res = await api.post<{ success: boolean; data: { dismissed: boolean } }>(
            '/products/cost-alerts/dismiss'
        );
        return res.data.data;
    },
};