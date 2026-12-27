import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCheck,
  ImagePlus,
  Info,
  MessageSquare,
  Search,
  Send,
  X,
} from 'lucide-react';
import {
  CustomerChatAttachment,
  CustomerMessageThread,
} from '../../types/mall';
import { DEMO_ATTACHMENT_GALLERY } from '../../data/editorialData';
import { isSafeImageSource } from '../../utils/commerce';
import { MediaFrame } from '../MediaFrame';

interface AccountMessagesPanelProps {
  messageThreads: CustomerMessageThread[];
  activeThreadId: string | null;
  mobileChatOpen: boolean;
  onSetMobileChatOpen: (open: boolean) => void;
  onSelectThread: (threadId: string) => void;
  onSendMessage: (
    threadId: string,
    text: string,
    attachments: CustomerChatAttachment[]
  ) => void;
  onOpenStore: (storeId: string) => void;
  onOpenFullOrders: (tab?: 'orders' | 'quotes', orderId?: string) => void;
}

type ThreadFilterMode = 'all' | 'unread' | 'orders';

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

export const AccountMessagesPanel: React.FC<AccountMessagesPanelProps> = ({
  messageThreads,
  activeThreadId,
  mobileChatOpen,
  onSetMobileChatOpen,
  onSelectThread,
  onSendMessage,
  onOpenStore,
  onOpenFullOrders,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<ThreadFilterMode>('all');
  const [messageDraft, setMessageDraft] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState<
    CustomerChatAttachment[]
  >([]);
  const [showDemoPicker, setShowDemoPicker] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const totalUnread = useMemo(
    () => messageThreads.reduce((sum, t) => sum + t.unreadCount, 0),
    [messageThreads]
  );

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return messageThreads.filter((thread) => {
      if (filterMode === 'unread' && thread.unreadCount === 0) return false;
      if (
        filterMode === 'orders' &&
        (!thread.orderNumber || thread.orderNumber === 'GENEL-SORU')
      ) {
        return false;
      }
      if (!q) return true;
      return (
        thread.storeName.toLowerCase().includes(q) ||
        thread.artisanName.toLowerCase().includes(q) ||
        thread.orderNumber.toLowerCase().includes(q) ||
        thread.productTitle.toLowerCase().includes(q) ||
        thread.messages.some((m) => m.text.toLowerCase().includes(q))
      );
    });
  }, [messageThreads, searchQuery, filterMode]);

  const activeThread = useMemo(() => {
    if (activeThreadId) {
      return (
        messageThreads.find((t) => t.id === activeThreadId) ??
        filteredThreads[0] ??
        messageThreads[0] ??
        null
      );
    }
    return filteredThreads[0] ?? messageThreads[0] ?? null;
  }, [messageThreads, filteredThreads, activeThreadId]);

  const handleLocalFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_IMAGE_MIME.has(file.type)) {
      setUploadError(
        'Yalnızca JPG, PNG, WEBP veya GIF görselleri eklenebilir.'
      );
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError('Görsel boyutu en fazla 2 MB olabilir.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (
        typeof reader.result === 'string' &&
        isSafeImageSource(reader.result)
      ) {
        setPendingAttachments((prev) => [
          ...prev,
          {
            id: `local-${Date.now()}`,
            imageUrl: reader.result as string,
            caption: file.name,
          },
        ]);
      } else {
        setUploadError('Seçilen görsel güvenlik kontrolünden geçemedi.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread) return;
    if (!messageDraft.trim() && pendingAttachments.length === 0) return;
    onSendMessage(activeThread.id, messageDraft.trim(), pendingAttachments);
    setMessageDraft('');
    setPendingAttachments([]);
    setShowDemoPicker(false);
    setUploadError(null);
  };

  return (
    <section className="space-y-4">
      {/* Honest Demo Preview Notice */}
      <div className="rounded-[8px] border border-[var(--theme-accent)] bg-[var(--theme-accent-soft)]/50 p-4 flex items-start gap-3">
        <Info className="w-4 h-4 text-[var(--theme-accent)] shrink-0 mt-0.5" />
        <div className="text-xs text-[var(--theme-text)] leading-relaxed">
          <p className="font-bold">
            Yerel Demo Mesajlaşma Önizlemesi (Canlı Sohbet Sunucusu Bağlı Değildir)
          </p>
          <p className="text-[var(--theme-text-muted)] mt-0.5">
            Sipariş ve ürün referanslı mesaj geçmişiniz ile gönderdiğiniz görseller yalnızca bu tarayıcıda saklanır. Üreticilere gerçek zamanlı ağ bildirimi iletilmez.
          </p>
        </div>
      </div>

      <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[580px]">
        {/* Left: Conversation List + Search & Filters */}
        <div
          className={`md:col-span-5 border-b md:border-b-0 md:border-r border-[var(--theme-border)] flex flex-col ${
            mobileChatOpen && activeThread ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="p-4 border-b border-[var(--theme-border)] bg-[var(--theme-surface-muted)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--theme-text)]">
                Konuşmalar ({filteredThreads.length}/{messageThreads.length})
              </h2>
              {totalUnread > 0 && (
                <span className="text-[11px] font-semibold text-[var(--theme-accent)] tabular-nums">
                  {totalUnread} okunmamış
                </span>
              )}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--theme-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Üretici, ürün veya sipariş no ara..."
                aria-label="Mesaj konuşmalarında ara"
                className="w-full pl-8 pr-3 py-2 min-h-[38px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: 'all', label: 'Tümü' },
                  { key: 'unread', label: `Okunmamış (${totalUnread})` },
                  { key: 'orders', label: 'Sipariş Referanslı' },
                ] as const
              ).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setFilterMode(item.key)}
                  className={`px-2.5 py-1.5 rounded-[6px] text-[11px] font-semibold transition-colors ${
                    filterMode === item.key
                      ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                      : 'bg-[var(--theme-surface)] text-[var(--theme-text-muted)] border border-[var(--theme-border)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[var(--theme-border)] overflow-y-auto flex-1">
            {filteredThreads.length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--theme-text-muted)] space-y-2">
                <MessageSquare className="w-6 h-6 mx-auto text-[var(--theme-border)]" />
                <p>Arama veya filtre kriterine uyan konuşma bulunamadı.</p>
              </div>
            ) : (
              filteredThreads.map((thread) => {
                const isSelected = activeThread?.id === thread.id;
                const lastMsg = thread.messages[thread.messages.length - 1];
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => {
                      onSelectThread(thread.id);
                      onSetMobileChatOpen(true);
                    }}
                    className={`w-full text-left p-4 flex items-start gap-3 transition-colors ${
                      isSelected
                        ? 'bg-[var(--theme-accent-soft)]/50'
                        : 'hover:bg-[var(--theme-surface-muted)]'
                    }`}
                  >
                    <MediaFrame
                      src={thread.artisanPortrait}
                      alt={thread.storeName}
                      className="w-12 h-12 rounded-[8px] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[var(--theme-text)] truncate">
                          {thread.storeName}
                        </p>
                        {thread.unreadCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-[6px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-[10px] font-bold tabular-nums shrink-0">
                            {thread.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-semibold text-[var(--theme-accent)] truncate mt-0.5">
                        Ref: {thread.orderNumber}
                        {thread.subOrderNumber ? ` (${thread.subOrderNumber})` : ''}
                      </p>
                      <p className="text-xs text-[var(--theme-text-muted)] line-clamp-1 mt-1">
                        {lastMsg?.text || 'Fotoğraf eki gönderildi'}
                      </p>
                      <p className="text-[11px] text-[var(--theme-text-muted)] mt-1">
                        {thread.lastMessageAt}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Active Chat */}
        <div
          className={`md:col-span-7 flex flex-col bg-[var(--theme-background)] ${
            !mobileChatOpen && activeThread ? 'hidden md:flex' : 'flex'
          }`}
        >
          {activeThread ? (
            <>
              {/* Header */}
              <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--theme-border)] bg-[var(--theme-surface)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => onSetMobileChatOpen(false)}
                    aria-label="Konuşma listesine dön"
                    className="md:hidden w-9 h-9 rounded-[8px] flex items-center justify-center text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <MediaFrame
                    src={activeThread.artisanPortrait}
                    alt={activeThread.artisanName}
                    className="w-9 h-9 rounded-[8px] shrink-0 hidden sm:block"
                  />
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenStore(activeThread.storeId)}
                      className="text-sm font-bold text-[var(--theme-text)] hover:text-[var(--theme-accent)] truncate block text-left"
                    >
                      {activeThread.storeName}
                    </button>
                    <p className="text-xs text-[var(--theme-text-muted)] truncate">
                      {activeThread.artisanName} · {activeThread.artisanCity} ·{' '}
                      {activeThread.orderNumber}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenStore(activeThread.storeId)}
                  className="px-3 py-1.5 min-h-[36px] rounded-[8px] border border-[var(--theme-border)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)] shrink-0"
                >
                  Mağazayı Gör
                </button>
              </div>

              {/* Order / Product Context */}
              <div className="px-4 sm:px-5 py-2.5 border-b border-[var(--theme-border)] bg-[var(--theme-surface-muted)] flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <MediaFrame
                    src={activeThread.productImage}
                    alt={activeThread.productTitle}
                    className="w-9 h-9 rounded-[6px] shrink-0"
                  />
                  <span className="text-[var(--theme-text)] truncate">
                    <strong className="text-[var(--theme-accent)]">
                      {activeThread.orderNumber}:
                    </strong>{' '}
                    {activeThread.productTitle}
                  </span>
                </div>
                {activeThread.orderNumber.startsWith('ARS-') && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenFullOrders('orders', activeThread.orderNumber)
                    }
                    className="font-semibold text-[var(--theme-text)] underline underline-offset-4 shrink-0"
                  >
                    Siparişe Git
                  </button>
                )}
              </div>

              {/* Message History */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 max-h-[380px]">
                {activeThread.messages.map((msg) => {
                  const isCustomer = msg.sender === 'customer';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        isCustomer ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`max-w-[85%] rounded-[8px] p-3.5 text-sm leading-relaxed ${
                          isCustomer
                            ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                            : 'bg-[var(--theme-surface)] border border-[var(--theme-border)] text-[var(--theme-text)]'
                        }`}
                      >
                        <p className="text-[11px] font-semibold opacity-80 mb-1">
                          {msg.senderName}
                        </p>
                        {msg.text && <p>{msg.text}</p>}
                        {msg.attachments && msg.attachments.length > 0 && (
                          <div className="mt-2.5 space-y-2">
                            {msg.attachments
                              .filter((att) => isSafeImageSource(att.imageUrl))
                              .map((att) => (
                                <figure
                                  key={att.id}
                                  className="rounded-[6px] overflow-hidden border border-black/10"
                                >
                                  <img
                                    src={att.imageUrl}
                                    alt={att.caption}
                                    className="w-full max-w-[240px] aspect-[4/3] object-cover"
                                  />
                                  <figcaption className="px-2 py-1 text-[11px] opacity-85 bg-black/10">
                                    {att.caption}
                                  </figcaption>
                                </figure>
                              ))}
                          </div>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-[var(--theme-text-muted)]">
                        <span>{msg.timestamp}</span>
                        {isCustomer && (
                          <span className="inline-flex items-center gap-1">
                            <CheckCheck className="w-3 h-3 text-[var(--theme-accent)]" />
                            <span>
                              {msg.deliveryStatus ?? 'Yerel demo önizleme'}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {uploadError && (
                <div
                  role="alert"
                  className="mx-4 mb-2 px-3 py-2 rounded-[8px] border border-[var(--theme-danger)] bg-[var(--theme-surface)] text-xs text-[var(--theme-danger)]"
                >
                  {uploadError}
                </div>
              )}

              {/* Pending Attachments */}
              {pendingAttachments.length > 0 && (
                <div className="px-4 py-2.5 border-t border-[var(--theme-border)] bg-[var(--theme-surface)] flex flex-wrap gap-2">
                  {pendingAttachments.map((att) => (
                    <div
                      key={att.id}
                      className="relative w-16 h-16 rounded-[6px] overflow-hidden border border-[var(--theme-accent)]"
                    >
                      <img
                        src={att.imageUrl}
                        alt={att.caption}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setPendingAttachments((prev) =>
                            prev.filter((a) => a.id !== att.id)
                          )
                        }
                        aria-label="Fotoğraf ekini kaldır"
                        className="absolute top-0.5 right-0.5 w-5 h-5 rounded-[4px] bg-black/75 text-white flex items-center justify-center"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Attachment Picker */}
              {showDemoPicker && (
                <div className="px-4 py-3 border-t border-[var(--theme-border)] bg-[var(--theme-surface-muted)]">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <p className="text-xs font-semibold text-[var(--theme-text)]">
                      Örnek Referans Fotoğrafı Seçin veya Cihazdan Ekleyin
                    </p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-xs font-semibold text-[var(--theme-accent)] underline underline-offset-4"
                    >
                      Cihazdan Görsel Seç (Max 2 MB)
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {DEMO_ATTACHMENT_GALLERY.map((sample) => (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => {
                          setPendingAttachments((prev) => [
                            ...prev,
                            {
                              id: `${sample.id}-${Date.now()}`,
                              imageUrl: sample.imageUrl,
                              caption: sample.caption,
                            },
                          ]);
                          setShowDemoPicker(false);
                        }}
                        className="text-left rounded-[6px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden hover:border-[var(--theme-accent)]"
                      >
                        <img
                          src={sample.imageUrl}
                          alt={sample.caption}
                          className="w-full aspect-[4/3] object-cover"
                        />
                        <p className="p-1.5 text-[10px] text-[var(--theme-text-muted)] line-clamp-1">
                          {sample.caption}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Composer */}
              <form
                onSubmit={handleSendChat}
                className="p-3 sm:p-4 border-t border-[var(--theme-border)] bg-[var(--theme-surface)] flex items-center gap-2"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleLocalFileAttach}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => setShowDemoPicker((p) => !p)}
                  aria-label="Fotoğraf ekle"
                  className="w-11 h-11 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] flex items-center justify-center text-[var(--theme-text)] hover:border-[var(--theme-accent)] shrink-0"
                >
                  <ImagePlus className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  value={messageDraft}
                  onChange={(e) => setMessageDraft(e.target.value)}
                  placeholder="Üreticiye demo mesaj yazın..."
                  className="flex-1 px-3.5 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)]"
                />
                <button
                  type="submit"
                  aria-label="Mesaj gönder"
                  className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Gönder</span>
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-[var(--theme-text-muted)]">
              Görüntülemek için soldan bir konuşma seçin.
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
