
export interface ProductUnit {
    id: string;
    productId: string;
    unitName: string;
    conversionQty: number;
}

export interface ProductRecipeMaterial {
    id: string;
    name: string;
    purchaseUnit: string;
    productionUnit: string;
    conversionQty: number;
    lastBuyPrice: number;
}

export interface ProductRecipe {
    id: string;
    productId: string;
    materialId: string;
    quantity: number;
    unit: string;
    material?: ProductRecipeMaterial;
}

export interface CostPriceAlertItem {
    id: string;
    productId: string;
    oldCostPrice: number;
    newCostPrice: number;
    triggerMaterials: string;
    isDismissed: boolean;
    updatedAt: string;
    product: {
        id: string;
        code: string;
        name: string;
        baseUnit: string;
    };
}

export interface Product {
    id: string;
    code: string;
    name: string;
    baseUnit: string;
    isProductionItem:boolean;
    costPrice?: number;
    units: ProductUnit[];
    recipes?: ProductRecipe[];
    createdAt: string;
    updatedAt: string;
}