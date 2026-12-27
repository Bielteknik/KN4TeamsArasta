import React, { useState, useEffect } from 'react';
import { Image as ImageIcon, Send, Package, X } from 'lucide-react';
import { CURATED_CRAFT_MEDIA } from '../../data/vendorDemoData';
import { VendorConversation } from '../../types/mall';
import { MediaFrame } from '../MediaFrame';

interface VendorMessagesViewProps {
  conversations: VendorConversation[];
  initialConversationId?: string | null;
  onSendMessage: (
    conversationId: string,
    text: string,
    imageUrl?: string,
    imageCaption?: string
  ) => void;
  onMarkRead: (conversationId: string) => void;
}

export const VendorMessagesView: React.FC<VendorMessagesViewProps> = ({
  conversations,
  initialConversationId,
  onSendMessage,
  onMarkRead,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(
    initialConversationId || conversations[0]?.id || null
  );
  const [messageText, setMessageText] = useState('');
  const [attachedPhoto, setAttachedPhoto] = useState<string | null>(null);
  const [photoPickerOpen, setPhotoPickerOpen] = useState(false);

  useEffect(() => {
    if (initialConversationId) {
      setSelectedId(initialConversationId);
    }
  }, [initialConversationId]);

  const activeConv =
    conversations.find((c) => c.id === selectedId) || conversations[0] || null;

  useEffect(() => {
    if (activeConv && activeConv.unreadCount > 0) {
      onMarkRead(activeConv.id);
    }
  }, [activeConv?.id]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv) return;
    if (!messageText.trim() && !attachedPhoto) return;
    onSendMessage(
      activeConv.id,
      messageText.trim() || 'Atölyeden güncel üretim fotoğrafı paylaşıldı.',
      attachedPhoto || undefined,
      attachedPhoto ? 'Atölye süreç paylaşımı' : undefined
    );
    setMessageText('');
    setAttachedPhoto(null);
    setPhotoPickerOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="pb-4 border-b border-[#D5C6AE]">
        <p className="text-[11px] uppercase tracking-[0.16em] text-[#A58B68] font-semibold">
          Sipariş Bağlantılı İletişim
        </p>
        <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#20201F] mt-0.5">
          Müşteriler ve Mesajlar
        </h1>
        <p className="text-xs text-[#34312C]/80 mt-0.5">
          Kişiselleştirme onayları, renk seçimleri ve üretim aşaması fotoğraflarını doğrudan sipariş kaydına bağlı olarak paylaşın.
        </p>
      </div>

      {conversations.length === 0 ? (
        <div className="p-10 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] text-center text-sm text-[#34312C]/75">
          Bu mağaza için aktif müşteri yazışması bulunmuyor.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Conversations List */}
          <div className="lg:col-span-4 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] divide-y divide-[#D5C6AE]/70 overflow-hidden">
            {conversations.map((conv) => {
              const selected = activeConv?.id === conv.id;
              const last = conv.messages[conv.messages.length - 1];
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setSelectedId(conv.id)}
                  className={`w-full text-left p-4 transition-colors ${
                    selected
                      ? 'bg-[#F5F0E8] ring-1 ring-inset ring-[#A58B68]'
                      : 'hover:bg-[#F5F0E8]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#20201F]">
                      {conv.customerName}
                    </span>
                    <span className="tabular-nums text-[10px] text-[#34312C]/65">
                      {conv.lastMessageAt}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <span className="tabular-nums text-[11px] font-semibold text-[#A58B68]">
                      {conv.orderNumber}
                    </span>
                    {conv.unreadCount > 0 && (
                      <span className="tabular-nums px-1.5 py-0.5 rounded-[4px] bg-[#20201F] text-[#F5F0E8] text-[10px] font-semibold">
                        {conv.unreadCount} yeni
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#34312C] line-clamp-1 mt-1">
                    {conv.productTitle}
                  </p>
                  <p className="text-xs text-[#34312C]/75 line-clamp-1 mt-0.5">
                    {last?.text}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Active Chat Thread */}
          {activeConv && (
            <div className="lg:col-span-8 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] flex flex-col min-h-[520px]">
              {/* Order Linked Header */}
              <div className="px-5 py-3.5 border-b border-[#D5C6AE] bg-[#F5F0E8]/60 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-[#20201F]">
                    {activeConv.customerName}{' '}
                    <span className="font-normal text-xs text-[#34312C]/75">
                      · {activeConv.customerCity}
                    </span>
                  </p>
                  <p className="text-xs text-[#34312C]/80 flex items-center gap-1.5 mt-0.5">
                    <Package className="w-3.5 h-3.5 text-[#A58B68]" />
                    <span className="tabular-nums font-semibold">
                      {activeConv.orderNumber}
                    </span>
                    <span>· {activeConv.productTitle}</span>
                  </p>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[380px]">
                {activeConv.messages.map((msg) => {
                  const isVendor = msg.sender === 'vendor';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        isVendor ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`max-w-[85%] sm:max-w-[75%] rounded-[8px] px-4 py-3 text-xs leading-relaxed ${
                          isVendor
                            ? 'bg-[#20201F] text-[#F5F0E8]'
                            : 'bg-[#F5F0E8] text-[#20201F] border border-[#D5C6AE]'
                        }`}
                      >
                        <p>{msg.text}</p>
                        {msg.imageUrl && (
                          <div className="mt-2.5 rounded-[6px] overflow-hidden border border-[#D5C6AE]/40">
                            <MediaFrame
                              src={msg.imageUrl}
                              alt={msg.imageCaption || 'Paylaşılan fotoğraf'}
                              className="w-56 aspect-[4/3]"
                            />
                            {msg.imageCaption && (
                              <p
                                className={`px-2 py-1 text-[10px] ${
                                  isVendor
                                    ? 'bg-[#34312C] text-[#D5C6AE]'
                                    : 'bg-[#FFFDF9] text-[#34312C]'
                                }`}
                              >
                                {msg.imageCaption}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                      <span className="tabular-nums text-[10px] text-[#34312C]/60 mt-1">
                        {isVendor ? 'Atölyeniz' : activeConv.customerName} · {msg.timestamp}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Photo Attachment Preview */}
              {attachedPhoto && (
                <div className="px-5 py-2 border-t border-[#D5C6AE]/70 bg-[#F5F0E8]/50 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <MediaFrame
                      src={attachedPhoto}
                      alt="Ekli fotoğraf"
                      className="w-10 h-10 rounded-[4px] border border-[#D5C6AE]"
                    />
                    <span className="text-xs font-medium text-[#20201F]">
                      Üretim fotoğrafı mesaja eklendi
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttachedPhoto(null)}
                    className="p-1 text-[#34312C] hover:text-[#B91C1C]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Curated Progress Photo Picker */}
              {photoPickerOpen && (
                <div className="px-5 py-3 border-t border-[#D5C6AE] bg-[#F5F0E8] space-y-2">
                  <p className="text-[11px] font-semibold text-[#34312C]">
                    Atölye Süreç Fotoğrafı Seçin
                  </p>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-32 overflow-y-auto">
                    {CURATED_CRAFT_MEDIA.slice(0, 12).map((m) => (
                      <button
                        key={m.src}
                        type="button"
                        onClick={() => {
                          setAttachedPhoto(m.src);
                          setPhotoPickerOpen(false);
                        }}
                        className="rounded-[4px] overflow-hidden border border-[#D5C6AE] hover:border-[#20201F]"
                      >
                        <MediaFrame src={m.src} alt={m.label} className="aspect-square" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Composer */}
              <form
                onSubmit={handleSubmit}
                className="p-3.5 border-t border-[#D5C6AE] flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => setPhotoPickerOpen((p) => !p)}
                  title="Fotoğraf Paylaş"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-[6px] border border-[#D5C6AE] text-xs font-semibold text-[#34312C] hover:border-[#20201F]"
                >
                  <ImageIcon className="w-4 h-4 text-[#A58B68]" />
                  <span className="hidden sm:inline">Fotoğraf</span>
                </button>
                <input
                  type="text"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder="Müşteriye yanıt veya üretim güncellemesi yazın..."
                  className="flex-1 px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F] focus:outline-none focus:border-[#A58B68]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold hover:bg-[#34312C]"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Gönder</span>
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
