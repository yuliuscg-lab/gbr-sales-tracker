import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';

/**
 * Faktor konversi dari satuan input di resep (recipeUnit)
 * ke satuan produksi material (materialProductionUnit).
 */
export function getRecipeToProductionFactor(
    recipeUnit: string,
    materialProductionUnit: string
): number {
    const r = recipeUnit.trim().toLowerCase();
    const p = materialProductionUnit.trim().toLowerCase();

    if (r === p) return 1;
    // Massa: Gram <-> Kg
    if ((p === 'gram' || p === 'gr' || p === 'g') && r === 'kg') return 1000;
    if (p === 'kg' && (r === 'gram' || r === 'gr' || r === 'g')) return 0.001;
    // Volume: ml <-> Liter
    if ((p === 'ml' || p === 'mililiter') && (r === 'liter' || r === 'l'))
        return 1000;
    if ((p === 'liter' || p === 'l') && (r === 'ml' || r === 'mililiter'))
        return 0.001;

    return 1;
}

export interface RecipeItemCalcInput {
    quantity: number;
    unit: string;
    material: {
        productionUnit: string;
        conversionQty: number;
        lastBuyPrice: number;
    };
}

export function calculateProductHppFromRecipes(
    recipes: RecipeItemCalcInput[]
): number {
    if (!recipes || recipes.length === 0) return 0;

    const rawTotal = recipes.reduce((sum, item) => {
        const convQty =
            Number(item.material.conversionQty) > 0
                ? Number(item.material.conversionQty)
                : 1;
        const costPerProductionUnit =
            Number(item.material.lastBuyPrice || 0) / convQty;
        const factor = getRecipeToProductionFactor(
            item.unit,
            item.material.productionUnit
        );
        const lineCost =
            Number(item.quantity || 0) * factor * costPerProductionUnit;
        return sum + lineCost;
    }, 0);

    return Math.round(rawTotal);
}

export async function recalculateProductsByMaterialIds(
    materialIds: string[],
    tx: Prisma.TransactionClient | typeof prisma = prisma
) {
    const uniqueMaterialIds = Array.from(new Set(materialIds.filter(Boolean)));
    if (uniqueMaterialIds.length === 0) return;

    const affectedProducts = await tx.product.findMany({
        where: {
            deletedAt: null,
            isProductionItem: true,
            recipes: {
                some: {
                    materialId: { in: uniqueMaterialIds },
                },
            },
        },
        include: {
            recipes: {
                include: {
                    material: {
                        select: {
                            id: true,
                            name: true,
                            purchaseUnit: true,
                            productionUnit: true,
                            conversionQty: true,
                            lastBuyPrice: true,
                        },
                    },
                },
            },
        },
    });

    if (affectedProducts.length === 0) return;

    for (const prod of affectedProducts) {
        const oldCost = Number(prod.costPrice || 0);
        const newCost = calculateProductHppFromRecipes(prod.recipes);

        if (oldCost === newCost) continue;

        await tx.product.update({
            where: { id: prod.id },
            data: { costPrice: newCost },
        });

        const changedMaterials = prod.recipes
            .filter((r) => uniqueMaterialIds.includes(r.materialId))
            .map((r) => r.material.name);

        const existingAlert = await tx.costPriceAlert.findUnique({
            where: { productId: prod.id },
        });

        if (existingAlert && !existingAlert.isDismissed) {
            const prevTriggers = existingAlert.triggerMaterials
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
            const mergedTriggers = Array.from(
                new Set([...prevTriggers, ...changedMaterials])
            ).join(', ');

            await tx.costPriceAlert.update({
                where: { productId: prod.id },
                data: {
                    newCostPrice: newCost,
                    triggerMaterials: mergedTriggers,
                },
            });
        } else {
            await tx.costPriceAlert.upsert({
                where: { productId: prod.id },
                create: {
                    productId: prod.id,
                    oldCostPrice: oldCost,
                    newCostPrice: newCost,
                    triggerMaterials: Array.from(
                        new Set(changedMaterials)
                    ).join(', '),
                    isDismissed: false,
                },
                update: {
                    oldCostPrice: oldCost,
                    newCostPrice: newCost,
                    triggerMaterials: Array.from(
                        new Set(changedMaterials)
                    ).join(', '),
                    isDismissed: false,
                },
            });
        }
    }
}
