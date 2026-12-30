import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
    X,
    Loader2,
    DollarSign,
    Search,
    Plus,
    Boxes,
    Info,
} from 'lucide-react';
import { ExpensePayload, ExpenseRecord, ExpenseType } from '../../api/expense';
import { materialApi, MaterialRecord } from '../../api/material';
import { MaterialModal } from '../materials/MaterialModal';

interface ExpenseModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (data: ExpensePayload) => Promise<void>;
    initialData?: ExpenseRecord | null;
    isLoading?: boolean;
}

const OPERATIONAL_CATEGORIES = [
    'Gaji / Upah',
    'Utilitas (Listrik, Air, Internet)',
    'Transportasi / Bensin',
    'Perlengkapan Toko / ATK',
    'Konsumsi / Kas Kecil',
    'Pemeliharaan / Perbaikan',
    'Lainnya',
];

const MATERIAL_CATEGORIES = [
    'Bahan Umpan / Bandul',
    'Alat Pancing / Aksesoris',
    'Essen / Minyak Ikan',
    'Plastik / Stiker',
];

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
    isOpen,
    onClose,
    onSubmit,
    initialData,
    isLoading = false,
}) => {
    const queryClient = useQueryClient();
    const materialDropdownRef = useRef<HTMLDivElement>(null);

    const [expenseDate, setExpenseDate] = useState(
        new Date().toISOString().split('T')[0]
    );
    const [type, setType] = useState<ExpenseType>('OPERATIONAL');
    const [selectedCategory, setSelectedCategory] = useState(
        OPERATIONAL_CATEGORIES[0]
    );
    const [customCategory, setCustomCategory] = useState('');
    const [amountStr, setAmountStr] = useState('');
    const [note, setNote] = useState('');
    const [error, setError] = useState<string | null>(null);

    // State khusus tipe MATERIAL
    const [selectedMaterial, setSelectedMaterial] =
        useState<MaterialRecord | null>(null);
    const [materialSearchText, setMaterialSearchText] = useState('');
    const [buyQtyStr, setBuyQtyStr] = useState('1');
    const [isMaterialDropdownOpen, setIsMaterialDropdownOpen] = useState(false);
    const [isQuickAddMaterialOpen, setIsQuickAddMaterialOpen] = useState(false);

    // Fetch master materials untuk autocomplete
    const { data: materials = [], isLoading: isLoadingMaterials } = useQuery({
        queryKey: ['materials'],
        queryFn: () => materialApi.getAll(),
        enabled: isOpen && type === 'MATERIAL',
    });

    const filteredMaterials = useMemo(() => {
        if (!materialSearchText.trim()) return materials;
        const q = materialSearchText.toLowerCase();
        return materials.filter(
            (m) =>
                m.name.toLowerCase().includes(q) ||
                m.purchaseUnit.toLowerCase().includes(q) ||
                m.productionUnit.toLowerCase().includes(q)
        );
    }, [materials, materialSearchText]);

    // Tutup dropdown autocomplete saat klik di luar
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                materialDropdownRef.current &&
                !materialDropdownRef.current.contains(event.target as Node)
            ) {
                setIsMaterialDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () =>
            document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (initialData) {
            setExpenseDate(
                initialData.expenseDate
                    ? initialData.expenseDate.split('T')[0]
                    : ''
            );
            setType(initialData.type);

            const list =
                initialData.type === 'OPERATIONAL'
                    ? OPERATIONAL_CATEGORIES
                    : MATERIAL_CATEGORIES;
            if (list.includes(initialData.category)) {
                setSelectedCategory(initialData.category);
                setCustomCategory('');
            } else {
                setSelectedCategory('Lainnya');
                setCustomCategory(initialData.category);
            }

            setAmountStr(
                initialData.amount
                    ? initialData.amount.toLocaleString('id-ID')
                    : ''
            );
            setNote(initialData.note || '');

            if (initialData.type === 'MATERIAL' && initialData.material) {
                setSelectedMaterial({
                    ...initialData.material,
                    createdAt: '',
                    updatedAt: '',
                });
                setMaterialSearchText(initialData.material.name);
                setBuyQtyStr(
                    initialData.buyQty ? String(initialData.buyQty) : '1'
                );
            } else {
                setSelectedMaterial(null);
                setMaterialSearchText('');
                setBuyQtyStr('1');
            }
        } else {
            setExpenseDate(new Date().toISOString().split('T')[0]);
            setType('OPERATIONAL');
            setSelectedCategory(OPERATIONAL_CATEGORIES[0]);
            setCustomCategory('');
            setAmountStr('');
            setNote('');
            setSelectedMaterial(null);
            setMaterialSearchText('');
            setBuyQtyStr('1');
        }
        setIsMaterialDropdownOpen(false);
        setError(null);
    }, [initialData, isOpen]);

    if (!isOpen) return null;

    const currentCategories =
        type === 'OPERATIONAL' ? OPERATIONAL_CATEGORIES : MATERIAL_CATEGORIES;

    const handleTypeChange = (newType: ExpenseType) => {
        setType(newType);
        const nextCategories =
            newType === 'OPERATIONAL'
                ? OPERATIONAL_CATEGORIES
                : MATERIAL_CATEGORIES;
        setSelectedCategory(nextCategories[0]);
        setCustomCategory('');
        setSelectedMaterial(null);
        setMaterialSearchText('');
        setBuyQtyStr('1');
        setIsMaterialDropdownOpen(false);
        if (!initialData) {
            setAmountStr('');
        }
    };

    const handleSelectMaterial = (mat: MaterialRecord) => {
        setSelectedMaterial(mat);
        setMaterialSearchText(mat.name);
        setIsMaterialDropdownOpen(false);
        setAmountStr('');
    };

    const handleQuickMaterialCreated = (created: MaterialRecord) => {
        setSelectedMaterial(created);
        setMaterialSearchText(created.name);
        setIsMaterialDropdownOpen(false);

        const qty = parseFloat(buyQtyStr) || 1;
        if (created.lastBuyPrice > 0) {
            const estimatedTotal = Math.round(created.lastBuyPrice * qty);
            setAmountStr(estimatedTotal.toLocaleString('id-ID'));
        }
    };

    const handleBuyQtyChange = (rawQty: string) => {
        const normalized = rawQty.replace(',', '.').replace(/[^0-9.]/g, '');
        const parts = normalized.split('.');
        const cleanQty =
            parts.length > 2
                ? `${parts[0]}.${parts.slice(1).join('')}`
                : normalized;
        setBuyQtyStr(cleanQty);
    };

    const handleClearMaterial = () => {
        setSelectedMaterial(null);
        setMaterialSearchText('');
        setIsMaterialDropdownOpen(true);
    };

    const numericAmount = parseInt(amountStr.replace(/\D/g, ''), 10) || 0;
    const numericBuyQty = parseFloat(buyQtyStr) || 0;
    const calculatedUnitPrice =
        type === 'MATERIAL' && numericBuyQty > 0 && numericAmount > 0
            ? Math.round(numericAmount / numericBuyQty)
            : 0;

    const willUpdateMasterPrice =
        type === 'MATERIAL' &&
        selectedMaterial !== null &&
        calculatedUnitPrice > 0 &&
        calculatedUnitPrice !== selectedMaterial.lastBuyPrice;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (numericAmount <= 0) {
            setError('Nominal total pembayaran harus lebih dari Rp 0');
            return;
        }

        const category =
            selectedCategory === 'Lainnya'
                ? customCategory.trim()
                : selectedCategory;
        if (!category) {
            setError('Kategori pengeluaran wajib diisi');
            return;
        }

        if (type === 'MATERIAL') {
            if (!selectedMaterial) {
                setError(
                    'Silakan pilih material dari daftar atau tambah material baru terlebih dahulu'
                );
                return;
            }
            if (numericBuyQty <= 0) {
                setError('Kuantitas (Qty) beli material harus lebih dari 0');
                return;
            }
        }

        try {
            await onSubmit({
                expenseDate,
                type,
                category,
                amount: numericAmount,
                note: note.trim() || null,
                materialId:
                    type === 'MATERIAL' ? selectedMaterial?.id || null : null,
                buyQty: type === 'MATERIAL' ? numericBuyQty : null,
            });
            if (type === 'MATERIAL') {
                queryClient.invalidateQueries({ queryKey: ['materials'] });
                queryClient.invalidateQueries({ queryKey: ['products'] });
                queryClient.invalidateQueries({ queryKey: ['product-cost-alerts'] });
                queryClient.invalidateQueries({ queryKey: ['price-matrix-under-cost'] });
            }
            onClose();
        } catch (err: any) {
            setError(
                err?.response?.data?.message || 'Gagal menyimpan pengeluaran'
            );
        }
    };

    return (
        <>
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                <div
                    className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
                    onClick={onClose}
                />

                <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 max-h-screen overflow-y-auto">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <div className="flex items-center gap-2">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                                <DollarSign size={18} />
                            </div>
                            <h3 className="text-base font-bold text-slate-800">
                                {initialData ? 'Edit Expense' : 'New Expense'}
                            </h3>
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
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

                        {/* 1. Tipe Pengeluaran */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                                Expense Type
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() =>
                                        handleTypeChange('OPERATIONAL')
                                    }
                                    className={`flex cursor-pointer items-center justify-center rounded-xl border py-2.5 text-xs font-semibold transition-all ${
                                        type === 'OPERATIONAL'
                                            ? 'border-blue-600 bg-blue-50 text-blue-700'
                                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                    }`}
                                >
                                    Operational
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleTypeChange('MATERIAL')}
                                    className={`flex cursor-pointer items-center justify-center rounded-xl border py-2.5 text-xs font-semibold transition-all ${
                                        type === 'MATERIAL'
                                            ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                    }`}
                                >
                                    Material/Stock
                                </button>
                            </div>
                        </div>

                        {/* 2. Tanggal Pengeluaran */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Transaction Date *
                            </label>
                            <input
                                type="date"
                                required
                                value={expenseDate}
                                onChange={(e) => setExpenseDate(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
                            />
                        </div>

                        {/* 3. Kategori */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Category *
                            </label>
                            <select
                                value={selectedCategory}
                                onChange={(e) =>
                                    setSelectedCategory(e.target.value)
                                }
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
                            >
                                {currentCategories.map((cat) => (
                                    <option key={cat} value={cat}>
                                        {cat}
                                    </option>
                                ))}
                            </select>

                            {selectedCategory === 'Lainnya' && (
                                <input
                                    type="text"
                                    placeholder="Tuliskan kategori kustom..."
                                    value={customCategory}
                                    onChange={(e) =>
                                        setCustomCategory(e.target.value)
                                    }
                                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                                />
                            )}
                        </div>

                        {/* 4. Autocomplete Nama Material (Muncul jika type === 'MATERIAL') */}
                        {type === 'MATERIAL' && (
                            <div ref={materialDropdownRef} className="relative">
                                <div className="flex items-center justify-between mb-1">
                                    <label className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                        <Boxes
                                            size={13}
                                            className="text-emerald-600"
                                        />
                                        <span>Material/Stock Name *</span>
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setIsQuickAddMaterialOpen(true)
                                        }
                                        className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-100 transition-colors"
                                    >
                                        <Plus size={13} />
                                        <span>Add New Material/Stock</span>
                                    </button>
                                </div>

                                <div className="relative">
                                    <input
                                        type="text"
                                        placeholder="Type to search..."
                                        value={materialSearchText}
                                        readOnly={!!selectedMaterial}
                                        onChange={(e) => {
                                            setMaterialSearchText(
                                                e.target.value
                                            );
                                            setIsMaterialDropdownOpen(true);
                                            if (selectedMaterial) {
                                                setSelectedMaterial(null);
                                            }
                                        }}
                                        onFocus={() => {
                                            if (!selectedMaterial) {
                                                setIsMaterialDropdownOpen(true);
                                            }
                                        }}
                                        className={`w-full rounded-xl border py-2 pl-3 pr-9 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none ${
                                            selectedMaterial
                                                ? 'border-emerald-500 bg-emerald-50/40 text-emerald-950 font-semibold'
                                                : materialSearchText
                                                  ? 'border-amber-400 bg-amber-50/30 focus:border-amber-500'
                                                  : 'border-slate-200 bg-white focus:border-emerald-600'
                                        }`}
                                    />

                                    {selectedMaterial ||
                                    materialSearchText.length > 0 ? (
                                        <button
                                            type="button"
                                            onClick={handleClearMaterial}
                                            title={
                                                selectedMaterial
                                                    ? 'Clear selected material'
                                                    : 'Clear search text'
                                            }
                                            aria-label={
                                                selectedMaterial
                                                    ? 'Clear selected material'
                                                    : 'Clear search text'
                                            }
                                            className="absolute inset-y-0 right-0 flex cursor-pointer items-center pr-3 text-slate-400 hover:text-rose-600 transition-colors"
                                        >
                                            <X size={15} />
                                        </button>
                                    ) : (
                                        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400">
                                            <Search size={14} />
                                        </div>
                                    )}
                                </div>

                                {/* Dropdown Autocomplete Material */}
                                {isMaterialDropdownOpen && (
                                    <div className="absolute left-0 z-30 mt-1 max-h-52 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                                        {isLoadingMaterials ? (
                                            <div className="flex items-center justify-center py-3 text-xs text-slate-400">
                                                <Loader2
                                                    size={14}
                                                    className="mr-1.5 animate-spin"
                                                />
                                                Loading material data...
                                            </div>
                                        ) : filteredMaterials.length === 0 ? (
                                            <div className="p-3 text-center">
                                                <p className="text-xs text-slate-500">
                                                    "{materialSearchText}" is
                                                    not registered.
                                                </p>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setIsMaterialDropdownOpen(
                                                            false
                                                        );
                                                        setIsQuickAddMaterialOpen(
                                                            true
                                                        );
                                                    }}
                                                    className="mt-2 inline-flex cursor-pointer items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-600 hover:bg-blue-100"
                                                >
                                                    <Plus size={13} />
                                                    <span>
                                                        Add "
                                                        {materialSearchText ||
                                                            'New Material'}
                                                        "
                                                    </span>
                                                </button>
                                            </div>
                                        ) : (
                                            filteredMaterials.map((mat) => (
                                                <button
                                                    key={mat.id}
                                                    type="button"
                                                    onClick={() =>
                                                        handleSelectMaterial(
                                                            mat
                                                        )
                                                    }
                                                    className="flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-50 transition-colors"
                                                >
                                                    <div>
                                                        <div className="font-semibold text-slate-800">
                                                            {mat.name}
                                                        </div>
                                                        {Number(mat.conversionQty) > 1 && (
                                                            <div className="text-[10px] text-slate-400">
                                                                1 {mat.purchaseUnit} ={' '}
                                                                {Number(mat.conversionQty).toLocaleString('id-ID')}{' '}
                                                                {mat.productionUnit}
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="text-right">
                                                        <div className="font-semibold text-emerald-700">
                                                            Rp{' '}
                                                            {mat.lastBuyPrice.toLocaleString(
                                                                'id-ID'
                                                            )}{' '}
                                                            / {mat.purchaseUnit}
                                                        </div>
                                                    </div>
                                                </button>
                                            ))
                                        )}
                                    </div>
                                )}

                                {selectedMaterial && (
                                    <p className="mt-1 text-[11px] text-emerald-700">
                                        Last purchase price:{' '}
                                        <strong>
                                            Rp{' '}
                                            {selectedMaterial.lastBuyPrice.toLocaleString(
                                                'id-ID'
                                            )}{' '}
                                            / {selectedMaterial.purchaseUnit}
                                        </strong>
                                        {Number(selectedMaterial.conversionQty) > 1 && (
                                            <span className="text-slate-500">
                                                {' '}
                                                (@{Number(selectedMaterial.conversionQty).toLocaleString('id-ID')}{' '}
                                                {selectedMaterial.productionUnit})
                                            </span>
                                        )}
                                    </p>
                                )}
                            </div>
                        )}

                        {/* 5. Input Qty Beli (khusus MATERIAL) & Nominal Total Pembayaran */}
                        {type === 'MATERIAL' ? (
                            <div className="space-y-2">
                                <div className="grid grid-cols-12 gap-3">
                                    {/* Qty Beli */}
                                    <div className="col-span-5">
                                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                            Purchase Qty{' '}
                                            {selectedMaterial
                                                ? `(${selectedMaterial.purchaseUnit})`
                                                : ''}{' '}
                                            *
                                        </label>
                                        <input
                                            type="text"
                                            inputMode="decimal"
                                            required
                                            placeholder="0"
                                            value={buyQtyStr}
                                            onChange={(e) =>
                                                handleBuyQtyChange(
                                                    e.target.value
                                                )
                                            }
                                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
                                        />
                                    </div>

                                    {/* Total Pembayaran */}
                                    <div className="col-span-7">
                                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                            Total Payment (Rp) *
                                        </label>
                                        <input
                                            type="text"
                                            inputMode="numeric"
                                            required
                                            placeholder="0"
                                            value={amountStr}
                                            onChange={(e) => {
                                                const clean =
                                                    e.target.value.replace(
                                                        /\D/g,
                                                        ''
                                                    );
                                                setAmountStr(
                                                    clean
                                                        ? parseInt(
                                                              clean,
                                                              10
                                                          ).toLocaleString(
                                                              'id-ID'
                                                          )
                                                        : ''
                                                );
                                            }}
                                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                                        />
                                    </div>
                                </div>

                                {/* Kalkulasi Harga Satuan Real-time */}
                                {selectedMaterial && willUpdateMasterPrice && (
                                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-700">
                                        <div className="flex items-start gap-1.5 border-slate-200/80 text-amber-800">
                                            <Info
                                                size={13}
                                                className="mt-0.5 shrink-0 text-amber-600"
                                            />
                                            <span>
                                                Last purchase price will be
                                                updated into{' '}
                                                <strong>
                                                    Rp{' '}
                                                    {calculatedUnitPrice.toLocaleString(
                                                        'id-ID'
                                                    )}
                                                    /{selectedMaterial.purchaseUnit}
                                                </strong>
                                                .
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                    Amount (Rp) *
                                </label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    required
                                    placeholder="0"
                                    value={amountStr}
                                    onChange={(e) => {
                                        const clean = e.target.value.replace(
                                            /\D/g,
                                            ''
                                        );
                                        setAmountStr(
                                            clean
                                                ? parseInt(
                                                      clean,
                                                      10
                                                  ).toLocaleString('id-ID')
                                                : ''
                                        );
                                    }}
                                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                                />
                            </div>
                        )}

                        {/* 6. Catatan / Note */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                                Notes (Optional)
                            </label>
                            <textarea
                                rows={2}
                                placeholder="Contoh: No nota supplier, rincian keperluan..."
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                            />
                        </div>

                        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                            <button
                                type="button"
                                onClick={onClose}
                                disabled={isLoading}
                                className="cursor-pointer rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isLoading}
                                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors disabled:opacity-50"
                            >
                                {isLoading && (
                                    <Loader2
                                        size={13}
                                        className="animate-spin"
                                    />
                                )}
                                <span>Save</span>
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            {/* Modal Tambah Cepat Material Baru */}
            <MaterialModal
                isOpen={isQuickAddMaterialOpen}
                onClose={() => setIsQuickAddMaterialOpen(false)}
                defaultName={materialSearchText}
                onSuccessCreated={handleQuickMaterialCreated}
            />
        </>
    );
};