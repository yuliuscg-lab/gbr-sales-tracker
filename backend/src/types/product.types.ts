
export interface CreateProductUnitDTO {
    unitName: string;
    conversionQty: number;
}

export interface UpdateProductUnitDTO {
    unitName?: string;
    conversionQty?: number;
}


export interface CreateProductDTO {
    code: string;
    name: string;
    baseUnit: string;
    isProductionItem:boolean;
    costPrice?: number;
    additionalUnits?: CreateProductUnitDTO[];
    recipes?: ProductRecipeDTO[];
}

export interface UpdateProductDTO {
    name?: string;
    baseUnit?: string;
    isProductionItem?:boolean;
    costPrice?: number;
    additionalUnits?: UpdateProductUnitDTO[];
    recipes?: ProductRecipeDTO[];
}

export interface ProductRecipeDTO {
    materialId: string;
    quantity: number;
    unit: string;
}