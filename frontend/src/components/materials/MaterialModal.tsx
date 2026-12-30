import React, { useState, useEffect } from 'react';
import { X, Loader2, Boxes } from 'lucide-react';
import {
    materialApi,
    MaterialPayload,
    MaterialRecord,
} from '../../api/material';
import { useQueryClient } from '@tanstack/react-query';

interface MaterialModalProps {
    isOpen: boolean;
    onClose: () => void;
    initialData?: MaterialRecord | null;
    defaultName?: string;
    onSuccessCreated?: (created: MaterialRecord) => void;
}

export const MaterialModal: React.FC<MaterialModalProps> = ({
    isOpen,
    onClose,
    initialData = null,
    defaultName = '',
    onSuccessCreated,
}) => {
    const queryClient = useQueryClient();
    const [name, setName] = useState('');
    const [purchaseUnit, setPurchaseUnit] = useState('');
    const [productionUnit, setProductionUnit] = useState('');
    const [conversionQtyStr, setConversionQtyStr] = useState('1');
    const [priceStr, setPriceStr] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (isOpen) {
            if (initialData) {
                setName(initialData.name);
                setPurchaseUnit(initialData.purchaseUnit);
                setProductionUnit(initialData.productionUnit);
                setConversionQtyStr(String(initialData.conversionQty ?? 1));
                setPriceStr(
                    initialData.lastBuyPrice
                        ? initialData.lastBuyPrice.toLocaleString('id-ID')
                        : ''
                );
            } else {
                setName(defaultName);
                setPurchaseUnit('');
                setProductionUnit('');
                setConversionQtyStr('1');
                setPriceStr('');
            }
            setError(null);
        }
    }, [isOpen, initialData, defaultName]);

    if (!isOpen) return null;

    const handleConversionChange = (raw: string) => {
        const normalized = raw.replace(',', '.').replace(/[^0-9.]/g, '');
        const parts = normalized.split('.');
        const clean =
            parts.length > 2
                ? `${parts[0]}.${parts.slice(1).join('')}`
                : normalized;
        setConversionQtyStr(clean);
    };

    const numericPrice = parseInt(priceStr.replace(/\D/g, ''), 10) || 0;
    const numericConv = parseFloat(conversionQtyStr) || 0;
 

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setError(null);

        if (!name.trim()) {
            setError('Nama material wajib diisi');
            return;
        }
        if (!purchaseUnit.trim()) {
            setError('Satuan beli wajib diisi (misal: Karung, Jerrycan, Kg)');
            return;
        }
        if (!productionUnit.trim()) {
            setError('Satuan produksi wajib diisi (misal: Gram, ml, Pcs)');
            return;
        }
        if (numericConv <= 0) {
            setError('Isi konversi per satuan beli harus lebih dari 0');
            return;
        }

        const payload: MaterialPayload = {
            name: name.trim(),
            purchaseUnit: purchaseUnit.trim(),
            productionUnit: productionUnit.trim(),
            conversionQty: numericConv,
            lastBuyPrice: numericPrice,
        };

        try {
            setIsSubmitting(true);
            let saved: MaterialRecord;
            if (initialData) {
                saved = await materialApi.update(initialData.id, payload);
            } else {
                saved = await materialApi.create(payload);
            }
            await queryClient.invalidateQueries({ queryKey: ['materials'] });
            await queryClient.invalidateQueries({ queryKey: ['products'] });
            await queryClient.invalidateQueries({
                queryKey: ['product-cost-alerts'],
            });
            await queryClient.invalidateQueries({
                queryKey: ['price-matrix-under-cost'],
            });
            if (onSuccessCreated) {
                onSuccessCreated(saved);
            }
            onClose();
        } catch (err: any) {
            setError(
                err?.response?.data?.message || 'Gagal menyimpan data material'
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4">
            <div
                className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
                onClick={() => !isSubmitting && onClose()}
            />

            <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                            <Boxes size={18} />
                        </div>
                        <h3 className="text-base font-bold text-slate-800">
                            {initialData
                                ? 'Edit Material'
                                : 'Add New Material'}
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

                <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                    {error && (
                        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                            {error}
                        </div>
                    )}

                    {/* Nama Material */}
                    <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Material Name *
                        </label>
                        <input
                            type="text"
                            required
                            placeholder="Contoh: Tepung Ikan, Essen Minyak..."
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                        />
                    </div>

                    {/* Satuan Beli & Satuan Produksi */}
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Purchase Unit *
                            </label>
                            <input
                                type="text"
                                required
                                placeholder="Karung / Jerrycan / Kg"
                                value={purchaseUnit}
                                onChange={(e) => {
                                    setPurchaseUnit(e.target.value);
                                }}
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Production Unit *
                            </label>
                            <input
                                type="text"
                                required
                                placeholder="Gram / ml / Pcs"
                                value={productionUnit}
                                onChange={(e) =>
                                    setProductionUnit(e.target.value)
                                }
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                            />
                        </div>
                    </div>

                    {/* Konversi Isi & Harga Beli Terakhir */}
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Qty per {purchaseUnit || 'Purchase Unit'} *
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    inputMode="decimal"
                                    required
                                    placeholder="0"
                                    value={conversionQtyStr}
                                    onChange={(e) =>
                                        handleConversionChange(e.target.value)
                                    }
                                    className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-3 pr-14 text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                                />
                                {productionUnit && (
                                    <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-[11px] font-medium text-slate-400">
                                        {productionUnit}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Price / {purchaseUnit || 'Unit'} (Rp)
                            </label>
                            <input
                                type="text"
                                inputMode="numeric"
                                placeholder="0"
                                value={priceStr}
                                onChange={(e) => {
                                    const clean = e.target.value.replace(
                                        /\D/g,
                                        ''
                                    );
                                    setPriceStr(
                                        clean
                                            ? parseInt(
                                                    clean,
                                                    10
                                                ).toLocaleString('id-ID')
                                            : ''
                                    );
                                }}
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                            />
                        </div>
                    </div>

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
                            <span>Save</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
