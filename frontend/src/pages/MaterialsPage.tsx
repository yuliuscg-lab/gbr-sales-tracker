import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import {
    Boxes,
    Plus,
    Save,
    RotateCcw,
    Loader2,
    Edit2,
    Trash2,
    CheckCircle2,
    AlertCircle,
} from 'lucide-react';
import { materialApi, MaterialRecord } from '../api/material';
import { MaterialModal } from '../components/materials/MaterialModal';
import { SearchBar } from '@/components/common/SearchBar';

export const MaterialsPage: React.FC = () => {
    const queryClient = useQueryClient();

    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [isHeaderOutOfView, setIsHeaderOutOfView] = useState(false);
    const headerRef = useRef<HTMLDivElement>(null);

    // Draft harga inline: key = material.id, value = string angka bersih
    const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});

    // Modal state
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingMaterial, setEditingMaterial] =
        useState<MaterialRecord | null>(null);

    // Toast feedback
    const [toast, setToast] = useState<{
        type: 'success' | 'error';
        text: string;
    } | null>(null);

    const showToast = (type: 'success' | 'error', text: string) => {
        setToast({ type, text });
        setTimeout(() => setToast(null), 3500);
    };

    useEffect(() => {
        const timer = setTimeout(() => setDebouncedSearch(search), 250);
        return () => clearTimeout(timer);
    }, [search]);

    // Pantau apakah header dengan tombol aksi utama sudah ter-scroll keluar dari viewport
    useEffect(() => {
        const headerEl = headerRef.current;
        if (!headerEl) return;

        const scrollRoot = headerEl.closest('main');
        const observer = new IntersectionObserver(
            ([entry]) => {
                setIsHeaderOutOfView(!entry.isIntersecting);
            },
            {
                root: scrollRoot,
                threshold: 0,
            }
        );

        observer.observe(headerEl);
        return () => observer.disconnect();
    }, []);

    const showFloatingActions = isHeaderOutOfView;

    // 1. Fetch All Materials
    const {
        data: materials = [],
        isLoading,
        isFetching,
    } = useQuery({
        queryKey: ['materials'],
        queryFn: () => materialApi.getAll(),
    });

    // Sinkronkan draft saat data server berubah
    useEffect(() => {
        const map: Record<string, string> = {};
        materials.forEach((m) => {
            map[m.id] = String(m.lastBuyPrice ?? 0);
        });
        setPriceDrafts(map);
    }, [materials]);

    // 2. Bulk Update Prices Mutation
    const bulkSaveMutation = useMutation({
        mutationFn: async () => {
            const changedItems = materials
                .filter((m) => {
                    const serverVal = String(m.lastBuyPrice ?? 0);
                    const localVal = priceDrafts[m.id] ?? serverVal;
                    return serverVal !== localVal;
                })
                .map((m) => ({
                    id: m.id,
                    lastBuyPrice: parseInt(priceDrafts[m.id] || '0', 10) || 0,
                }));

            if (changedItems.length > 0) {
                await materialApi.bulkUpdatePrices(changedItems);
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['materials'] });
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['product-cost-alerts'] });
            queryClient.invalidateQueries({ queryKey: ['price-matrix-under-cost'] });
            showToast(
                'success',
                'Perubahan harga beli material berhasil disimpan'
            );
        },
        onError: (err: unknown) => {
            if (err instanceof AxiosError && err.response?.data?.message) {
                showToast('error', err.response.data.message);
            } else {
                showToast('error', 'Gagal menyimpan perubahan harga material');
            }
        },
    });

    // 3. Delete Mutation
    const deleteMutation = useMutation({
        mutationFn: (id: string) => materialApi.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['materials'] });
            showToast('success', 'Material berhasil dihapus');
        },
        onError: (err: unknown) => {
            if (err instanceof AxiosError && err.response?.data?.message) {
                showToast('error', err.response.data.message);
            } else {
                showToast('error', 'Gagal menghapus material');
            }
        },
    });

    const filteredMaterials = useMemo(() => {
        if (!debouncedSearch.trim()) return materials;
        const q = debouncedSearch.toLowerCase();
        return materials.filter(
            (m) =>
                m.name.toLowerCase().includes(q) ||
                m.purchaseUnit.toLowerCase().includes(q) ||
                m.productionUnit.toLowerCase().includes(q)
        );
    }, [materials, debouncedSearch]);

    const modifiedCount = useMemo(() => {
        return materials.filter((m) => {
            const serverVal = String(m.lastBuyPrice ?? 0);
            const localVal = priceDrafts[m.id] ?? serverVal;
            return serverVal !== localVal;
        }).length;
    }, [materials, priceDrafts]);

    const hasChanges = modifiedCount > 0;

    const handlePriceInput = (id: string, rawVal: string) => {
        const clean = rawVal.replace(/\D/g, '');
        setPriceDrafts((prev) => ({
            ...prev,
            [id]: clean === '' ? '0' : String(parseInt(clean, 10)),
        }));
    };

    const handleResetDrafts = () => {
        const map: Record<string, string> = {};
        materials.forEach((m) => {
            map[m.id] = String(m.lastBuyPrice ?? 0);
        });
        setPriceDrafts(map);
    };

    const handleDelete = (item: MaterialRecord) => {
        if (!window.confirm(`Yakin ingin menghapus material "${item.name}"?`))
            return;
        deleteMutation.mutate(item.id);
    };

    const formatDate = (dateStr?: string | null) => {
        if (!dateStr) return '-';
        return new Date(dateStr).toLocaleDateString('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        });
    };

    return (
        <div className="space-y-4 sm:space-y-5 pb-24">
            {/* Toast Alert */}
            {toast && (
                <div
                    className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl px-4 py-3 text-xs sm:text-sm font-medium text-white shadow-xl animate-in fade-in slide-in-from-bottom-2 ${
                        toast.type === 'success'
                            ? 'bg-emerald-700'
                            : 'bg-rose-700'
                    }`}
                >
                    {toast.type === 'success' ? (
                        <CheckCircle2 size={18} />
                    ) : (
                        <AlertCircle size={18} />
                    )}
                    <span>{toast.text}</span>
                </div>
            )}

            {/* 1. Header Bar */}
            <div
                ref={headerRef}
                className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
                <div>
                    <div className="flex items-center gap-2">
                        <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-800">
                            Material Master Data
                        </h1>
                        {isFetching && !isLoading && (
                            <span className="inline-flex items-center text-xs font-medium text-slate-400">
                                <Loader2
                                    size={12}
                                    className="mr-1 animate-spin text-blue-500"
                                />
                                Updating...
                            </span>
                        )}
                    </div>
                    <p className="text-xs md:text-sm text-slate-500">
                        Manage material list, unit conversion, and last purchase price
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {hasChanges && (
                        <button
                            type="button"
                            onClick={handleResetDrafts}
                            disabled={bulkSaveMutation.isPending}
                            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                        >
                            <RotateCcw size={14} />
                            <span>Cancel ( {modifiedCount} )</span>
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={() => bulkSaveMutation.mutate()}
                        disabled={!hasChanges || bulkSaveMutation.isPending}
                        className={`hidden lg:flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors ${
                            hasChanges && !bulkSaveMutation.isPending
                                ? 'cursor-pointer bg-emerald-600 hover:bg-emerald-700'
                                : 'cursor-not-allowed bg-slate-300 text-slate-500'
                        }`}
                    >
                        {bulkSaveMutation.isPending ? (
                            <Loader2 size={15} className="animate-spin" />
                        ) : (
                            <Save size={15} />
                        )}
                        <span>
                            {bulkSaveMutation.isPending
                                ? 'Menyimpan...'
                                : hasChanges
                                  ? `Save Changes ( ${modifiedCount} )`
                                  : 'Save Changes'}
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setEditingMaterial(null);
                            setIsModalOpen(true);
                        }}
                        className="hidden lg:flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors"
                    >
                        <Plus size={16} />
                        <span>Add Material</span>
                    </button>
                </div>
            </div>

            <SearchBar search={search} setSearch={setSearch} text="Type material name..." />

            {/* 3. Tabel Master Material (Inline Edit Harga) */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                            <tr>
                                <th className="w-14 px-5 py-3.5 text-center">
                                    No.
                                </th>
                                <th className="px-5 py-3.5">Material Name</th>
                                <th className="w-44 px-5 py-3.5">Purchase Unit</th>
                                <th className="w-32 px-5 py-3.5">Prod. Unit</th>
                                <th className="w-56 px-5 py-3.5 text-right">
                                    Last Purchase Price (Rp)
                                </th>
                                <th className="w-36 px-5 py-3.5">
                                    Updated At
                                </th>
                                <th className="w-24 px-5 py-3.5 text-center">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                            {isLoading ? (
                                <tr>
                                    <td
                                        colSpan={7}
                                        className="py-16 text-center text-slate-400"
                                    >
                                        <Loader2
                                            size={24}
                                            className="mx-auto animate-spin text-blue-600"
                                        />
                                        <span className="mt-2 block text-xs">
                                            Loading material list...
                                        </span>
                                    </td>
                                </tr>
                            ) : filteredMaterials.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={7}
                                        className="py-16 text-center text-slate-400"
                                    >
                                        <Boxes
                                            size={36}
                                            className="mx-auto text-slate-300"
                                        />
                                        <p className="mt-2 text-sm font-semibold text-slate-600">
                                            Material Not Found
                                        </p>
                                        <p className="text-xs text-slate-400">
                                            Add new materials or type other keywords
                                        </p>
                                    </td>
                                </tr>
                            ) : (
                                filteredMaterials.map((item, idx) => {
                                    const serverVal = String(
                                        item.lastBuyPrice ?? 0
                                    );
                                    const currentVal =
                                        priceDrafts[item.id] ?? serverVal;
                                    const isEdited = serverVal !== currentVal;
                                    const numericDisplay =
                                        parseInt(currentVal, 10) || 0;

                                    return (
                                        <tr
                                            key={item.id}
                                            className={`transition-colors ${
                                                isEdited
                                                    ? 'bg-amber-50/60'
                                                    : 'hover:bg-slate-50/70'
                                            }`}
                                        >
                                            <td className="px-5 py-3 text-center font-medium text-slate-400">
                                                {idx + 1}
                                            </td>
                                            <td className="px-5 py-3 font-semibold text-slate-800">
                                                {item.name}
                                            </td>
                                            <td className="px-5 py-3">
                                                <div className="flex flex-col items-start gap-0.5">
                                                    <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                                                        {item.purchaseUnit}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-5 py-3">
                                                <span className="inline-flex items-center rounded-md bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700">
                                                    {item.productionUnit}
                                                </span>
                                            </td>
                                            <td className="px-5 py-2.5 text-right">
                                                <div className="inline-flex flex-col items-end">
                                                    <div className="inline-flex items-center justify-end gap-1.5">
                                                        <div className="relative w-40">
                                                            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2.5 text-[11px] font-medium text-slate-400">
                                                                Rp
                                                            </span>
                                                            <input
                                                                type="text"
                                                                inputMode="numeric"
                                                                value={
                                                                    numericDisplay
                                                                        ? numericDisplay.toLocaleString(
                                                                              'id-ID'
                                                                          )
                                                                        : '0'
                                                                }
                                                                onChange={(e) =>
                                                                    handlePriceInput(
                                                                        item.id,
                                                                        e.target
                                                                            .value
                                                                    )
                                                                }
                                                                className={`w-full rounded-lg border py-1.5 pl-8 pr-2.5 text-right text-xs font-semibold transition-all focus:outline-none focus:ring-2 ${
                                                                    isEdited
                                                                        ? 'border-amber-400 bg-white text-amber-900 focus:ring-amber-200'
                                                                        : 'border-slate-200 bg-white text-slate-800 focus:border-blue-600 focus:ring-blue-100'
                                                                }`}
                                                            />
                                                        </div>
                                                        {isEdited && (
                                                            <span
                                                                className="h-2 w-2 shrink-0 rounded-full bg-amber-500"
                                                                title="Harga diubah, klik Simpan Perubahan"
                                                            />
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-5 py-3 text-slate-500 whitespace-nowrap">
                                                {formatDate(item.lastBuyDate)}
                                            </td>
                                            <td className="px-5 py-3 text-center whitespace-nowrap">
                                                <div className="flex items-center justify-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setEditingMaterial(
                                                                item
                                                            );
                                                            setIsModalOpen(
                                                                true
                                                            );
                                                        }}
                                                        className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600 transition-colors"
                                                        title="Edit Material"
                                                    >
                                                        <Edit2 size={14} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleDelete(item)
                                                        }
                                                        className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                                                        title="Hapus Material"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* 4. Modal Tambah / Edit Info Material */}
            <MaterialModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                initialData={editingMaterial}
            />

            {/* Floating Action Buttons (Selalu tampil di Mobile & Tablet; muncul saat scroll di Desktop) */}
            <div
                className={`pointer-events-none fixed bottom-6 right-6 z-40 flex items-center gap-3 transition-all duration-200 ${
                    showFloatingActions
                        ? 'opacity-100 translate-y-0 scale-100'
                        : 'opacity-100 translate-y-0 scale-100 lg:opacity-0 lg:translate-y-3 lg:scale-90'
                }`}
            >
                {/* Floating Save Changes */}
                <button
                    type="button"
                    onClick={() => bulkSaveMutation.mutate()}
                    disabled={!hasChanges || bulkSaveMutation.isPending}
                    className={`relative flex h-14 w-14 items-center justify-center rounded-full shadow-lg active:scale-95 transition-all duration-200 focus:outline-none ${
                        showFloatingActions
                            ? 'pointer-events-auto'
                            : 'pointer-events-auto lg:pointer-events-none'
                    } ${
                        hasChanges && !bulkSaveMutation.isPending
                            ? 'cursor-pointer bg-emerald-600 text-white shadow-emerald-600/30 hover:bg-emerald-700'
                            : 'cursor-not-allowed bg-slate-200 text-slate-400 shadow-slate-300/40'
                    }`}
                    title={
                        bulkSaveMutation.isPending
                            ? 'Menyimpan...'
                            : hasChanges
                              ? `Save Changes (${modifiedCount})`
                              : 'Save Changes'
                    }
                    aria-label={
                        hasChanges
                            ? `Save Changes (${modifiedCount})`
                            : 'Save Changes'
                    }
                >
                    {bulkSaveMutation.isPending ? (
                        <Loader2 size={22} className="animate-spin" />
                    ) : (
                        <Save size={22} />
                    )}
                    {hasChanges && !bulkSaveMutation.isPending && (
                        <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white shadow-xs">
                            {modifiedCount}
                        </span>
                    )}
                </button>

                {/* Floating Add Material */}
                <button
                    type="button"
                    onClick={() => {
                        setEditingMaterial(null);
                        setIsModalOpen(true);
                    }}
                    className={`flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/30 hover:bg-blue-700 active:scale-95 transition-all duration-200 focus:outline-none ${
                        showFloatingActions
                            ? 'pointer-events-auto'
                            : 'pointer-events-auto lg:pointer-events-none'
                    }`}
                    title="Add Material"
                    aria-label="Add Material"
                >
                    <Plus size={28} />
                </button>
            </div>
        </div>
    );
};