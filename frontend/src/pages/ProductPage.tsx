import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios, { AxiosError } from 'axios';
import {
    Package,
    Plus,
    Edit2,
    Trash2,
    Loader2,
    Tag,
    UploadCloud,
    AlertTriangle,
    ArrowRight,
    X,
} from 'lucide-react';
import { productApi } from '../api/product';
import { ProductFormData } from '../validation/product.validation';
import { Product } from '../types/product.type';
import { ProductModal } from '../components/products/ProductModal';
import { MassUploadModal } from '../components/products/MassUploadModal';
import { SearchBar } from '@/components/common/SearchBar';
import { ConfirmDeleteModal } from '@/components/common/ConfirmDeleteModal';

export const ProductsPage: React.FC = () => {
    const queryClient = useQueryClient();
    const [search, setSearch] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isMassUploadOpen, setIsMassUploadOpen] = useState(false);
    const [isFabOpen, setIsFabOpen] = useState(false);
    const [isHeaderOutOfView, setIsHeaderOutOfView] = useState(false);
    const massMenuRef = useRef<HTMLDivElement>(null);
    const headerRef = useRef<HTMLDivElement>(null);
    const fabRef = useRef<HTMLDivElement>(null);

    const [productToDelete, setProductToDelete] = useState<{
        id: string;
        name: string;
    } | null>(null);
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [serverError, setServerError] = useState<string | null>(null);
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    // State kontrol modal notifikasi perubahan HPP
    const [isCostAlertOpen, setIsCostAlertOpen] = useState(false);

    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedSearch(search);
        }, 300);
        return () => clearTimeout(handler);
    }, [search]);

    // Pantau apakah header dengan tombol aksi utama sudah ter-scroll keluar dari viewport
    useEffect(() => {
        const el = headerRef.current;
        if (!el) return;

        const scrollRoot = el.closest('main');
        const observer = new IntersectionObserver(
            ([entry]) => {
                const outOfView = !entry.isIntersecting;
                setIsHeaderOutOfView(outOfView);
                if (!outOfView) {
                    setIsFabOpen(false);
                }
            },
            {
                root: scrollRoot,
                threshold: 0,
            }
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    // Tutup menu branch FAB saat klik di luar atau tekan Escape
    useEffect(() => {
        if (!isFabOpen) return;

        const handleClickOutside = (event: MouseEvent) => {
            if (fabRef.current && !fabRef.current.contains(event.target as Node)) {
                setIsFabOpen(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setIsFabOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isFabOpen]);

    const showToast = (msg: string) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(null), 3000);
    };

    // 1. Fetch Produk
    const { data: products = [], isLoading } = useQuery({
        queryKey: ['products', debouncedSearch],
        queryFn: () => productApi.getAll(debouncedSearch),
    });

    // 2. Fetch Notifikasi Perubahan HPP yang belum dibaca
    const { data: costAlerts = [] } = useQuery({
        queryKey: ['product-cost-alerts'],
        queryFn: () => productApi.getCostAlerts(),
    });

    // Otomatis buka modal 1x saat halaman Products dibuka jika ada perubahan HPP baru
    useEffect(() => {
        if (costAlerts.length > 0) {
            setIsCostAlertOpen(true);
        }
    }, [costAlerts.length]);

    // Mutasi Dismiss Notifikasi HPP (klik OK atau Close X)
    const dismissAlertsMutation = useMutation({
        mutationFn: () => productApi.dismissCostAlerts(),
        onSuccess: () => {
            setIsCostAlertOpen(false);
            queryClient.invalidateQueries({ queryKey: ['product-cost-alerts'] });
        },
        onError: () => {
            setIsCostAlertOpen(false);
        },
    });

    const handleCloseCostAlert = () => {
        if (dismissAlertsMutation.isPending) return;
        dismissAlertsMutation.mutate();
    };

    // 3. Mutasi Simpan Single Produk
    const saveMutation = useMutation({
        mutationFn: async (formData: ProductFormData) => {
            if (selectedProduct) {
                return await productApi.update(selectedProduct.id, formData);
            }
            return await productApi.create(formData);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['price-matrix-under-cost'] });
            showToast(
                selectedProduct
                    ? 'Data produk berhasil diperbarui'
                    : 'Produk baru berhasil ditambahkan'
            );
            setIsModalOpen(false);
        },
        onError: (err: unknown) => {
            if (err instanceof AxiosError && err.response?.data?.message) {
                setServerError(err.response.data.message);
            } else {
                setServerError('Gagal memproses data produk');
            }
        },
    });

    // 4. Mutasi Mass Upload Produk
    const massUploadMutation = useMutation({
        mutationFn: async (items: ProductFormData[]) => productApi.createMany(items),
        onSuccess: (res) => {
            queryClient.invalidateQueries({ queryKey: ['products'] });
            showToast(`${res.length} produk berhasil didaftarkan secara massal`);
            setIsMassUploadOpen(false);
        },
        onError: (err: unknown) => {
            if (axios.isAxiosError(err)) {
                const serverMsg = err.response?.data?.message;
                if (serverMsg) {
                    alert(serverMsg);
                    return;
                }
                const status = err.response?.status;
                const detail = status
                    ? `HTTP ${status} (${err.response?.statusText || 'Error'})`
                    : err.code || err.message || 'Network Error';
                alert(
                    `Terjadi kesalahan saat memproses pendaftaran massal produk: ${detail}`
                );
            } else {
                const detail = err instanceof Error ? err.message : '';
                alert(
                    detail
                        ? `Terjadi kesalahan saat memproses pendaftaran massal produk: ${detail}`
                        : 'Terjadi kesalahan saat memproses pendaftaran massal produk.'
                );
            }
        },
    });

    // 5. Mutasi Hapus
    const deleteMutation = useMutation({
        mutationFn: (id: string) => productApi.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['products'] });
            queryClient.invalidateQueries({ queryKey: ['price-matrix-under-cost'] });
            showToast('Produk berhasil dihapus');
        },
        onError: (err: unknown) => {
            if (err instanceof AxiosError && err.response?.data?.message) {
                alert(err.response.data.message);
            } else {
                alert('Gagal menghapus produk');
            }
        },
    });

    const handleOpenCreateModal = () => {
        setSelectedProduct(null);
        setServerError(null);
        setIsModalOpen(true);
    };

    const handleOpenEditModal = (prod: Product) => {
        setSelectedProduct(prod);
        setServerError(null);
        setIsModalOpen(true);
    };

    const handleFormSubmit = async (formData: ProductFormData) => {
        setServerError(null);
        await saveMutation.mutateAsync(formData);
    };

    const handleDeleteClick = (id: string, name: string) => {
        setProductToDelete({ id, name });
    };

    const handleConfirmDelete = () => {
        if (productToDelete) {
            deleteMutation.mutate(productToDelete.id, {
                onSettled: () => {
                    setProductToDelete(null);
                },
            });
        }
    };

    const formatIDR = (val?: number) =>
        Number(val || 0).toLocaleString('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        });

    return (
        <div className="space-y-6 pb-24">
            {toastMessage && (
                <div className="fixed bottom-6 right-6 z-50 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg animate-in fade-in">
                    {toastMessage}
                </div>
            )}

            <div
                ref={headerRef}
                className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
            >
                <div>
                    <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-800">
                        Product Master Data
                    </h1>
                    <p className="text-xs md:text-sm text-slate-500">
                        Manage product catalog, base units, and wholesale packaging ratios
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    {/* Tombol Opsi Mass Upload */}
                    <div className="relative hidden sm:block" ref={massMenuRef}>
                        <button
                            type="button"
                            onClick={() => setIsMassUploadOpen(!isMassUploadOpen)}
                            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-xs hover:bg-slate-50 transition-colors"
                        >
                            <UploadCloud size={16} className="text-slate-500" />
                            <span>Mass Upload</span>
                        </button>
                    </div>

                    {/* Tombol Add New Product */}
                    <button
                        type="button"
                        onClick={handleOpenCreateModal}
                        className="hidden md:flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors cursor-pointer"
                    >
                        <Plus size={18} />
                        <span>Add New Product</span>
                    </button>
                </div>
            </div>

            <SearchBar
                search={search}
                setSearch={setSearch}
                text="Search SKU or Product Name..."
            />

            {/* Tabel Produk */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            <tr>
                                <th className="w-12 px-4 py-3.5 text-center">No.</th>
                                <th className="px-6 py-3.5">Product Name</th>
                                <th className="px-6 py-3.5">Sales UOM</th>
                                <th className="px-6 py-3.5">HPP per Base Unit</th>
                                <th className="px-6 py-3.5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={5} className="py-12 text-center text-slate-400">
                                        <Loader2 size={24} className="mx-auto animate-spin text-blue-600" />
                                        <span className="mt-2 block text-xs">Loading Product Catalog...</span>
                                    </td>
                                </tr>
                            ) : products.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="py-12 text-center text-slate-400">
                                        <Package size={32} className="mx-auto text-slate-300" />
                                        <p className="mt-2 text-sm">No product registered.</p>
                                    </td>
                                </tr>
                            ) : (
                                products.map((prod, index) => {
                                    const secondaryUnits =
                                        prod.units?.filter(
                                            (u) => Number(u.conversionQty) > 1
                                        ) || [];

                                    return (
                                        <tr key={prod.id} className="hover:bg-slate-50/70 transition-colors">
                                            <td className="px-4 py-4 text-center font-medium text-slate-500">
                                                {index + 1}
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="font-semibold text-slate-800 text-xs lg:text-sm">
                                                    {prod.name}
                                                </div>
                                                <div className="font-mono text-[12px] text-blue-600">
                                                    {prod.code}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className="inline-flex items-center rounded-md gap-1 border border-emerald-100 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                                                        <Tag size={11} className="text-blue-400" />
                                                        <strong>{prod.baseUnit}</strong>
                                                    </span>
                                                    {secondaryUnits.map((u) => (
                                                        <span
                                                            key={u.id}
                                                            className="inline-flex items-center gap-1 rounded-md border border-blue-100 bg-blue-50 px-2 py-0.5 text-xs text-blue-700"
                                                        >
                                                            <Tag size={11} className="text-blue-400" />
                                                            <span>
                                                                <strong>{u.unitName}</strong> ({u.conversionQty} {prod.baseUnit})
                                                            </span>
                                                        </span>
                                                    ))}
                                                </div>
                                            </td>
                                            <td className="px-5 py-3.5 text-left font-semibold text-slate-800">
                                                {formatIDR(prod.costPrice)}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenEditModal(prod)}
                                                        className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 transition-colors"
                                                        title="Edit Produk"
                                                    >
                                                        <Edit2 size={16} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteClick(prod.id, prod.name)}
                                                        disabled={deleteMutation.isPending}
                                                        className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors disabled:opacity-50"
                                                        title="Hapus Produk"
                                                    >
                                                        <Trash2 size={16} />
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

            {/* Modal Informasi Perubahan HPP Otomatis */}
            {isCostAlertOpen && costAlerts.length > 0 && (
                <div className="fixed inset-0 z-70 flex items-center justify-center p-4">
                    <div
                        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity"
                        onClick={handleCloseCostAlert}
                    />
                    <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95 max-h-[85vh] flex flex-col">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2.5">
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
                                    <AlertTriangle size={20} />
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-slate-800">
                                        Perubahan HPP Otomatis
                                    </h3>
                                    <p className="text-[11px] text-slate-500">
                                        HPP produk berikut diperbarui karena perubahan harga material
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={handleCloseCostAlert}
                                disabled={dismissAlertsMutation.isPending}
                                className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="mt-4 flex-1 overflow-y-auto space-y-2.5 pr-1">
                            {costAlerts.map((alert) => {
                                const isIncrease = alert.newCostPrice > alert.oldCostPrice;
                                return (
                                    <div
                                        key={alert.id}
                                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <div className="font-bold text-slate-800">
                                                    {alert.product.name}
                                                </div>
                                                <div className="font-mono text-[11px] text-blue-600">
                                                    {alert.product.code}
                                                </div>
                                            </div>
                                            <span
                                                className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                                    isIncrease
                                                        ? 'bg-rose-100 text-rose-700'
                                                        : 'bg-emerald-100 text-emerald-700'
                                                }`}
                                            >
                                                {isIncrease ? 'NAIK' : 'TURUN'}
                                            </span>
                                        </div>

                                        <div className="mt-2 flex items-center gap-2 text-xs">
                                            <span className="font-medium text-slate-500 line-through">
                                                {formatIDR(alert.oldCostPrice)}
                                            </span>
                                            <ArrowRight size={13} className="text-slate-400" />
                                            <span className="font-bold text-slate-900">
                                                {formatIDR(alert.newCostPrice)}
                                            </span>
                                            <span className="text-[11px] text-slate-400">
                                                / {alert.product.baseUnit}
                                            </span>
                                        </div>

                                        <div className="mt-1.5 text-[11px] text-slate-500">
                                            Material pemicu:{' '}
                                            <strong className="text-slate-700">
                                                {alert.triggerMaterials}
                                            </strong>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="mt-5 flex items-center justify-end border-t border-slate-100 pt-4">
                            <button
                                type="button"
                                onClick={handleCloseCostAlert}
                                disabled={dismissAlertsMutation.isPending}
                                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition-colors disabled:opacity-50"
                            >
                                {dismissAlertsMutation.isPending && (
                                    <Loader2 size={13} className="animate-spin" />
                                )}
                                <span>OK</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Tambah/Edit Tunggal */}
            {isModalOpen && (
                <ProductModal
                    key={selectedProduct?.id ?? 'create'}
                    isOpen={isModalOpen}
                    onClose={() => {
                        setIsModalOpen(false);
                        setSelectedProduct(null);
                    }}
                    onSubmit={handleFormSubmit}
                    initialData={selectedProduct}
                    serverError={serverError}
                />
            )}

            {/* Modal Mass Upload Excel */}
            <MassUploadModal
                isOpen={isMassUploadOpen}
                onClose={() => setIsMassUploadOpen(false)}
                onSubmit={async (data: ProductFormData[]) => {
                    await massUploadMutation.mutateAsync(data);
                }}
                isLoading={massUploadMutation.isPending}
            />

            {/* Modal Konfirmasi Hapus */}
            <ConfirmDeleteModal
                title="Delete Product"
                message={
                    <span className="text-sm">
                        Are you sure you want to delete product <br />
                        <strong>{productToDelete?.name}</strong>?
                    </span>
                }
                onClose={() => setProductToDelete(null)}
                onConfirm={handleConfirmDelete}
                isLoading={deleteMutation.isPending}
                isOpen={!!productToDelete}
            />

            {/* Floating Action Button with Speed-Dial Branch Menu */}
            <div
                ref={fabRef}
                className={`pointer-events-none fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3 transition-all duration-200 ${
                    isHeaderOutOfView
                        ? 'opacity-100 translate-y-0 scale-100'
                        : 'opacity-100 translate-y-0 scale-100 md:opacity-0 md:translate-y-3 md:scale-90'
                }`}
            >
                {/* Branch Buttons */}
                <div
                    className={`flex flex-col items-end gap-2.5 transition-all duration-200 origin-bottom-right ${
                        isFabOpen
                            ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto'
                            : 'opacity-0 translate-y-3 scale-90 pointer-events-none'
                    }`}
                    aria-hidden={!isFabOpen}
                >
                    <button
                        type="button"
                        onClick={() => {
                            setIsFabOpen(false);
                            setIsMassUploadOpen(true);
                        }}
                        tabIndex={isFabOpen ? 0 : -1}
                        className="flex cursor-pointer items-center gap-2.5 rounded-full border border-slate-200 bg-white py-2 pl-4 pr-2.5 text-sm font-semibold text-slate-700 shadow-lg hover:bg-slate-50 active:scale-95 transition-all"
                    >
                        <span>Mass Upload</span>
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                            <UploadCloud size={17} />
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setIsFabOpen(false);
                            handleOpenCreateModal();
                        }}
                        tabIndex={isFabOpen ? 0 : -1}
                        className="flex cursor-pointer items-center gap-2.5 rounded-full border border-blue-100 bg-white py-2 pl-4 pr-2.5 text-sm font-semibold text-blue-700 shadow-lg hover:bg-blue-50 active:scale-95 transition-all"
                    >
                        <span>Add New Product</span>
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-white">
                            <Plus size={18} />
                        </span>
                    </button>
                </div>

                {/* Main (+) FAB Trigger */}
                <button
                    type="button"
                    onClick={() => setIsFabOpen((prev) => !prev)}
                    className={`flex h-14 w-14 cursor-pointer items-center justify-center rounded-full text-white shadow-lg active:scale-95 transition-all duration-200 focus:outline-none ${
                        isHeaderOutOfView
                            ? 'pointer-events-auto'
                            : 'pointer-events-auto md:pointer-events-none'
                    } ${
                        isFabOpen
                            ? 'bg-slate-800 shadow-slate-800/30 hover:bg-slate-900'
                            : 'bg-blue-600 shadow-blue-600/30 hover:bg-blue-700'
                    }`}
                    title={isFabOpen ? 'Close Menu' : 'Product Actions'}
                    aria-label={isFabOpen ? 'Close Menu' : 'Product Actions'}
                    aria-expanded={isFabOpen}
                >
                    <Plus
                        size={28}
                        className={`transition-transform duration-200 ${
                            isFabOpen ? 'rotate-45' : 'rotate-0'
                        }`}
                    />
                </button>
            </div>
        </div>
    );
};