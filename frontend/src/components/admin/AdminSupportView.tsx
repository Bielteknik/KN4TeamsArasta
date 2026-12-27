import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  Mail,
  MessageSquare,
  Send,
  ShieldAlert,
  StickyNote,
  UserCheck,
} from 'lucide-react';
import { DEMO_ADMIN_ACCOUNTS } from '../../data/adminDemoData';
import {
  AdminSupportCategory,
  AdminSupportPriority,
  AdminSupportTicket,
  AdminSupportTicketStatus,
  AdminUserSession,
} from '../../types/admin';
import { hasAdminPermission } from '../../utils/adminRbac';
import {
  AdminDataTable,
  AdminDemoNoticeBanner,
  AdminDetailDrawer,
  AdminKpiCard,
  AdminPermissionNotice,
  AdminStatusTag,
  AdminStatusTone,
  AdminTableColumn,
} from './shared/AdminPrimitives';

interface AdminSupportViewProps {
  session: AdminUserSession;
  activeSubView: string;
  onChangeSubView: (subView: string) => void;
  tickets: AdminSupportTicket[];
  onUpdateTicket: (params: {
    ticketId: string;
    nextStatus?: AdminSupportTicketStatus;
    assignedAdminId?: string;
    assignedAdminName?: string;
    resolutionNote?: string;
  }) => void;
  onAddTicketMessageOrNote: (params: {
    ticketId: string;
    text: string;
    isInternalNote: boolean;
  }) => void;
}

const SUPPORT_TABS = [
  { id: 'tumu', label: 'Tüm Talepler' },
  { id: 'acik', label: 'Açık & İşlemde' },
  { id: 'anlasmazlik', label: 'Şikâyet & Anlaşmazlık' },
] as const;

const ALL_TICKET_STATUSES: AdminSupportTicketStatus[] = [
  'Açık',
  'İşlemde',
  'Yanıt Bekliyor',
  'Çözüldü',
];

const STATUS_TONE: Record<AdminSupportTicketStatus, AdminStatusTone> = {
  Açık: 'warning',
  İşlemde: 'info',
  'Yanıt Bekliyor': 'neutral',
  Çözüldü: 'success',
};

const PRIORITY_TONE: Record<AdminSupportPriority, AdminStatusTone> = {
  Düşük: 'neutral',
  Normal: 'info',
  Yüksek: 'warning',
  Acil: 'danger',
};

const CATEGORIES: AdminSupportCategory[] = [
  'Sipariş',
  'İade & Anlaşmazlık',
  'Ödeme',
  'Üretici Şikâyeti',
  'Hesap',
  'Genel',
];

export const AdminSupportView: React.FC<AdminSupportViewProps> = ({
  session,
  activeSubView,
  onChangeSubView,
  tickets,
  onUpdateTicket,
  onAddTicketMessageOrNote,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | AdminSupportCategory>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | AdminSupportPriority>('all');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [internalNoteText, setInternalNoteText] = useState('');
  const [resolutionDraft, setResolutionDraft] = useState('');

  const tab =
    activeSubView === 'acik' || activeSubView === 'anlasmazlik'
      ? activeSubView
      : 'tumu';

  const canEdit = hasAdminPermission(session, 'mesajlar-destek', 'edit');
  const canReply = hasAdminPermission(session, 'mesajlar-destek', 'create');

  const kpis = useMemo(() => {
    const openCount = tickets.filter((t) => t.status === 'Açık').length;
    const inProgressCount = tickets.filter(
      (t) => t.status === 'İşlemde' || t.status === 'Yanıt Bekliyor'
    ).length;
    const disputeCount = tickets.filter(
      (t) => t.isDispute && t.status !== 'Çözüldü'
    ).length;
    const resolvedCount = tickets.filter((t) => t.status === 'Çözüldü').length;
    return { openCount, inProgressCount, disputeCount, resolvedCount };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr');
    return tickets.filter((t) => {
      if (tab === 'acik' && (t.status === 'Çözüldü')) return false;
      if (tab === 'anlasmazlik' && !t.isDispute) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        t.ticketNumber.toLocaleLowerCase('tr').includes(q) ||
        t.subject.toLocaleLowerCase('tr').includes(q) ||
        t.customerName.toLocaleLowerCase('tr').includes(q) ||
        (t.linkedOrderNumber ?? '').toLocaleLowerCase('tr').includes(q) ||
        (t.linkedStoreName ?? '').toLocaleLowerCase('tr').includes(q)
      );
    });
  }, [tickets, tab, categoryFilter, priorityFilter, search]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) ?? null,
    [tickets, selectedTicketId]
  );

  const columns: AdminTableColumn<AdminSupportTicket>[] = [
    {
      key: 'ticket',
      header: 'Talep No & Konu',
      minWidthClass: 'min-w-[230px]',
      render: (t) => (
        <div>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[11px] font-extrabold text-[#0F172A]">
              {t.ticketNumber}
            </span>
            {t.isDispute && (
              <AdminStatusTag label="Anlaşmazlık" tone="danger" />
            )}
          </div>
          <p className="font-bold text-[#0F172A] mt-0.5">{t.subject}</p>
          <p className="text-[11px] text-[#64748B]">
            {t.category} · Güncelleme: {t.updatedAt}
          </p>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Müşteri & Bağlantılar',
      render: (t) => (
        <div className="text-[11px]">
          <p className="font-bold text-[#0F172A]">{t.customerName}</p>
          {t.linkedOrderNumber && (
            <p className="font-mono text-[#1E40AF]">
              Sipariş: {t.linkedOrderNumber}
            </p>
          )}
          {t.linkedStoreName && (
            <p className="text-[#475569]">Üretici: {t.linkedStoreName}</p>
          )}
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Öncelik',
      render: (t) => (
        <AdminStatusTag
          label={t.priority}
          tone={PRIORITY_TONE[t.priority]}
        />
      ),
    },
    {
      key: 'assignee',
      header: 'Sorumlu Yönetici',
      render: (t) => (
        <span className="text-xs font-semibold text-[#334155]">
          {t.assignedAdminName ?? 'Atanmadı'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Durum',
      render: (t) => (
        <AdminStatusTag label={t.status} tone={STATUS_TONE[t.status]} />
      ),
    },
    {
      key: 'actions',
      header: 'Detay',
      align: 'right',
      render: (t) => (
        <button
          type="button"
          onClick={() => {
            setSelectedTicketId(t.id);
            setReplyText('');
            setInternalNoteText('');
            setResolutionDraft(t.resolutionNote ?? '');
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] text-[11px] font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>İncele</span>
        </button>
      ),
    },
  ];

  const handleSendPublicReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || replyText.trim().length < 4) return;
    onAddTicketMessageOrNote({
      ticketId: selectedTicket.id,
      text: replyText,
      isInternalNote: false,
    });
    setReplyText('');
  };

  const handleSaveInternalNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || internalNoteText.trim().length < 4) return;
    onAddTicketMessageOrNote({
      ticketId: selectedTicket.id,
      text: internalNoteText,
      isInternalNote: true,
    });
    setInternalNoteText('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold text-[#0F172A]">
            Mesajlar ve Destek Merkezi
          </h1>
          <p className="text-xs text-[#475569] mt-0.5">
            Müşteri destek talepleri, sipariş ve üretici şikâyetleri, sorumlu
            atama, durum akışı ve yönetici iç notları.
          </p>
        </div>
        <AdminStatusTag label="Demo Mesajlaşma (Push / SMTP Yok)" tone="warning" />
      </div>

      <AdminDemoNoticeBanner
        compact
        message="Destek mesajları yerel uygulama state’inde kaydedilir. Gerçek zamanlı WebSocket push bildirimi, canlı SMTP e-posta gönderimi veya SMS bildirimi yapılmaz."
      />

      {!canEdit && !canReply && (
        <AdminPermissionNotice
          roleName={session.role.name}
          requiredPermission="mesajlar-destek:edit / mesajlar-destek:create"
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <AdminKpiCard
          label="Açık Talep"
          value={`${kpis.openCount}`}
          tone="warning"
        />
        <AdminKpiCard
          label="İşlemde / Yanıt Bekliyor"
          value={`${kpis.inProgressCount}`}
          tone="info"
        />
        <AdminKpiCard
          label="Açık Anlaşmazlık / Şikâyet"
          value={`${kpis.disputeCount}`}
          tone="danger"
        />
        <AdminKpiCard
          label="Çözüldü"
          value={`${kpis.resolvedCount}`}
          tone="success"
        />
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E2E8F0] pb-2">
        {SUPPORT_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onChangeSubView(t.id)}
            className={`px-3 py-1.5 rounded-[8px] text-xs font-bold transition-colors ${
              tab === t.id
                ? 'bg-[#0F172A] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] text-[#475569] border border-[#E2E8F0] hover:bg-[#F8FAFC]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <AdminDataTable
        rows={filteredTickets}
        columns={columns}
        rowKey={(t) => t.id}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Talep no, konu, müşteri, sipariş veya üretici ara..."
        filterSlot={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(
                  e.target.value as 'all' | AdminSupportCategory
                )
              }
              aria-label="Kategori filtresi"
              className="h-[34px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold text-[#0F172A]"
            >
              <option value="all">Tüm Kategoriler</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={priorityFilter}
              onChange={(e) =>
                setPriorityFilter(
                  e.target.value as 'all' | AdminSupportPriority
                )
              }
              aria-label="Öncelik filtresi"
              className="h-[34px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold text-[#0F172A]"
            >
              <option value="all">Tüm Öncelikler</option>
              <option value="Acil">Acil</option>
              <option value="Yüksek">Yüksek</option>
              <option value="Normal">Normal</option>
              <option value="Düşük">Düşük</option>
            </select>
          </div>
        }
        emptyTitle="Destek talebi bulunamadı"
      />

      {/* Ticket Detail & Communication Drawer */}
      <AdminDetailDrawer
        open={Boolean(selectedTicket)}
        onClose={() => setSelectedTicketId(null)}
        title={
          selectedTicket
            ? `${selectedTicket.ticketNumber} · ${selectedTicket.subject}`
            : ''
        }
        subtitle={
          selectedTicket
            ? `${selectedTicket.category} · Öncelik: ${selectedTicket.priority}`
            : ''
        }
      >
        {selectedTicket && (
          <div className="space-y-4">
            {/* Linkage & Customer Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="border border-[#E2E8F0] rounded-[8px] p-3 bg-[#F8FAFC] text-xs space-y-1">
                <p className="text-[10px] font-extrabold uppercase text-[#64748B]">
                  Müşteri Bilgisi
                </p>
                <p className="font-bold text-[#0F172A]">
                  {selectedTicket.customerName}
                </p>
                <p className="text-[#475569] inline-flex items-center gap-1">
                  <Mail className="w-3 h-3" />
                  <span>{selectedTicket.customerEmail}</span>
                </p>
                <p className="text-[11px] text-[#64748B]">
                  İletişim kanalı: E-posta (Demo) · SMS Kapalı
                </p>
              </div>
              <div className="border border-[#E2E8F0] rounded-[8px] p-3 bg-[#F8FAFC] text-xs space-y-1">
                <p className="text-[10px] font-extrabold uppercase text-[#64748B]">
                  Sipariş &amp; Üretici Bağlantısı
                </p>
                <p className="font-mono font-bold text-[#0F172A]">
                  Sipariş: {selectedTicket.linkedOrderNumber ?? 'Bağlı değil'}
                </p>
                <p className="text-[#334155]">
                  Üretici: {selectedTicket.linkedStoreName ?? 'Genel Platform'}
                </p>
                {selectedTicket.isDispute && (
                  <p className="text-[#991B1B] font-bold inline-flex items-center gap-1 pt-0.5">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Şikâyet / Anlaşmazlık Kaydı</span>
                  </p>
                )}
              </div>
            </div>

            {/* Workflow Controls (Assignee & Status Transitions) */}
            <div className="border border-[#E2E8F0] rounded-[8px] p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-[0.05em] text-[#0F172A] inline-flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Durum ve Sorumlu Yönetimi</span>
                </h3>
                <AdminStatusTag
                  label={selectedTicket.status}
                  tone={STATUS_TONE[selectedTicket.status]}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#475569] mb-1">
                    Sorumlu Yönetici Ata
                  </label>
                  <select
                    disabled={!canEdit}
                    value={selectedTicket.assignedAdminId ?? ''}
                    onChange={(e) => {
                      const acc = DEMO_ADMIN_ACCOUNTS.find(
                        (a) => a.id === e.target.value
                      );
                      onUpdateTicket({
                        ticketId: selectedTicket.id,
                        assignedAdminId: acc?.id ?? '',
                        assignedAdminName: acc?.fullName ?? 'Atanmadı',
                      });
                    }}
                    className="w-full h-9 px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold disabled:opacity-50"
                  >
                    <option value="">Atanmadı</option>
                    {DEMO_ADMIN_ACCOUNTS.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.fullName} ({acc.department})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#475569] mb-1">
                    Çözüm / İşlem Özeti (Opsiyonel)
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={resolutionDraft}
                    onChange={(e) => setResolutionDraft(e.target.value)}
                    placeholder="Örn: Kısmi iade onaylandı..."
                    className="w-full h-9 px-2.5 rounded-[8px] border border-[#CBD5E1] text-xs disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {ALL_TICKET_STATUSES.map((st) => {
                  const isCurrent = selectedTicket.status === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      disabled={!canEdit || isCurrent}
                      onClick={() =>
                        onUpdateTicket({
                          ticketId: selectedTicket.id,
                          nextStatus: st,
                          resolutionNote: resolutionDraft || undefined,
                        })
                      }
                      className={`px-2.5 py-1.5 rounded-[6px] text-[11px] font-bold border transition-colors ${
                        isCurrent
                          ? 'bg-[#0F172A] text-[#FFFFFF] border-[#0F172A]'
                          : 'bg-[#FFFFFF] text-[#334155] border-[#CBD5E1] hover:bg-[#F1F5F9] disabled:opacity-40'
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Customer Communication History */}
            <div className="border border-[#E2E8F0] rounded-[8px] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-[0.05em] text-[#0F172A] inline-flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>İletişim Geçmişi ({selectedTicket.messages.length})</span>
                </h3>
                <span className="text-[10px] font-semibold text-[#92400E] inline-flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  <span>Demo Mesaj Kaydı</span>
                </span>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {selectedTicket.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-2.5 rounded-[8px] border text-xs ${
                      m.senderRole === 'admin'
                        ? 'bg-[#EFF6FF] border-[#BFDBFE]'
                        : 'bg-[#F8FAFC] border-[#E2E8F0]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-[#0F172A]">
                        {m.senderName}{' '}
                        <span className="font-normal text-[#64748B]">
                          (
                          {m.senderRole === 'admin'
                            ? 'Yönetici'
                            : m.senderRole === 'vendor'
                              ? 'Üretici'
                              : 'Müşteri'}
                          )
                        </span>
                      </span>
                      <span className="text-[#64748B] tabular-nums">
                        {m.timestamp}
                      </span>
                    </div>
                    <p className="text-[#1E293B] mt-1 leading-relaxed">
                      {m.text}
                    </p>
                    {m.channelNote && (
                      <p className="text-[10px] text-[#64748B] mt-1">
                        {m.channelNote}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {canReply && (
                <form onSubmit={handleSendPublicReply} className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                  <textarea
                    rows={2}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Müşteri iletişim geçmişine yönetici yanıtı yazın (Demo — gerçek e-posta/push göndermez)..."
                    className="w-full p-2.5 rounded-[8px] border border-[#CBD5E1] text-xs text-[#0F172A]"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={replyText.trim().length < 4}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#0F172A] hover:bg-[#1E293B] text-[#FFFFFF] text-xs font-bold disabled:opacity-40"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Yanıt Kaydet (Demo)</span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Admin Internal Notes */}
            <div className="border border-[#FDE68A] bg-[#FFFBEB] rounded-[8px] p-3.5 space-y-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-[0.05em] text-[#92400E] inline-flex items-center gap-1.5">
                <StickyNote className="w-3.5 h-3.5" />
                <span>
                  Yönetici İç Notları ({selectedTicket.internalNotes.length}) — Müşteriye Görünmez
                </span>
              </h3>

              {selectedTicket.internalNotes.length === 0 ? (
                <p className="text-[11px] text-[#92400E]/80">
                  Henüz iç not eklenmedi.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {selectedTicket.internalNotes.map((n) => (
                    <div
                      key={n.id}
                      className="p-2 rounded-[6px] bg-[#FFFFFF] border border-[#FDE68A] text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] text-[#92400E] font-bold">
                        <span>
                          {n.authorName} · {n.authorRole}
                        </span>
                        <span className="tabular-nums">{n.timestamp}</span>
                      </div>
                      <p className="text-[#0F172A] mt-0.5">{n.text}</p>
                    </div>
                  ))}
                </div>
              )}

              {canReply && (
                <form onSubmit={handleSaveInternalNote} className="flex gap-2">
                  <input
                    type="text"
                    value={internalNoteText}
                    onChange={(e) => setInternalNoteText(e.target.value)}
                    placeholder="İç değerlendirme notu ekle..."
                    className="flex-1 h-8 px-2.5 rounded-[6px] border border-[#F59E0B] bg-[#FFFFFF] text-xs text-[#0F172A]"
                  />
                  <button
                    type="submit"
                    disabled={internalNoteText.trim().length < 4}
                    className="px-3 h-8 rounded-[6px] bg-[#92400E] text-[#FFFFFF] text-xs font-bold disabled:opacity-40"
                  >
                    İç Not Ekle
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </AdminDetailDrawer>
    </div>
  );
};
