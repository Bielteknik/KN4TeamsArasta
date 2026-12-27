import React, { useMemo, useState } from 'react';
import {
  Ban,
  Eye,
  Heart,
  Mail,
  MessageSquare,
  PauseCircle,
  Phone,
  RotateCcw,
  ShoppingBag,
  StickyNote,
} from 'lucide-react';
import {
  AdminCustomerAccountStatus,
  AdminCustomerRecord,
  AdminUserSession,
} from '../../types/admin';
import {
  ArtisanStore,
  CustomerMessageThread,
  MasterOrder,
  Product,
} from '../../types/mall';
import { hasAdminPermission } from '../../utils/adminRbac';
import {
  deriveMasterOrderStatus,
  formatKurusTRY,
} from '../../utils/commerce';
import {
  AdminConfirmModal,
  AdminDataTable,
  AdminDemoNoticeBanner,
  AdminDetailDrawer,
  AdminPermissionNotice,
  AdminStatusTag,
  AdminTableColumn,
} from './shared/AdminPrimitives';

interface AdminCustomersViewProps {
  session: AdminUserSession;
  customers: AdminCustomerRecord[];
  orders: MasterOrder[];
  products: Product[];
  stores: ArtisanStore[];
  messageThreads: CustomerMessageThread[];
  onUpdateCustomerStatus: (
    customerId: string,
    nextStatus: AdminCustomerAccountStatus,
    reason: string
  ) => void;
  onAddCustomerNote: (customerId: string, noteText: string) => void;
}

export const AdminCustomersView: React.FC<AdminCustomersViewProps> = ({
  session,
  customers,
  orders,
  products,
  stores,
  messageThreads,
  onUpdateCustomerStatus,
  onAddCustomerNote,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(
    null
  );
  const [noteInput, setNoteInput] = useState('');
  const [statusModal, setStatusModal] = useState<{
    customer: AdminCustomerRecord;
    nextStatus: AdminCustomerAccountStatus;
  } | null>(null);

  const canEdit = hasAdminPermission(session, 'musteriler', 'edit');

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr');
    return customers.filter((c) => {
      if (statusFilter !== 'all' && c.accountStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        c.fullName.toLocaleLowerCase('tr').includes(q) ||
        c.email.toLocaleLowerCase('tr').includes(q) ||
        c.city.toLocaleLowerCase('tr').includes(q) ||
        c.phone.toLocaleLowerCase('tr').includes(q)
      );
    });
  }, [customers, statusFilter, search]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId]
  );

  const getCustomerOrders = (customer: AdminCustomerRecord) =>
    customer.isLiveActiveCustomer ? orders : [];

  const getCustomerThreads = (customer: AdminCustomerRecord) =>
    customer.isLiveActiveCustomer ? messageThreads : [];

  const columns: AdminTableColumn<AdminCustomerRecord>[] = [
    {
      key: 'customer',
      header: 'Müşteri',
      minWidthClass: 'min-w-[220px]',
      render: (c) => (
        <div>
          <div className="flex items-center gap-1.5">
            <p className="font-bold text-[#0F172A]">{c.fullName}</p>
            {c.isLiveActiveCustomer && (
              <AdminStatusTag label="Aktif Oturum" tone="info" />
            )}
          </div>
          <p className="text-[11px] text-[#64748B] font-mono">{c.email}</p>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Telefon / Şehir',
      render: (c) => (
        <div>
          <p className="text-[#0F172A] tabular-nums">{c.phone}</p>
          <p className="text-[11px] text-[#64748B]">{c.city}</p>
        </div>
      ),
    },
    {
      key: 'orders',
      header: 'Sipariş / Favori',
      align: 'right',
      render: (c) => {
        const custOrders = getCustomerOrders(c);
        return (
          <div className="tabular-nums">
            <p className="font-bold text-[#0F172A]">
              {custOrders.length} sipariş
            </p>
            <p className="text-[11px] text-[#64748B]">
              {c.favoriteProductIds.length} favori · {c.followedStoreIds.length}{' '}
              takip
            </p>
          </div>
        );
      },
    },
    {
      key: 'channel',
      header: 'Doğrulama',
      render: (c) => (
        <div className="space-y-0.5">
          <AdminStatusTag
            label={c.emailVerified ? 'E-posta Doğrulandı' : 'E-posta Bekliyor'}
            tone={c.emailVerified ? 'success' : 'warning'}
          />
          <p className="text-[10px] text-[#64748B]">SMS Kapalı</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Hesap Durumu',
      render: (c) => (
        <AdminStatusTag
          label={c.accountStatus === 'active' ? 'Aktif' : 'Askıya Alındı'}
          tone={c.accountStatus === 'active' ? 'success' : 'danger'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'İşlem',
      align: 'right',
      render: (c) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedCustomerId(c.id);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] text-[11px] font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Profili İncele</span>
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold text-[#0F172A] tracking-tight">
            Müşteri Yönetimi
          </h1>
          <p className="text-xs text-[#475569] mt-0.5">
            Müşteri profilleri, sipariş/iade geçmişi, favoriler, mesajlar,
            yönetici iç notları ve gerekçeli hesap durumu işlemleri.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <AdminStatusTag label="E-posta Kanalı Aktif" tone="success" />
          <AdminStatusTag label="SMS Kapalı" tone="danger" />
        </div>
      </div>

      <AdminDemoNoticeBanner
        compact
        message="İletişim politikası: E-posta tek doğrulama/iletişim kanalıdır (gerçek SMTP gönderimi bağlı değildir), telefon yalnızca profil bilgisidir, SMS tamamen kapalıdır."
      />

      {!canEdit && (
        <AdminPermissionNotice
          requiredPermission="musteriler:edit"
          roleName={session.role.name}
        />
      )}

      <AdminDataTable
        rows={filteredCustomers}
        columns={columns}
        rowKey={(c) => c.id}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Müşteri adı, e-posta, telefon veya şehir ara..."
        selectedRowId={selectedCustomerId}
        onRowClick={(c) => setSelectedCustomerId(c.id)}
        filterSlot={
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value as 'all' | 'active' | 'suspended'
              )
            }
            aria-label="Hesap durumu filtresi"
            className="h-[34px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs text-[#0F172A]"
          >
            <option value="all">Tüm Hesap Durumları</option>
            <option value="active">Aktif Hesaplar</option>
            <option value="suspended">Askıya Alınanlar</option>
          </select>
        }
      />

      {/* Customer Detail Drawer */}
      <AdminDetailDrawer
        open={Boolean(selectedCustomer)}
        title={selectedCustomer?.fullName ?? ''}
        subtitle={
          selectedCustomer
            ? `${selectedCustomer.email} · Üyelik: ${selectedCustomer.joinedAt}`
            : undefined
        }
        onClose={() => setSelectedCustomerId(null)}
        widthClass="max-w-3xl"
        footer={
          selectedCustomer ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-[#64748B]">
                Kritik hesap işlemlerinde zorunlu gerekçe denetim kaydına yazılır.
              </span>
              {selectedCustomer.accountStatus === 'active' ? (
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() =>
                    setStatusModal({
                      customer: selectedCustomer,
                      nextStatus: 'suspended',
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] text-xs font-bold text-[#991B1B] hover:bg-[#FEE2E2] disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <PauseCircle className="w-3.5 h-3.5" />
                  <span>Hesabı Askıya Al</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() =>
                    setStatusModal({
                      customer: selectedCustomer,
                      nextStatus: 'active',
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-[#16A34A] hover:bg-[#15803D] text-[#FFFFFF] text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Hesabı Yeniden Etkinleştir</span>
                </button>
              )}
            </div>
          ) : null
        }
      >
        {selectedCustomer && (() => {
          const custOrders = getCustomerOrders(selectedCustomer);
          const custThreads = getCustomerThreads(selectedCustomer);
          const afterSalesList = custOrders.flatMap((o) =>
            o.subOrders.flatMap((s) =>
              s.afterSalesRequests.map((req) => ({
                orderNumber: o.orderNumber,
                storeName: s.storeName,
                req,
              }))
            )
          );
          const favProds = products.filter((p) =>
            selectedCustomer.favoriteProductIds.includes(p.id)
          );
          const followed = stores.filter((s) =>
            selectedCustomer.followedStoreIds.includes(s.id)
          );

          return (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
                <AdminStatusTag
                  label={
                    selectedCustomer.accountStatus === 'active'
                      ? 'Hesap Aktif'
                      : 'Hesap Askıda'
                  }
                  tone={
                    selectedCustomer.accountStatus === 'active'
                      ? 'success'
                      : 'danger'
                  }
                />
                <div className="flex items-center gap-2 text-[11px] text-[#475569]">
                  <span className="inline-flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-[#16A34A]" />
                    <span>E-posta Doğrulandı (SMTP Demo)</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#991B1B]">
                    <Ban className="w-3.5 h-3.5" />
                    <span>SMS Kapalı</span>
                  </span>
                </div>
              </div>

              {selectedCustomer.suspensionReason && (
                <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-[8px] p-3 text-xs text-[#991B1B]">
                  <p className="font-bold">Askıya Alma Gerekçesi</p>
                  <p className="mt-1">{selectedCustomer.suspensionReason}</p>
                </div>
              )}

              {/* Contact Info */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] p-3">
                  <p className="text-[10px] font-bold uppercase text-[#64748B]">
                    E-posta
                  </p>
                  <p className="font-mono font-semibold text-[#0F172A] mt-1 break-all">
                    {selectedCustomer.email}
                  </p>
                </div>
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] p-3">
                  <p className="text-[10px] font-bold uppercase text-[#64748B]">
                    Profil Telefonu (SMS Kapalı)
                  </p>
                  <p className="font-semibold text-[#0F172A] mt-1 inline-flex items-center gap-1 tabular-nums">
                    <Phone className="w-3 h-3 text-[#64748B]" />
                    <span>{selectedCustomer.phone}</span>
                  </p>
                </div>
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] p-3">
                  <p className="text-[10px] font-bold uppercase text-[#64748B]">
                    Şehir / Üyelik
                  </p>
                  <p className="font-semibold text-[#0F172A] mt-1">
                    {selectedCustomer.city} · {selectedCustomer.joinedAt}
                  </p>
                </div>
              </div>

              {/* Orders & After-Sales */}
              <div className="border border-[#E2E8F0] rounded-[8px] p-3.5 space-y-2 text-xs">
                <h3 className="font-extrabold uppercase tracking-[0.05em] text-[#0F172A] flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>
                    Sipariş ({custOrders.length}) &amp; İptal/İade (
                    {afterSalesList.length})
                  </span>
                </h3>
                {custOrders.length === 0 ? (
                  <p className="text-[#64748B]">
                    Bu müşteri için kayıtlı sipariş bulunmuyor.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {custOrders.map((o) => (
                      <div
                        key={o.id}
                        className="py-2 flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-mono font-bold text-[#0F172A]">
                            {o.orderNumber}
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            {o.createdAt} · {o.subOrders.length} üretici ·{' '}
                            {deriveMasterOrderStatus(o)}
                          </p>
                        </div>
                        <span className="font-extrabold text-[#0F172A] tabular-nums">
                          {formatKurusTRY(o.financials.adjustedGrandTotalKurus)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {afterSalesList.length > 0 && (
                  <div className="pt-2 border-t border-[#E2E8F0] space-y-1">
                    {afterSalesList.map(({ orderNumber, storeName, req }) => (
                      <p key={req.id} className="text-[11px] text-[#92400E]">
                        <strong>{orderNumber}</strong> ({storeName}):{' '}
                        {req.type === 'cancel' ? 'İptal' : 'İade'} · {req.reason}{' '}
                        ({formatKurusTRY(req.affectedAmountKurus)})
                      </p>
                    ))}
                  </div>
                )}
              </div>

              {/* Favorites & Followed Stores */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="border border-[#E2E8F0] rounded-[8px] p-3.5 space-y-1.5">
                  <h3 className="font-extrabold uppercase text-[#0F172A] flex items-center gap-1.5">
                    <Heart className="w-3.5 h-3.5" />
                    <span>Favori Ürünler ({favProds.length})</span>
                  </h3>
                  {favProds.length === 0 ? (
                    <p className="text-[#64748B]">Favori ürün kaydı yok.</p>
                  ) : (
                    <ul className="space-y-1 text-[11px] text-[#334155]">
                      {favProds.slice(0, 6).map((p) => (
                        <li key={p.id} className="truncate">
                          · {p.title}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="border border-[#E2E8F0] rounded-[8px] p-3.5 space-y-1.5">
                  <h3 className="font-extrabold uppercase text-[#0F172A] flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>
                      Takip ({followed.length}) &amp; Mesajlar (
                      {custThreads.length})
                    </span>
                  </h3>
                  <ul className="space-y-1 text-[11px] text-[#334155]">
                    {followed.map((s) => (
                      <li key={s.id}>· Takip: {s.storeName}</li>
                    ))}
                    {custThreads.map((t) => (
                      <li key={t.id} className="text-[#475569]">
                        · Mesaj ({t.orderNumber}): {t.storeName} (
                        {t.messages.length} ileti)
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Admin Internal Notes */}
              <div className="border border-[#E2E8F0] rounded-[8px] p-3.5 space-y-2.5 text-xs">
                <h3 className="font-extrabold uppercase tracking-[0.05em] text-[#0F172A] flex items-center gap-1.5">
                  <StickyNote className="w-3.5 h-3.5" />
                  <span>
                    Yönetici Notları ({selectedCustomer.adminNotes.length})
                  </span>
                </h3>

                {canEdit && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Müşteri profiline yalnızca yöneticilerin göreceği iç not ekle..."
                      className="flex-1 h-[34px] px-3 rounded-[8px] border border-[#CBD5E1] text-xs text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                    />
                    <button
                      type="button"
                      disabled={noteInput.trim().length < 4}
                      onClick={() => {
                        onAddCustomerNote(selectedCustomer.id, noteInput);
                        setNoteInput('');
                      }}
                      className="px-3.5 h-[34px] rounded-[8px] bg-[#0F172A] hover:bg-[#1E293B] text-[#FFFFFF] text-xs font-bold disabled:opacity-40"
                    >
                      Not Ekle
                    </button>
                  </div>
                )}

                <div className="space-y-1.5">
                  {selectedCustomer.adminNotes.map((n) => (
                    <div
                      key={n.id}
                      className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] p-2.5"
                    >
                      <p className="text-[#0F172A]">{n.text}</p>
                      <p className="text-[10px] text-[#64748B] mt-1">
                        {n.authorName} ({n.authorRole}) · {n.createdAt}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action History */}
              <div className="border border-[#E2E8F0] rounded-[8px] p-3.5 space-y-1.5 text-xs">
                <h3 className="font-extrabold uppercase tracking-[0.05em] text-[#0F172A]">
                  Hesap İşlem Geçmişi
                </h3>
                <div className="divide-y divide-[#E2E8F0]">
                  {selectedCustomer.actionHistory.map((ev) => (
                    <div key={ev.id} className="py-2">
                      <p className="font-semibold text-[#0F172A]">
                        {ev.actionLabel}{' '}
                        <span className="font-normal text-[#64748B]">
                          · {ev.actorName} ({ev.timestamp})
                        </span>
                      </p>
                      {ev.reason && (
                        <p className="text-[11px] text-[#991B1B] mt-0.5">
                          Gerekçe: {ev.reason}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          );
        })()}
      </AdminDetailDrawer>

      {/* Suspend / Reactivate Modal */}
      <AdminConfirmModal
        open={Boolean(statusModal)}
        title={
          statusModal?.nextStatus === 'suspended'
            ? 'Müşteri Hesabını Askıya Al'
            : 'Müşteri Hesabını Yeniden Etkinleştir'
        }
        description={
          statusModal
            ? `"${statusModal.customer.fullName}" hesabı için kritik durum değişikliği uygulanacaktır. Gerekçe zorunludur.`
            : ''
        }
        confirmLabel={
          statusModal?.nextStatus === 'suspended'
            ? 'Askıya Al ve Kaydet'
            : 'Etkinleştir ve Kaydet'
        }
        confirmTone={
          statusModal?.nextStatus === 'suspended' ? 'danger' : 'success'
        }
        requireReason
        onCancel={() => setStatusModal(null)}
        onConfirm={(reason) => {
          if (!statusModal) return;
          onUpdateCustomerStatus(
            statusModal.customer.id,
            statusModal.nextStatus,
            reason
          );
          setStatusModal(null);
        }}
      />
    </div>
  );
};
