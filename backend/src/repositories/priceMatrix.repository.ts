import { prisma } from '../config/prisma';

export class PriceMatrixRepository {
    async getMatrixByCustomerId(customerId: string) {
        const products = await prisma.product.findMany({
            where: {
                deletedAt: null,
            },
            include: {
                units: {
                    orderBy: { conversionQty: 'asc' },
                    include: {
                        customerPrices: {
                            where: { customerId },
                            select: { price: true },
                        },
                    },
                },
            },
            orderBy: { name: 'asc' },
        });

        return products.map((prod) => ({
            productId: prod.id,
            code: prod.code,
            name: prod.name,
            baseUnit: prod.baseUnit,
            costPrice: Number(prod.costPrice || 0),
            units: prod.units.map((unit) => ({
                productUnitId: unit.id,
                unitName: unit.unitName,
                conversionQty: unit.conversionQty,
                price: unit.customerPrices[0]?.price ?? null,
            })),
        }));
    }

    async findCustomerPrice(customerId: string, productUnitId: string) {
        return prisma.customerProductPrice.findUnique({
            where: {
                customerId_productUnitId: {
                    customerId,
                    productUnitId,
                },
            },
        });
    }

    async updateMatrix(
        customerId: string,
        prices: { productUnitId: string; price: number }[]
    ) {
        return prisma.$transaction(
            prices.map((item) =>
                prisma.customerProductPrice.upsert({
                    where: {
                        customerId_productUnitId: {
                            customerId,
                            productUnitId: item.productUnitId,
                        },
                    },
                    create: {
                        customerId,
                        productUnitId: item.productUnitId,
                        price: item.price,
                    },
                    update: {
                        price: item.price,
                    },
                })
            )
        );
    }

    async getUnderCostSummary() {
        const allCustomPrices = await prisma.customerProductPrice.findMany({
            where: {
                productUnit: {
                    product: {
                        deletedAt: null,
                    },
                },
            },
            select: {
                id: true,
                price: true,
                customerId: true,
                customer: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
                productUnit: {
                    select: {
                        conversionQty: true,
                        product: {
                            select: {
                                costPrice: true,
                            },
                        },
                    },
                },
            },
        });

        const customerMap: Record<
            string,
            { customerId: string; customerName: string; count: number }
        > = {};
        let totalUnderCostItems = 0;

        for (const row of allCustomPrices) {
            const unitHpp =
                Number(row.productUnit.product.costPrice || 0) *
                Number(row.productUnit.conversionQty || 1);

            if (Number(row.price) <= unitHpp) {
                totalUnderCostItems += 1;
                if (!customerMap[row.customerId]) {
                    customerMap[row.customerId] = {
                        customerId: row.customerId,
                        customerName: row.customer.name,
                        count: 0,
                    };
                }
                customerMap[row.customerId].count += 1;
            }
        }

        return {
            hasUnderCost: totalUnderCostItems > 0,
            totalUnderCostItems,
            affectedCustomers: Object.values(customerMap).sort(
                (a, b) => b.count - a.count
            ),
        };
    }
}

export const priceMatrixRepository = new PriceMatrixRepository();
