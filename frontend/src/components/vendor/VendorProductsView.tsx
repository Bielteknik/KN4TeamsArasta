import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Copy,
  Trash2,
  Eye,
  EyeOff,
  Minus,
} from 'lucide-react';
import { Product, ProductionType } from '../../types/mall';
import { MediaFrame } from '../MediaFrame';

interface VendorProductsViewProps {
  products: Product[];
  collections: string[];
  onAddNew: () => void;
  onEditProduct: (product: Product) => void;
  onQuickUpdateProduct: (productId: string, patch: Partial<Product>) => void;
  onDuplicateProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
}

const PRODUCTION_FILTER_OPTIONS: Array<ProductionType | 'all'> = [
  'all',
  'Hazır ürün',
  'Sipariş üzerine üretim',
  'Kişiye özel üretim',
  'Toplu sipariş',
  'Ön sipariş',
];

export const VendorProductsView: React.FC<VendorProductsViewProps> = ({
  products,
  collections,
  onAddNew,
  onEditProduct,
  onQuickUpdateProduct,
  onDuplicateProduct,
  onDeleteProduct,
}) => {
  const [search, setSearch] = useState('');
  const [prodTypeFilter, setProdTypeFilter] = useState<ProductionType | 'all'>('all');
  const [collectionFilter, setCollectionFilter] = useState<string>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (prodTypeFilter !== 'all' && p.productionType !== prodTypeFilter) {
        return false;
      }
      if (collectionFilter !== 'all' && p.collectionName !== collectionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.subCraft.toLowerCase().includes(q) ||
        p.collectionName.toLowerCase().includes(q)
      );
    });
  }, [products, search, prodTypeFilter, collectionFilter]);

  const publishedCount = products.filter(
    (p) => (p.listingStatus || 'Yayında') === 'Yayında'
  ).length;
  const customizableCount = products.filter((p) => p.isCustomizable).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#D5C6AE]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#A58B68] font-semibold">
            Katalog ve Stok Yönetimi
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#20201F] mt-0.5">
            Ürünlerim
          </h1>
          <p className="text-xs text-[#34312C]/80 mt-0.5 tabular-nums">
            {products.length} toplam ürün · {publishedCount} yayında · {customizableCount}{' '}
            kişiselleştirilebilir
          </p>
        </div>

        <button
          type="button"
          onClick={onAddNew}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold hover:bg-[#34312C] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Yeni Ürün Ekle</span>
        </button>
      </div>

      {/* Filters Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#A58B68] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ürün adı, zanaat dalı veya koleksiyon ara..."
            className="w-full pl-9 pr-3 py-2 rounded-[6px] bg-[#FFFDF9] border border-[#D5C6AE] text-xs text-[#20201F] placeholder-[#34312C]/50 focus:outline-none focus:border-[#A58B68]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={prodTypeFilter}
            onChange={(e) =>
              setProdTypeFilter(e.target.value as ProductionType | 'all')
            }
            aria-label="Üretim türüne göre filtrele"
            className="px-3 py-2 rounded-[6px] bg-[#FFFDF9] border border-[#D5C6AE] text-xs text-[#20201F]"
          >
            {PRODUCTION_FILTER_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt === 'all' ? 'Tüm Üretim Türleri' : opt}
              </option>
            ))}
          </select>

          <select
            value={collectionFilter}
            onChange={(e) => setCollectionFilter(e.target.value)}
            aria-label="Koleksiyona göre filtrele"
            className="px-3 py-2 rounded-[6px] bg-[#FFFDF9] border border-[#D5C6AE] text-xs text-[#20201F]"
          >
            <option value="all">Tüm Koleksiyonlar</option>
            {collections.map((col) => (
              <option key={col} value={col}>
                {col}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Product Data Table */}
      <div className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-[#20201F]">
              Seçili kriterlere uygun ürün bulunamadı.
            </p>
            <button
              type="button"
              onClick={onAddNew}
              className="px-4 py-2 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold"
            >
              İlk Ürünü Ekle
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#D5C6AE] bg-[#F5F0E8]/70 text-[11px] uppercase tracking-[0.08em] text-[#34312C]/75">
                  <th className="py-2.5 px-4 font-semibold">Ürün</th>
                  <th className="py-2.5 px-4 font-semibold">Üretim Türü &amp; Süre</th>
                  <th className="py-2.5 px-4 font-semibold">Koleksiyon</th>
                  <th className="py-2.5 px-4 font-semibold text-center">Stok</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Fiyat</th>
                  <th className="py-2.5 px-4 font-semibold">Durum</th>
                  <th className="py-2.5 px-4 font-semibold text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D5C6AE]/60 text-xs">
                {filtered.map((prod) => {
                  const stockVal = prod.stock ?? (prod.isReadyToShip ? 8 : 5);
                  const statusVal = prod.listingStatus || 'Yayında';
                  return (
                    <tr
                      key={prod.id}
                      className="hover:bg-[#F5F0E8]/45 transition-colors"
                    >
                      <td className="py-3 px-4 align-middle">
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <MediaFrame
                            src={prod.image}
                            alt={prod.title}
                            className="w-12 h-12 rounded-[6px] border border-[#D5C6AE]/70 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-[#20201F] line-clamp-1">
                              {prod.title}
                            </p>
                            <p className="text-[11px] text-[#34312C]/75">
                              {prod.subCraft} · {prod.material}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 align-middle whitespace-nowrap">
                        <p className="font-medium text-[#20201F]">{prod.productionType}</p>
                        <p className="text-[11px] text-[#34312C]/75">
                          {prod.craftPrepTime}
                          {prod.supportsBulkOrder ? ' · Toplu Sipariş' : ''}
                        </p>
                      </td>

                      <td className="py-3 px-4 align-middle whitespace-nowrap text-[#34312C]">
                        {prod.collectionName}
                      </td>

                      <td className="py-3 px-4 align-middle whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 border border-[#D5C6AE] rounded-[6px] px-1.5 py-1 bg-[#F5F0E8]/40">
                          <button
                            type="button"
                            aria-label="Stoğu azalt"
                            onClick={() =>
                              onQuickUpdateProduct(prod.id, {
                                stock: Math.max(0, stockVal - 1),
                                listingStatus:
                                  Math.max(0, stockVal - 1) === 0
                                    ? 'Tükendi'
                                    : statusVal,
                              })
                            }
                            className="w-5 h-5 flex items-center justify-center rounded hover:bg-[#D5C6AE]/50 text-[#20201F]"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="tabular-nums w-7 text-center font-semibold text-[#20201F]">
                            {stockVal}
                          </span>
                          <button
                            type="button"
                            aria-label="Stoğu artır"
                            onClick={() =>
                              onQuickUpdateProduct(prod.id, {
                                stock: stockVal + 1,
                                listingStatus:
                                  statusVal === 'Tükendi' ? 'Yayında' : statusVal,
                              })
                            }
                            className="w-5 h-5 flex items-center justify-center rounded hover:bg-[#D5C6AE]/50 text-[#20201F]"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </td>

                      <td className="py-3 px-4 align-middle whitespace-nowrap text-right tabular-nums font-semibold text-[#20201F]">
                        {prod.price.toLocaleString('tr-TR')} ₺
                      </td>

                      <td className="py-3 px-4 align-middle whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-[4px] border text-[10px] font-semibold ${
                            statusVal === 'Yayında'
                              ? 'bg-[#16A34A]/10 text-[#15803D] border-[#16A34A]/30'
                              : statusVal === 'Tükendi'
                                ? 'bg-[#DC2626]/10 text-[#B91C1C] border-[#DC2626]/30'
                                : 'bg-[#34312C]/10 text-[#34312C] border-[#D5C6AE]'
                          }`}
                        >
                          {statusVal}
                        </span>
                      </td>

                      <td className="py-3 px-4 align-middle whitespace-nowrap text-right">
                        {confirmDeleteId === prod.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteProduct(prod.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 rounded-[4px] bg-[#B91C1C] text-white text-[11px] font-semibold"
                            >
                              Sil
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-[4px] border border-[#D5C6AE] text-[11px] text-[#34312C]"
                            >
                              Vazgeç
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditProduct(prod)}
                              title="Ürünü Düzenle"
                              className="p-1.5 rounded-[6px] text-[#34312C] hover:bg-[#D5C6AE]/40 hover:text-[#20201F]"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onQuickUpdateProduct(prod.id, {
                                  listingStatus:
                                    statusVal === 'Yayında' ? 'Taslak' : 'Yayında',
                                })
                              }
                              title={statusVal === 'Yayında' ? 'Taslağa Al' : 'Yayınla'}
                              className="p-1.5 rounded-[6px] text-[#34312C] hover:bg-[#D5C6AE]/40 hover:text-[#20201F]"
                            >
                              {statusVal === 'Yayında' ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDuplicateProduct(prod)}
                              title="Ürünü Çoğalt"
                              className="p-1.5 rounded-[6px] text-[#34312C] hover:bg-[#D5C6AE]/40 hover:text-[#20201F]"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(prod.id)}
                              title="Ürünü Sil"
                              className="p-1.5 rounded-[6px] text-[#B91C1C]/80 hover:bg-[#DC2626]/10 hover:text-[#B91C1C]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
