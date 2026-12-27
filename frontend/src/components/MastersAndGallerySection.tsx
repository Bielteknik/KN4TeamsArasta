import React, { useState } from 'react';
import { ArrowUpRight, MapPin } from 'lucide-react';
import { ArtisanStore } from '../types/mall';
import { GALLERY_WORKS } from '../data/mallData';
import { MediaFrame } from './MediaFrame';

interface MastersAndGallerySectionProps {
  stores: ArtisanStore[];
  onOpenStore: (storeId: string) => void;
  onInquiryWork: (workTitle: string) => void;
}

export const MastersAndGallerySection: React.FC<MastersAndGallerySectionProps> = ({
  stores,
  onOpenStore,
  onInquiryWork,
}) => {
  const [selectedMasterIndex, setSelectedMasterIndex] = useState(0);
  const featuredMaster = stores[selectedMasterIndex] || stores[0];
  const [activeWorkIndex, setActiveWorkIndex] = useState(0);
  const activeWork = GALLERY_WORKS[activeWorkIndex] || GALLERY_WORKS[0];

  return (
    <>
      {/* USTALARIMIZ VE ÜRETİCİLERİMİZ */}
      <section id="ustalar" className="py-10 lg:py-14 border-b border-[var(--theme-border)]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 pb-5 border-b border-[var(--theme-border)]">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
                Bağımsız Üreticiler &amp; El Emeği Atölyeleri
              </p>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[var(--theme-text)] mt-1.5">
                Ustalarımız ve Üreticilerimiz
              </h2>
            </div>
            <p className="text-sm text-[var(--theme-text-muted)] max-w-md leading-relaxed">
              İğne oyasından bez bebeğe, keten dokumadan seramiğe kadar her ürünün arkasındaki gerçek insanlarla ve hikâyeleriyle tanışın.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] overflow-hidden flex flex-col">
              <div className="aspect-[4/3] w-full">
                <MediaFrame
                  src={featuredMaster.coverImage}
                  alt={featuredMaster.storeName}
                  className="w-full h-full"
                />
              </div>
              <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between bg-[var(--theme-surface)]">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--theme-accent)] font-semibold">
                    <span>{featuredMaster.title}</span>
                    <span className="tabular-nums">{featuredMaster.yearsOfCraft} Yıl Deneyim</span>
                  </div>
                  <h3 className="text-2xl font-bold text-[var(--theme-text)] mt-2">
                    {featuredMaster.artisanName}
                  </h3>
                  <p className="text-xs text-[var(--theme-text-muted)] mt-1 inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                    <span>{featuredMaster.city}</span>
                  </p>
                  <blockquote className="font-editorial-italic text-xl text-[var(--theme-text)] mt-4 pt-4 border-t border-[var(--theme-border)] leading-snug">
                    “{featuredMaster.quote}”
                  </blockquote>
                  <p className="text-sm text-[var(--theme-text-muted)] mt-3 leading-relaxed">
                    {featuredMaster.story}
                  </p>
                </div>

                <div className="mt-6 pt-5 border-t border-[var(--theme-border)] flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.12em] text-[var(--theme-accent)] font-semibold">
                      Üretici Mağazası
                    </p>
                    <p className="text-sm font-semibold text-[var(--theme-text)]">
                      {featuredMaster.storeName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenStore(featuredMaster.id)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Mağazaya Git</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col justify-between gap-4">
              {stores.map((master, index) => {
                const active = index === selectedMasterIndex;
                return (
                  <div
                    key={master.id}
                    className={`rounded-[8px] border p-5 sm:p-6 transition-colors duration-150 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      active
                        ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                        : 'border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedMasterIndex(index)}
                      className="text-left flex-1 min-w-0"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`font-semibold ${
                            active
                              ? 'text-[var(--theme-on-primary-accent)]'
                              : 'text-[var(--theme-accent)]'
                          }`}
                        >
                          {master.city}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            active
                              ? 'text-[var(--theme-on-primary-muted)]'
                              : 'text-[var(--theme-text-muted)]'
                          }
                        >
                          {master.title}
                        </span>
                      </div>
                      <h4 className="text-lg sm:text-xl font-bold mt-1">
                        {master.artisanName} — {master.storeName}
                      </h4>
                      <p
                        className={`text-xs sm:text-sm mt-1.5 line-clamp-2 ${
                          active
                            ? 'text-[var(--theme-on-primary-muted)]'
                            : 'text-[var(--theme-text-muted)]'
                        }`}
                      >
                        Uzmanlık: {master.specialty}
                      </p>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenStore(master.id)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-xs font-semibold transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[var(--theme-surface)] text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)]'
                            : 'border border-[var(--theme-accent)] text-[var(--theme-accent)] hover:bg-[var(--theme-primary)] hover:border-[var(--theme-primary)] hover:text-[var(--theme-on-primary)]'
                        }`}
                      >
                        <span>Mağaza</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* KİŞİYE ÖZEL & USTA ÜRETİMLERİ SEÇKİSİ */}
      <section id="ozel-secki" className="py-10 lg:py-14 bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 pb-5 border-b border-[var(--theme-border)]">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
                Kişiye Özel &amp; El Yapımı Seçki
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[var(--theme-text)] mt-1.5">
                Atölyelerden Özel Üretimler
              </h2>
            </div>
            <p className="text-sm text-[var(--theme-text-muted)] max-w-md leading-relaxed">
              Mekâna özel ölçüde hazırlanan tekli el dokumaları, masif ahşap tasarımlar ve odun fırını çömlek üretimleri.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-6 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden">
              <div className="aspect-[4/3]">
                <MediaFrame
                  src={activeWork.image}
                  alt={activeWork.title}
                  className="w-full h-full"
                />
              </div>
              <div className="px-5 py-3.5 border-t border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--theme-text-muted)]">
                <span>{activeWork.exhibition}</span>
                <span className="tabular-nums text-[var(--theme-accent)] font-semibold">
                  Kod: {activeWork.accessionNumber}
                </span>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col justify-between rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                  Özel Tasarım Detayı
                </p>
                <h3 className="text-2xl font-bold text-[var(--theme-text)] mt-1.5">
                  {activeWork.title}
                </h3>
                <p className="text-sm text-[var(--theme-text-muted)] mt-1">{activeWork.artist}</p>

                <dl className="mt-5 border-t border-[var(--theme-border)] divide-y divide-[var(--theme-border)] text-sm">
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-[var(--theme-text-muted)]">Malzeme</dt>
                    <dd className="text-right text-[var(--theme-text)]">{activeWork.medium}</dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-[var(--theme-text-muted)]">Ölçüler</dt>
                    <dd className="text-right text-[var(--theme-text)] tabular-nums">{activeWork.dimensions}</dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-[var(--theme-text-muted)]">Durum</dt>
                    <dd className="text-right text-[var(--theme-text)]">{activeWork.availability}</dd>
                  </div>
                  <div className="py-2.5 flex justify-between items-baseline gap-4">
                    <dt className="text-[var(--theme-text-muted)]">Atölye Fiyatı</dt>
                    <dd className="tabular-nums font-editorial text-2xl font-semibold text-[var(--theme-text)]">
                      {activeWork.price.toLocaleString('tr-TR')} ₺
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => onInquiryWork(activeWork.title)}
                    className="px-5 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
                  >
                    Özel Sipariş / Bilgi Al
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenStore(activeWork.storeId)}
                    className="px-5 py-2.5 rounded-[8px] border border-[var(--theme-accent)] text-[var(--theme-accent)] text-sm font-semibold hover:bg-[var(--theme-surface-muted)] transition-colors"
                  >
                    Üretici Mağazası
                  </button>
                </div>
              </div>

              <div className="mt-6 pt-5 border-t border-[var(--theme-border)]">
                <p className="text-xs uppercase tracking-[0.12em] text-[var(--theme-accent)] font-semibold mb-3">
                  Diğer Özel Tasarımlar
                </p>
                <div className="grid grid-cols-3 gap-3">
                  {GALLERY_WORKS.map((work, idx) => (
                    <button
                      key={work.id}
                      type="button"
                      onClick={() => setActiveWorkIndex(idx)}
                      className={`text-left p-2.5 rounded-[8px] border transition-colors ${
                        idx === activeWorkIndex
                          ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                          : 'border-[var(--theme-border)] bg-[var(--theme-background)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]'
                      }`}
                    >
                      <p
                        className={`tabular-nums text-[10px] font-semibold ${
                          idx === activeWorkIndex
                            ? 'text-[var(--theme-on-primary-accent)]'
                            : 'text-[var(--theme-accent)]'
                        }`}
                      >
                        {work.accessionNumber}
                      </p>
                      <p className="text-xs font-medium mt-0.5 line-clamp-1">
                        {work.title}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
