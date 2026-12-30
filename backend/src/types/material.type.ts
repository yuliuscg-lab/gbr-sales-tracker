export interface CreateMaterialDTO {
    name: string;
    purchaseUnit: string;
    productionUnit: string;
    conversionQty?: number;
    lastBuyPrice?: number;
    lastBuyDate?: string | Date | null;
}

export interface UpdateMaterialDTO {
    name?: string;
    purchaseUnit?: string;
    productionUnit?: string;
    conversionQty?: number;
    lastBuyPrice?: number;
    lastBuyDate?: string | Date | null;
}

export interface BulkUpdateMaterialPriceItem {
    id: string;
    lastBuyPrice: number;
}
