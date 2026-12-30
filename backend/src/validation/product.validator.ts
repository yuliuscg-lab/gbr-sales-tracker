import { z } from "zod";

const productRecipeSchema = z.object({
    materialId: z.string().min(1, "Material wajib dipilih"),
    quantity: z.coerce.number().positive("Jumlah harus lebih dari 0"),
    unit: z.string().trim().min(1, "Satuan resep wajib diisi"),
});

export const createProductSchema = z.object({
    code: z.string().optional(),
    name: z.string().min(4, "Nama minimal 4 karakter!").trim(),
    baseUnit: z.string().min(1, "Unit dasar minimal 1 karakter!").trim(),
    isProductionItem: z.boolean(),
    costPrice: z.coerce.number().min(0, "HPP tidak boleh negatif").optional().default(0),
    additionalUnits: z.array(
        z.object({
            unitName: z.string().min(1, "Nama unit minimal 1 karakter").trim(),
            conversionQty: z.number().min(2, "Quantity konversi minimal 2"),
        })
    ).optional(),
    recipes: z.array(productRecipeSchema).optional(),
});

export const updateProductSchema = z.object({
    name: z.string().min(4, "Nama minimal 4 karakter!").trim().optional(),
    baseUnit: z.string().min(1, "Unit dasar minimal 1 karakter!").trim().optional(),
    isProductionItem: z.boolean().optional(),
    costPrice: z.coerce.number().min(0, "HPP tidak boleh negatif").optional(),
    additionalUnits: z.array(
        z.object({
            unitName: z.string().min(1, "Nama unit minimal 1 karakter").trim(),
            conversionQty: z.number().min(2, "Quantity konversi minimal 2"),
        })
    ).optional(),
    recipes: z.array(productRecipeSchema).optional(),
});