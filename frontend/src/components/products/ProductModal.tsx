import React, { useEffect, useMemo, useState } from 'react';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
    X,
    Plus,
    Trash2,
    Loader2,
    Package,
    Coins,
    Factory,
    FlaskConical,
    AlertTriangle,
} from 'lucide-react';
import {
    productSchema,
    ProductFormData,
} from '../../validation/product.validation';
import { Product } from '@/types/product.type';
import { materialApi, MaterialRecord } from '@/api/material';
import { MaterialModal } from '../materials/MaterialModal';

interface ProductModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (data: ProductFormData) => Promise<void>;
    initialData?: Product | null;
    serverError?: string | null;
}

/**
 * Faktor konversi dari satuan input di resep ke productionUnit material.
 */
function getRecipeToProductionFactor(
    recipeUnit: string,
    materialProductionUnit: string
): number {
    const r = recipeUnit.trim().toLowerCase();
    const p = materialProductionUnit.trim().toLowerCase();

    if (r === p) return 1;
    if ((p === 'gram' || p === 'gr' || p === 'g') && r === 'kg') return 1000;
    if (p === 'kg' && (r === 'gram' || r === 'gr' || r === 'g')) return 0.001;
    if ((p === 'ml' || p === 'mililiter') && (r === 'liter' || r === 'l'))
        return 1000;
    if ((p === 'liter' || p === 'l') && (r === 'ml' || r === 'mililiter'))
        return 0.001;

    return 1;
}

function calcRecipeLineCost(
    quantity: number,
    recipeUnit: string,
    material?: MaterialRecord
): number {
    if (!material || !quantity || quantity <= 0) return 0;
    const convQty =
        Number(material.conversionQty) > 0 ? Number(material.conversionQty) : 1;
    const costPerProdUnit = Number(material.lastBuyPrice || 0) / convQty;
    const factor = getRecipeToProductionFactor(
        recipeUnit,
        material.productionUnit
    );
    return quantity * factor * costPerProdUnit;
}

export const ProductModal: React.FC<ProductModalProps> = ({
    isOpen,
    onClose,
    onSubmit,
    initialData,
    serverError,
}) => {
    const queryClient = useQueryClient();

    const [isMaterialModalOpen, setIsMaterialModalOpen] = useState(false);

    const handleNewMaterialCreated = (created: MaterialRecord) => {
    const currentRecipes = watch('recipes') || [];

    // Cari index baris pertama yang nama materialnya masih kosong
    const emptyRowIndex = currentRecipes.findIndex(
        (row) => !row?.materialId || row.materialId.trim() === ''
    );

    if (emptyRowIndex !== -1) {
        // Jika ada baris kosong, langsung pilih material baru di baris tersebut
        setValue(`recipes.${emptyRowIndex}.materialId`, created.id, {
            shouldValidate: true,
            shouldDirty: true,
        });
        setValue(`recipes.${emptyRowIndex}.unit`, created.productionUnit, {
            shouldValidate: true,
            shouldDirty: true,
        });
    } else {
        // Jika belum ada baris sama sekali atau semua baris sudah terisi material, tambah baris baru
        appendRecipe({
            materialId: created.id,
            quantity: '' as unknown as number,
            unit: created.productionUnit,
        });
    }
};

    const {
        register,
        control,
        handleSubmit,
        reset,
        watch,
        getValues,
        setValue,
        formState: { errors, isSubmitting },
    } = useForm<ProductFormData>({
        resolver: zodResolver(productSchema),
        defaultValues: {
            name: '',
            baseUnit: 'Pcs',
            costPrice: 0,
            isProductionItem: true,
            additionalUnits: [],
            recipes: [],
        },
    });

    const {
        fields: unitFields,
        append: appendUnit,
        remove: removeUnit,
        replace: replaceUnits,
    } = useFieldArray({
        control,
        name: 'additionalUnits',
    });

    const {
        fields: recipeFields,
        append: appendRecipe,
        remove: removeRecipe,
        replace: replaceRecipes,
    } = useFieldArray({
        control,
        name: 'recipes',
    });

    const baseUnitValue = watch('baseUnit') || 'Pcs';
    const rawCostPrice = watch('costPrice');
    const isProductionItemValue = watch('isProductionItem');
    const watchedRecipes =
        useWatch({
            control,
            name: 'recipes',
        }) || [];

    // Ambil daftar master material saat modal terbuka dan produk merupakan item produksi
    const { data: materials = [], isLoading: isLoadingMaterials } = useQuery({
        queryKey: ['materials'],
        queryFn: () => materialApi.getAll(),
        enabled: isOpen && isProductionItemValue,
    });

    const materialMap = useMemo(() => {
        const map = new Map<string, MaterialRecord>();
        materials.forEach((m) => map.set(m.id, m));
        return map;
    }, [materials]);

    // Hitung apakah tombol Hitung HPP Otomatis aktif dan berapa estimasi totalnya
    const validRecipeRows = watchedRecipes.filter(
        (r) =>
            Boolean(r?.materialId) &&
            Number(r?.quantity) > 0 &&
            Boolean(r?.unit)
    );

    const canCalculateHpp = isProductionItemValue && validRecipeRows.length > 0;

    const estimatedRecipeTotal = canCalculateHpp
        ? Math.round(
              validRecipeRows.reduce((acc, row) => {
                  const mat = materialMap.get(row.materialId);
                  return (
                      acc +
                      calcRecipeLineCost(Number(row.quantity), row.unit, mat)
                  );
              }, 0)
          )
        : 0;

    const isHppOutOfSync =
        canCalculateHpp &&
        estimatedRecipeTotal > 0 &&
        Number(rawCostPrice || 0) !== estimatedRecipeTotal;

    useEffect(() => {
        if (!isOpen) return;

        if (initialData) {
            const nonBaseUnits = (initialData.units || [])
                .filter((u) => Number(u.conversionQty) > 1)
                .map((u) => ({
                    id: u.id,
                    unitName: u.unitName,
                    conversionQty: Number(u.conversionQty),
                }));

            const initialRecipes = (initialData.recipes || []).map((r) => ({
                materialId: r.materialId,
                quantity: Number(r.quantity),
                unit: r.material?.productionUnit || r.unit,
            }));

            reset({
                name: initialData.name,
                baseUnit: initialData.baseUnit,
                costPrice: initialData.costPrice ?? 0,
                isProductionItem: initialData.isProductionItem ?? true,
                additionalUnits: nonBaseUnits,
                recipes: initialRecipes,
            });
            replaceUnits(nonBaseUnits);
            replaceRecipes(initialRecipes);
        } else {
            reset({
                name: '',
                baseUnit: 'Pcs',
                costPrice: 0,
                isProductionItem: true,
                additionalUnits: [],
                recipes: [],
            });
            replaceUnits([]);
            replaceRecipes([]);
        }
    }, [initialData, isOpen, reset, replaceUnits, replaceRecipes]);

    if (!isOpen) return null;

    const handleCalculateHppClick = () => {
        const currentRecipes = getValues('recipes') || [];
        const validRows = currentRecipes.filter(
            (r) =>
                Boolean(r?.materialId) &&
                Number(r?.quantity) > 0 &&
                Boolean(r?.unit)
        );
        if (!isProductionItemValue || validRows.length === 0) return;

        const total = Math.round(
            validRows.reduce((acc, row) => {
                const mat = materialMap.get(row.materialId);
                return (
                    acc +
                    calcRecipeLineCost(Number(row.quantity), row.unit, mat)
                );
            }, 0)
        );

        setValue('costPrice', total, {
            shouldValidate: true,
            shouldDirty: true,
        });
    };

    const handleFormSubmit = async (data: ProductFormData) => {
        const cleanedData: ProductFormData = {
            ...data,
            recipes: data.isProductionItem ? data.recipes || [] : [],
        };
        await onSubmit(cleanedData);
        queryClient.invalidateQueries({
            queryKey: ['price-matrix-under-cost'],
        });
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
                className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
                onClick={() => !isSubmitting && onClose()}
            />

            <div className="relative w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                            <Package size={18} />
                        </div>
                        <h3 className="text-base font-bold text-slate-800">
                            {initialData ? 'Edit Product' : 'Create Product'}
                        </h3>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSubmitting}
                        className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                        <X size={18} />
                    </button>
                </div>

                <form
                    onSubmit={handleSubmit(handleFormSubmit)}
                    className="mt-4 space-y-4"
                >
                    {serverError && (
                        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                            {serverError}
                        </div>
                    )}

                    {/* 1. Nama Produk */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Product Name *
                        </label>
                        <input
                            type="text"
                            placeholder="Example: Kail Carbon No. 5"
                            {...register('name')}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs md:text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                        />
                        {errors.name && (
                            <p className="mt-1 text-[11px] text-rose-600">
                                {errors.name.message}
                            </p>
                        )}
                    </div>

                    {/* 2. Grid Satuan Dasar & HPP Dasar */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {/* Satuan Dasar */}
                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Base Unit *
                            </label>
                            <input
                                type="text"
                                placeholder="Pcs / Bungkus / Ons"
                                {...register('baseUnit')}
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs md:text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
                            />
                            {errors.baseUnit && (
                                <p className="mt-1 text-[11px] text-rose-600">
                                    {errors.baseUnit.message}
                                </p>
                            )}
                        </div>

                        {/* Input HPP (Cost Price) - Tetap Editable */}
                        <div>
                            <label className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                                <Coins size={13} className="text-amber-500" />
                                <span>Cost per Base Unit *</span>
                            </label>
                            <div className="relative">
                                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-xs font-semibold text-slate-400">
                                    Rp
                                </span>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    placeholder="0"
                                    value={
                                        rawCostPrice !== undefined &&
                                        rawCostPrice !== null
                                            ? Number(
                                                  rawCostPrice
                                              ).toLocaleString('id-ID')
                                            : ''
                                    }
                                    onChange={(e) => {
                                        const clean = e.target.value.replace(
                                            /\D/g,
                                            ''
                                        );
                                        const val = clean
                                            ? parseInt(clean, 10)
                                            : 0;
                                        setValue('costPrice', val, {
                                            shouldValidate: true,
                                            shouldDirty: true,
                                        });
                                    }}
                                    className={`w-full rounded-xl border py-2 pl-9 pr-3 text-xs md:text-sm font-semibold text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100 ${
                                        isHppOutOfSync
                                            ? 'border-amber-400 bg-amber-50/30'
                                            : 'border-slate-200 bg-white'
                                    }`}
                                />
                            </div>
                            {errors.costPrice && (
                                <p className="mt-1 text-[11px] text-rose-600">
                                    {errors.costPrice.message}
                                </p>
                            )}
                        </div>
                    </div>

                    {isHppOutOfSync && (
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                            <div className="flex items-center gap-2 min-w-0">
                                <AlertTriangle
                                    size={14}
                                    className="shrink-0 text-amber-500"
                                />
                                <span>
                                    HPP berbeda dari estimasi resep (
                                    <strong>
                                        Rp{' '}
                                        {estimatedRecipeTotal.toLocaleString(
                                            'id-ID'
                                        )}
                                    </strong>
                                    ).
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={handleCalculateHppClick}
                                className="shrink-0 cursor-pointer rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700 transition-colors"
                            >
                                Terapkan
                            </button>
                        </div>
                    )}

                    {/* POSISI TOGGLE: Sifat Produk Produksi vs Trading */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition-colors">
                        <label className="flex items-start gap-3 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                {...register('isProductionItem')}
                                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                            />
                            <div className="flex-1">
                                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                                    <Factory
                                        size={13}
                                        className={
                                            isProductionItemValue
                                                ? 'text-blue-600'
                                                : 'text-slate-400'
                                        }
                                    />
                                    <span>Production Item</span>
                                </div>
                                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500">
                                    Centang jika barang ini harus diproduksi
                                    atau di-repack. Uncheck jika barang langsung
                                    siap jual/kirim.
                                </p>
                            </div>
                        </label>
                    </div>

                    {/* 3. INPUT RESEP / BILL OF MATERIALS (Hanya tampil jika isProductionItem === true) */}
                    {isProductionItemValue && (
                        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/30 p-3.5 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                                <div>
                                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
                                        <FlaskConical
                                            size={14}
                                            className="text-emerald-600"
                                        />
                                        <span>Resep</span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                        Takaran bahan baku per{' '}
                                        <strong>1 {baseUnitValue}</strong>{' '}
                                        produk
                                    </p>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setIsMaterialModalOpen(true)
                                        }
                                        className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-100 transition-colors"
                                    >
                                        <Plus size={13} />
                                        <span>New Material</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            appendRecipe({
                                                materialId: '',
                                                quantity: '' as unknown as number,
                                                unit: '',
                                            })
                                        }
                                        className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition-colors"
                                    >
                                        <Plus size={13} />
                                        <span>Add Material</span>
                                    </button>
                                </div>
                            </div>

                            {isLoadingMaterials ? (
                                <div className="flex items-center justify-center py-4 text-xs text-slate-400">
                                    <Loader2
                                        size={14}
                                        className="mr-1.5 animate-spin"
                                    />
                                    Memuat master material...
                                </div>
                            ) : recipeFields.length === 0 ? (
                                <p className="rounded-lg border border-dashed border-emerald-200 bg-white/70 py-3 text-center text-[11px] text-slate-400">
                                    Belum ada bahan resep ditambahkan. Klik{' '}
                                    <strong>Tambah Bahan</strong> jika ingin
                                    menghitung HPP otomatis dari material.
                                </p>
                            ) : (
                                <div className="space-y-2">
                                    {recipeFields.map((field, idx) => {
                                        const selectedMatId =
                                            watchedRecipes[idx]?.materialId ||
                                            '';
                                        const selectedUnit =
                                            watchedRecipes[idx]?.unit || '';
                                        const selectedMat =
                                            materialMap.get(selectedMatId);
                                        const displayUnit =
                                            selectedMat?.productionUnit ||
                                            selectedUnit;

                                        return (
                                            <div
                                                key={field.id}
                                                className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-1.5"
                                            >
                                                <div className="grid grid-cols-12 gap-2 items-center">
                                                    {/* Material Selector */}
                                                    <div className="col-span-5">
                                                        <select
                                                            {...register(
                                                                `recipes.${idx}.materialId`
                                                            )}
                                                            value={selectedMatId}
                                                            onChange={(e) => {
                                                                const matId =
                                                                    e.target
                                                                        .value;
                                                                setValue(
                                                                    `recipes.${idx}.materialId`,
                                                                    matId,
                                                                    {
                                                                        shouldValidate: true,
                                                                    }
                                                                );
                                                                const mat =
                                                                    materialMap.get(
                                                                        matId
                                                                    );
                                                                if (mat) {
                                                                    setValue(
                                                                        `recipes.${idx}.unit`,
                                                                        mat.productionUnit,
                                                                        {
                                                                            shouldValidate: true,
                                                                        }
                                                                    );
                                                                } else {
                                                                    setValue(
                                                                        `recipes.${idx}.unit`,
                                                                        ''
                                                                    );
                                                                }
                                                            }}
                                                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-600 focus:outline-none"
                                                        >
                                                            <option value="">
                                                                Pilih
                                                                Material...
                                                            </option>
                                                            {materials.map(
                                                                (m) => (
                                                                    <option
                                                                        key={
                                                                            m.id
                                                                        }
                                                                        value={
                                                                            m.id
                                                                        }
                                                                    >
                                                                        {m.name}
                                                                    </option>
                                                                )
                                                            )}
                                                        </select>
                                                    </div>

                                                    {/* Qty */}
                                                    <div className="col-span-3">
                                                        <input
                                                            type="number"
                                                            step="any"
                                                            min={0}
                                                            placeholder="0"
                                                            {...register(
                                                                `recipes.${idx}.quantity`,
                                                                {
                                                                    valueAsNumber: true,
                                                                }
                                                            )}
                                                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 text-right focus:border-emerald-600 focus:outline-none"
                                                        />
                                                    </div>

                                                    {/* Unit (Otomatis dari productionUnit material) */}
                                                    <div className="col-span-3">
                                                        <input
                                                            type="text"
                                                            readOnly
                                                            placeholder="-"
                                                            {...register(
                                                                `recipes.${idx}.unit`
                                                            )}
                                                            value={displayUnit}
                                                            className="w-full cursor-default rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-600 focus:outline-none"
                                                        />
                                                    </div>

                                                    {/* Delete */}
                                                    <div className="col-span-1 flex justify-end">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                removeRecipe(
                                                                    idx
                                                                )
                                                            }
                                                            className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </div>
                                                </div>
                                                
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {errors.recipes && (
                                <p className="text-[11px] text-rose-600">
                                    Pastikan setiap baris resep memiliki
                                    material, takaran &gt; 0, dan satuan yang
                                    valid.
                                </p>
                            )}
                        </div>
                    )}

                    {/* 4. Daftar Satuan Grosir Tambahan */}
                    <div className="border-t border-slate-100 pt-3">
                        <div className="flex items-center justify-between mb-2">
                            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                Additional Units
                            </label>
                            <button
                                type="button"
                                onClick={() =>
                                    appendUnit({
                                        unitName: '',
                                        conversionQty: 10,
                                    })
                                }
                                className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-100 transition-colors"
                            >
                                <Plus size={14} />
                                <span>Add Unit</span>
                            </button>
                        </div>

                        <div className="space-y-2">
                            {unitFields.map((field, idx) => (
                                <div
                                    key={field.id}
                                    className="flex items-center gap-2"
                                >
                                    <input
                                        type="text"
                                        placeholder="Nama Satuan (Dus/Pack)"
                                        {...register(
                                            `additionalUnits.${idx}.unitName`
                                        )}
                                        className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                                    />
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-[11px] text-slate-400">
                                            =
                                        </span>
                                        <input
                                            type="number"
                                            min={2}
                                            placeholder="Qty"
                                            {...register(
                                                `additionalUnits.${idx}.conversionQty`,
                                                {
                                                    valueAsNumber: true,
                                                }
                                            )}
                                            className="w-20 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 text-center focus:border-blue-600 focus:outline-none"
                                        />
                                        <span className="text-xs font-medium text-slate-500">
                                            {baseUnitValue}
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => removeUnit(idx)}
                                        className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                    >
                                        <Trash2 size={15} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Modal Action Buttons */}
                    <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={isSubmitting}
                            className="cursor-pointer rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors disabled:opacity-50"
                        >
                            {isSubmitting && (
                                <Loader2 size={13} className="animate-spin" />
                            )}
                            <span>Save Product</span>
                        </button>
                    </div>
                </form>
            </div>
            {/* Modal Tambah Cepat Material Baru */}
            <MaterialModal
                isOpen={isMaterialModalOpen}
                onClose={() => setIsMaterialModalOpen(false)}
                onSuccessCreated={handleNewMaterialCreated}
            />
        </div>
    );
};
