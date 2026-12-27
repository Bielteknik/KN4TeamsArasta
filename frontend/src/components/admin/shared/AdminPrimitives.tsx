import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Database,
  Lock,
  Search,
  X,
} from 'lucide-react';

// ============================================================
// FLAT SEMANTIC STATUS TAG (NO PILLS, NO GRADIENTS, NO PULSE)
// ============================================================

export type AdminStatusTone =
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral';

const TONE_CLASSES: Record<AdminStatusTone, string> = {
  success: 'bg-[#ECFDF5] text-[#166534] border-[#BBF7D0]',
  warning: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
  danger: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
  info: 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]',
  neutral: 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]',
};

export const AdminStatusTag: React.FC<{
  label: string;
  tone?: AdminStatusTone;
  className?: string;
}> = ({ label, tone = 'neutral', className = '' }) => (
  <span
    className={`inline-flex items-center px-2 py-0.5 rounded-[6px] border text-[11px] font-semibold leading-tight whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
  >
    {label}
  </span>
);

// ============================================================
// COMPACT KPI CARD (8px RADIUS, FLAT 1px BORDER, TABULAR NUMS)
// ============================================================

export const AdminKpiCard: React.FC<{
  label: string;
  value: string;
  subtext?: string;
  tone?: AdminStatusTone;
  icon?: React.ReactNode;
  onClick?: () => void;
}> = ({ label, value, subtext, tone = 'neutral', icon, onClick }) => {
  const accentBorder =
    tone === 'success'
      ? 'border-l-[#16A34A]'
      : tone === 'warning'
        ? 'border-l-[#D97706]'
        : tone === 'danger'
          ? 'border-l-[#DC2626]'
          : tone === 'info'
            ? 'border-l-[#2563EB]'
            : 'border-l-[#0F172A]';

  const content = (
    <div
      className={`bg-[#FFFFFF] border border-[#E2E8F0] border-l-[3px] ${accentBorder} rounded-[8px] p-3.5 text-left transition-colors ${
        onClick ? 'hover:border-[#94A3B8] cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#475569] leading-snug">
          {label}
        </span>
        {icon && <span className="text-[#64748B] shrink-0">{icon}</span>}
      </div>
      <div className="mt-2 text-xl sm:text-2xl font-extrabold text-[#0F172A] tabular-nums tracking-tight leading-none">
        {value}
      </div>
      {subtext && (
        <p className="mt-1.5 text-[11px] text-[#64748B] leading-snug">
          {subtext}
        </p>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="w-full text-left">
        {content}
      </button>
    );
  }
  return content;
};

// ============================================================
// HONEST DEMO / ARCHITECTURE BOUNDARY BANNER
// ============================================================

export const AdminDemoNoticeBanner: React.FC<{
  compact?: boolean;
  message?: string;
}> = ({
  compact = false,
  message = 'İstemci taraflı prototip verileri (localStorage) kullanılmaktadır. Gerçek merkezi yetki doğrulaması, ödeme/kargo entegrasyonu ve denetim kaydı kalıcılığı ASP.NET Core (.NET 10) + EF Core + PostgreSQL sunucu katmanında devreye alınacaktır.',
}) => (
  <div
    className={`bg-[#FFFFFF] border border-[#CBD5E1] rounded-[8px] flex items-start gap-2.5 text-[#334155] ${
      compact ? 'px-3 py-2 text-[11px]' : 'px-3.5 py-2.5 text-xs'
    }`}
  >
    <Database className="w-4 h-4 text-[#0F172A] shrink-0 mt-0.5" />
    <div className="min-w-0 leading-relaxed">
      <span className="font-bold text-[#0F172A] mr-1.5">
        Demo / Ön Yüz Prototip Katmanı:
      </span>
      <span>{message}</span>
    </div>
  </div>
);

// ============================================================
// PERMISSION DENIED INLINE NOTICE
// ============================================================

export const AdminPermissionNotice: React.FC<{
  requiredPermission: string;
  roleName: string;
}> = ({ requiredPermission, roleName }) => (
  <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-[8px] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#92400E]">
    <Lock className="w-4 h-4 shrink-0 mt-0.5" />
    <p className="leading-relaxed">
      <span className="font-bold">Yetki Kısıtı:</span> Aktif rolünüz ({roleName})
      bu işlem için gereken{' '}
      <code className="font-mono text-[11px] bg-[#FEF3C7] px-1 py-0.5 rounded-[4px]">
        {requiredPermission}
      </code>{' '}
      yetkisine sahip değildir.
    </p>
  </div>
);

// ============================================================
// REUSABLE FILTER BAR + HORIZONTALLY SCROLLABLE DATA TABLE
// ============================================================

export interface AdminTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  minWidthClass?: string;
  render: (row: T) => React.ReactNode;
}

export interface AdminDataTableProps<T> {
  rows: T[];
  columns: AdminTableColumn<T>[];
  rowKey: (row: T) => string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  filterSlot?: React.ReactNode;
  actionSlot?: React.ReactNode;
  pageSize?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  isLoading?: boolean;
  onRowClick?: (row: T) => void;
  selectedRowId?: string | null;
}

export function AdminDataTable<T>({
  rows,
  columns,
  rowKey,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Ara...',
  filterSlot,
  actionSlot,
  pageSize = 10,
  emptyTitle = 'Kayıt bulunamadı',
  emptyDescription = 'Seçili filtre veya arama kriterlerine uygun kayıt yer almıyor.',
  isLoading = false,
  onRowClick,
  selectedRowId,
}: AdminDataTableProps<T>) {
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [rows.length, searchValue]);

  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, safePage, pageSize]);

  return (
    <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] overflow-hidden">
      {(onSearchChange || filterSlot || actionSlot) && (
        <div className="px-3.5 py-2.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
            {onSearchChange && (
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchValue ?? ''}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="w-full pl-8 pr-3 py-1.5 h-[34px] rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#0F172A]"
                />
              </div>
            )}
            {filterSlot}
          </div>
          {actionSlot && (
            <div className="flex items-center gap-2 shrink-0">{actionSlot}</div>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="p-8 text-center text-xs text-[#64748B]">
          Veriler yükleniyor...
        </div>
      ) : rows.length === 0 ? (
        <div className="p-10 text-center">
          <p className="text-sm font-bold text-[#0F172A]">{emptyTitle}</p>
          <p className="text-xs text-[#64748B] mt-1">{emptyDescription}</p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      scope="col"
                      className={`px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-[0.05em] text-[#475569] whitespace-nowrap ${
                        col.align === 'right'
                          ? 'text-right'
                          : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                      } ${col.minWidthClass ?? ''}`}
                    >
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs text-[#0F172A]">
                {paginatedRows.map((row) => {
                  const id = rowKey(row);
                  const isSelected = selectedRowId === id;
                  return (
                    <tr
                      key={id}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      className={`transition-colors ${
                        isSelected
                          ? 'bg-[#EFF6FF]'
                          : 'hover:bg-[#F8FAFC] bg-[#FFFFFF]'
                      } ${onRowClick ? 'cursor-pointer' : ''}`}
                    >
                      {columns.map((col) => (
                        <td
                          key={col.key}
                          className={`px-3.5 py-2.5 align-middle ${
                            col.align === 'right'
                              ? 'text-right'
                              : col.align === 'center'
                                ? 'text-center'
                                : 'text-left'
                          }`}
                        >
                          {col.render(row)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="px-3.5 py-2 border-t border-[#E2E8F0] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#475569]">
            <span className="tabular-nums">
              Toplam <strong className="text-[#0F172A]">{rows.length}</strong>{' '}
              kayıttan{' '}
              <strong className="text-[#0F172A]">
                {(safePage - 1) * pageSize + 1}–
                {Math.min(safePage * pageSize, rows.length)}
              </strong>{' '}
              arası gösteriliyor
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Önceki sayfa"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] text-[#0F172A] font-semibold disabled:opacity-40 hover:bg-[#F1F5F9]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Önceki</span>
              </button>
              <span className="px-2 font-semibold text-[#0F172A] tabular-nums">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Sonraki sayfa"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] text-[#0F172A] font-semibold disabled:opacity-40 hover:bg-[#F1F5F9]"
              >
                <span>Sonraki</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ============================================================
// REUSABLE DETAIL DRAWER (RIGHT SLIDE-OVER, INDEPENDENT SCROLL)
// ============================================================

export const AdminDetailDrawer: React.FC<{
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
  widthClass?: string;
}> = ({
  open,
  title,
  subtitle,
  onClose,
  footer,
  children,
  widthClass = 'max-w-2xl',
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex justify-end bg-[#0F172A]/50"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`w-full ${widthClass} bg-[#FFFFFF] h-full flex flex-col border-l border-[#CBD5E1] shadow-xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-[#0F172A] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[#475569] mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Detay penceresini kapat"
            className="p-1.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-[#334155] hover:bg-[#F1F5F9] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">{children}</div>

        {footer && (
          <div className="px-5 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================
// REUSABLE CONFIRMATION / REASON MODAL (REJECT, SUSPEND, APPROVE)
// ============================================================

export const AdminConfirmModal: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  confirmTone?: 'primary' | 'danger' | 'success';
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}> = ({
  open,
  title,
  description,
  confirmLabel,
  confirmTone = 'primary',
  requireReason = false,
  reasonLabel = 'İşlem Gerekçesi (Zorunlu)',
  reasonPlaceholder = 'Denetim kaydına eklenecek açık ve somut gerekçeyi yazınız...',
  onCancel,
  onConfirm,
}) => {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason('');
      setError(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (requireReason && trimmed.length < 8) {
      setError('Lütfen en az 8 karakter uzunluğunda açık bir gerekçe giriniz.');
      return;
    }
    onConfirm(trimmed);
  };

  const confirmBtnClass =
    confirmTone === 'danger'
      ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-[#FFFFFF]'
      : confirmTone === 'success'
        ? 'bg-[#16A34A] hover:bg-[#15803D] text-[#FFFFFF]'
        : 'bg-[#0F172A] hover:bg-[#1E293B] text-[#FFFFFF]';

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-[#0F172A]/60"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onCancel}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#FFFFFF] border border-[#CBD5E1] rounded-[8px] overflow-hidden shadow-xl"
      >
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {confirmTone === 'danger' && (
              <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
            )}
            <h3 className="text-sm font-extrabold text-[#0F172A]">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Pencereyi kapat"
            className="p-1 rounded-[6px] text-[#64748B] hover:bg-[#E2E8F0]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5">
          <p className="text-xs text-[#334155] leading-relaxed">{description}</p>

          {requireReason && (
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-[0.04em] text-[#334155] mb-1.5">
                {reasonLabel}
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={reasonPlaceholder}
                className="w-full px-3 py-2 rounded-[8px] border border-[#CBD5E1] text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#0F172A]"
              />
              {error && (
                <p className="text-[11px] font-semibold text-[#DC2626] mt-1">
                  {error}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold text-[#334155] hover:bg-[#F1F5F9]"
          >
            Vazgeç
          </button>
          <button
            type="submit"
            className={`px-4 py-2 rounded-[8px] text-xs font-bold transition-colors ${confirmBtnClass}`}
          >
            {confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
};
