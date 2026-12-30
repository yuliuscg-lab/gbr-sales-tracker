import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import {
    CreateProductDTO,
    CreateProductUnitDTO,
    UpdateProductDTO,
} from '../types/product.types';

const productInclude = {
    units: {
        orderBy: { conversionQty: 'asc' as const },
    },
    recipes: {
        include: {
            material: {
                select: {
                    id: true,
                    name: true,
                    productionUnit: true,
                    purchaseUnit: true,
                    conversionQty: true,
                    lastBuyPrice: true,
                },
            },
        },
        orderBy: { createdAt: 'asc' as const },
    },
};

export class ProductRepository {
    async findMany(search?: string) {
        const where: Prisma.ProductWhereInput = {
            deletedAt: null,
        };

        if (search) {
            where.OR = [
                { code: { contains: search, mode: 'insensitive' } },
                { name: { contains: search, mode: 'insensitive' } },
            ];
        }

        return prisma.product.findMany({
            where,
            include: productInclude,
            orderBy: { code: 'asc' },
        });
    }

    async findById(id: string) {
        return prisma.product.findFirst({
            where: { id, deletedAt: null },
            include: productInclude,
        });
    }

    async findByIds(ids: string[]) {
        return prisma.product.findMany({
            where: {
                id: { in: ids },
                deletedAt: null,
            },
            select: {
                id: true,
                costPrice: true,
                isProductionItem: true,
            },
        });
    }

    async findByName(name: string) {
        return prisma.product.findFirst({
            where: {
                name: {
                    equals: name,
                    mode: 'insensitive',
                },
                deletedAt: null,
            },
        });
    }

    async findExistingNames(names: string[]) {
        if (names.length === 0) return [];
        return prisma.product.findMany({
            where: {
                deletedAt: null,
                OR: names.map((name) => ({
                    name: {
                        equals: name,
                        mode: 'insensitive',
                    },
                })),
            },
            select: {
                name: true,
            },
        });
    }

    async findByCode(code: string) {
        return prisma.product.findFirst({
            where: {
                code: { equals: code, mode: 'insensitive' },
                deletedAt: null,
            },
        });
    }

    async create(data: CreateProductDTO) {
        const unitsData: CreateProductUnitDTO[] = [
            {
                unitName: data.baseUnit,
                conversionQty: 1,
            },
            ...(data.additionalUnits || []),
        ];
        const isProd = data.isProductionItem;
        const recipesToCreate =
            isProd && Array.isArray(data.recipes) && data.recipes.length > 0
                ? data.recipes.map((r) => ({
                      materialId: r.materialId,
                      quantity: Number(r.quantity),
                      unit: r.unit.trim(),
                  }))
                : [];

        return prisma.product.create({
            data: {
                code: data.code,
                name: data.name,
                baseUnit: data.baseUnit,
                isProductionItem: data.isProductionItem,
                costPrice: data.costPrice ?? 0,
                units: {
                    create: unitsData.map((u) => ({
                        unitName: u.unitName,
                        conversionQty: u.conversionQty,
                    })),
                },
                ...(recipesToCreate.length > 0 && {
                    recipes: {
                        create: recipesToCreate,
                    },
                }),
            },
            include: productInclude,
        });
    }

    async createManyWithUnits(
        items: {
            code: string;
            name: string;
            baseUnit: string;
            isProductionItem?: boolean;
            costPrice: number;
            additionalUnits?: { unitName: string; conversionQty: number }[];
        }[]
    ) {
        return prisma.$transaction(
            async (tx) => {
                const createdProducts = await tx.product.createManyAndReturn({
                    data: items.map((item) => ({
                        code: item.code,
                        name: item.name,
                        baseUnit: item.baseUnit,
                        isProductionItem: item.isProductionItem ?? true,
                        costPrice: item.costPrice,
                    })),
                });

                const itemByCode = new Map(
                    items.map((item) => [item.code, item])
                );
                const unitsToCreate: {
                    productId: string;
                    unitName: string;
                    conversionQty: number;
                }[] = [];

                for (const product of createdProducts) {
                    const item = itemByCode.get(product.code);
                    if (!item) continue;

                    unitsToCreate.push({
                        productId: product.id,
                        unitName: item.baseUnit,
                        conversionQty: 1,
                    });

                    if (item.additionalUnits?.length) {
                        for (const u of item.additionalUnits) {
                            unitsToCreate.push({
                                productId: product.id,
                                unitName: u.unitName,
                                conversionQty: u.conversionQty,
                            });
                        }
                    }
                }

                if (unitsToCreate.length > 0) {
                    await tx.productUnit.createMany({
                        data: unitsToCreate,
                    });
                }

                return createdProducts;
            },
            {
                maxWait: 10000,
                timeout: 30000,
            }
        );
    }

    async update(id: string, data: UpdateProductDTO) {
        return prisma.$transaction(async (tx) => {
            const current = await tx.product.findUniqueOrThrow({
                where: { id },
                include: {
                    units: true,
                },
            });

            const effectiveIsProduction =
                data.isProductionItem !== undefined
                    ? data.isProductionItem
                    : current.isProductionItem;

            await tx.product.update({
                where: { id },
                data: {
                    ...(data.name && { name: data.name }),
                    ...(data.baseUnit && { baseUnit: data.baseUnit }),
                    ...(data.costPrice !== undefined && {
                        costPrice: data.costPrice,
                    }),
                    ...(data.isProductionItem !== undefined && {
                        isProductionItem: data.isProductionItem,
                    }),
                },
            });

            if (data.baseUnit && data.baseUnit !== current.baseUnit) {
                const baseUnitRecord = current.units.find(
                    (u) => u.conversionQty === 1
                );
                if (baseUnitRecord) {
                    await tx.productUnit.update({
                        where: { id: baseUnitRecord.id },
                        data: { unitName: data.baseUnit },
                    });
                }
            }

            if (data.additionalUnits) {
                const incomingUnitNames = data.additionalUnits.map((u) =>
                    u.unitName?.toLowerCase()
                );

                const unitsToDelete = current.units.filter(
                    (u) =>
                        u.conversionQty > 1 &&
                        !incomingUnitNames.includes(u.unitName.toLowerCase())
                );

                if (unitsToDelete.length > 0) {
                    await tx.productUnit.deleteMany({
                        where: {
                            id: { in: unitsToDelete.map((u) => u.id) },
                        },
                    });
                }

                for (const unit of data.additionalUnits) {
                    const existingUnit = current.units.find(
                        (u) =>
                            u.unitName.toLowerCase() ===
                            unit.unitName?.toLowerCase()
                    );

                    if (existingUnit) {
                        await tx.productUnit.update({
                            where: { id: existingUnit.id },
                            data: { conversionQty: unit.conversionQty },
                        });
                    } else {
                        await tx.productUnit.create({
                            data: {
                                productId: id,
                                unitName: unit.unitName!,
                                conversionQty: unit.conversionQty!,
                            },
                        });
                    }
                }
            }

            if (effectiveIsProduction === false) {
                await tx.productRecipe.deleteMany({
                    where: { productId: id },
                });
            } else if (data.recipes !== undefined) {
                await tx.productRecipe.deleteMany({
                    where: { productId: id },
                });

                if (data.recipes.length > 0) {
                    await tx.productRecipe.createMany({
                        data: data.recipes.map((r) => ({
                            productId: id,
                            materialId: r.materialId,
                            quantity: Number(r.quantity),
                            unit: r.unit.trim(),
                        })),
                    });
                }
            }

            return tx.product.findUnique({
                where: { id },
                include: productInclude,
            });
        });
    }

    async delete(id: string) {
        return prisma.product.update({
            where: { id },
            data: {
                deletedAt: new Date(),
            },
        });
    }

    async findUnreadCostAlerts() {
        return prisma.costPriceAlert.findMany({
            where: { isDismissed: false },
            include: {
                product: {
                    select: {
                        id: true,
                        code: true,
                        name: true,
                        baseUnit: true,
                    },
                },
            },
            orderBy: { updatedAt: 'desc' },
        });
    }

    async dismissAllCostAlerts() {
        return prisma.costPriceAlert.updateMany({
            where: { isDismissed: false },
            data: { isDismissed: true },
        });
    }
}

export const productRepository = new ProductRepository();
