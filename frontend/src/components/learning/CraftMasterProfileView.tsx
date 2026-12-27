import React from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Heart,
  MapPin,
  Store,
  UserPlus,
} from 'lucide-react';
import {
  ArtisanStore,
  CraftLearningItem,
  CustomerLearningProgress,
  Product,
  SocialEvent,
} from '../../types/mall';
import { MediaFrame } from '../MediaFrame';
import { ProductCard } from '../ProductCard';

interface CraftMasterProfileViewProps {
  store: ArtisanStore;
  masterItems: CraftLearningItem[];
  storeProducts: Product[];
  storeEvents: SocialEvent[];
  favoriteIds: string[];
  isFollowing: boolean;
  learningProgress: CustomerLearningProgress;
  onBackToMasters: () => void;
  onSelectItem: (slug: string) => void;
  onOpenStore: (storeId: string) => void;
  onToggleFollowStore: (storeId: string) => void;
  onSelectProduct: (product: Product) => void;
  onToggleFavorite: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onOpenEventsTab: () => void;
}

export const CraftMasterProfileView: React.FC<CraftMasterProfileViewProps> = ({
  store,
  masterItems,
  storeProducts,
  storeEvents,
  favoriteIds,
  isFollowing,
  learningProgress,
  onBackToMasters,
  onSelectItem,
  onOpenStore,
  onToggleFollowStore,
  onSelectProduct,
  onToggleFavorite,
  onAddToCart,
  onOpenEventsTab,
}) => {
  const expertise =
    store.expertiseAreas && store.expertiseAreas.length > 0
      ? store.expertiseAreas
      : [store.specialty];

  return (
    <div className="bg-[var(--theme-background)] min-h-screen">
      {/* Top Breadcrumb Bar */}
      <div className="border-b border-[var(--theme-border)] bg-[var(--theme-surface)]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <nav
            aria-label="Usta Profili Sayfa Yolu"
            className="flex flex-wrap items-center gap-2 text-xs text-[var(--theme-text-muted)]"
          >
            <a
              href="/ogrenme?sekme=ustalar"
              onClick={(e) => {
                e.preventDefault();
                onBackToMasters();
              }}
              className="hover:text-[var(--theme-text)]"
            >
              ARASTA Atölyeler · Ustalar &amp; Eğitmenler
            </a>
            <span aria-hidden="true">/</span>
            <span className="text-[var(--theme-accent)] font-semibold">
              {store.artisanName}
            </span>
          </nav>

          <button
            type="button"
            onClick={onBackToMasters}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] min-h-[36px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Tüm Ustalara Dön</span>
          </button>
        </div>
      </div>

      {/* Master Identity Showcase */}
      <section className="border-b border-[var(--theme-border)] bg-[var(--theme-surface)]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4 space-y-4">
              <div className="aspect-[4/3] rounded-[8px] border border-[var(--theme-border)] overflow-hidden bg-[var(--theme-surface-muted)]">
                <MediaFrame
                  src={store.profileImage || store.coverImage}
                  alt={`${store.artisanName} — ${store.storeName}`}
                  className="w-full h-full"
                />
              </div>

              <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-4 grid grid-cols-3 gap-3 text-center">
                <div>
                  <span className="font-editorial text-2xl font-semibold text-[var(--theme-text)] tabular-nums block leading-none">
                    {store.yearsOfCraft} Yıl
                  </span>
                  <span className="text-[11px] text-[var(--theme-text-muted)] block mt-1">
                    Zanaat Deneyimi
                  </span>
                </div>
                <div className="border-x border-[var(--theme-border)] px-2">
                  <span className="font-editorial text-2xl font-semibold text-[var(--theme-text)] tabular-nums block leading-none">
                    {masterItems.length}
                  </span>
                  <span className="text-[11px] text-[var(--theme-text-muted)] block mt-1">
                    Atölye Rehberi
                  </span>
                </div>
                <div>
                  <span className="font-editorial text-2xl font-semibold text-[var(--theme-text)] tabular-nums block leading-none">
                    {storeProducts.length}
                  </span>
                  <span className="text-[11px] text-[var(--theme-text-muted)] block mt-1">
                    Eser Kataloğu
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-8 space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                <span>Usta &amp; Eğitmen Profili</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{store.city}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>{store.storeName}</span>
              </div>

              <div>
                <h1 className="font-editorial text-3xl sm:text-4xl lg:text-5xl font-semibold text-[var(--theme-text)] leading-[1.08]">
                  {store.artisanName}
                </h1>
                <p className="text-sm sm:text-base text-[var(--theme-accent)] font-semibold mt-1.5">
                  {store.title} · {store.specialty}
                </p>
              </div>

              <p className="text-sm sm:text-base text-[var(--theme-text)] leading-[1.75]">
                {store.story}
              </p>

              {store.productionPhilosophy && (
                <p className="text-sm text-[var(--theme-text-muted)] leading-relaxed rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] px-4 py-3">
                  {store.productionPhilosophy}
                </p>
              )}

              <blockquote className="pt-4 border-t border-[var(--theme-border)] font-editorial-italic text-xl sm:text-2xl text-[var(--theme-text)] leading-snug">
                “{store.quote}”
              </blockquote>

              {/* Expertise Areas without static pill boxes */}
              <div className="pt-4 border-t border-[var(--theme-border)] flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs">
                <span className="uppercase tracking-[0.12em] font-semibold text-[var(--theme-accent)] inline-flex items-center gap-1">
                  <Award className="w-3.5 h-3.5" />
                  <span>Uzmanlık Alanları:</span>
                </span>
                <span className="text-[var(--theme-text)] font-medium">
                  {expertise.join(' · ')}
                </span>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenStore(store.id)}
                  className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
                >
                  <Store className="w-4 h-4" />
                  <span>{store.storeName} Mağazasını Aç</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onToggleFollowStore(store.id)}
                  aria-pressed={isFollowing}
                  className={`inline-flex items-center gap-2 px-4 py-3 min-h-[44px] rounded-[8px] border text-xs sm:text-sm font-semibold transition-colors ${
                    isFollowing
                      ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)]/50 text-[var(--theme-text)]'
                      : 'border-[var(--theme-border)] bg-[var(--theme-background)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]'
                  }`}
                >
                  {isFollowing ? (
                    <>
                      <Check className="w-4 h-4 text-[var(--theme-accent)]" />
                      <span>Atölyeyi Takip Ediyorsunuz</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4 text-[var(--theme-accent)]" />
                      <span>Atölyeyi Takip Et ({store.followerCount})</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14 space-y-12">
        {/* Guides Created by This Master */}
        <section>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[var(--theme-border)] mb-6">
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Ustanın Paylaştığı Teknikler</span>
              </p>
              <h2 className="text-2xl font-bold text-[var(--theme-text)] mt-1">
                {store.artisanName} Atölye Rehberleri ({masterItems.length})
              </h2>
            </div>
          </div>

          {masterItems.length === 0 ? (
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 text-sm text-[var(--theme-text-muted)]">
              Bu ustaya ait yazılı veya görsel teknik rehber henüz yayına eklenmemiştir. Mağaza sayfasından üretim notlarını inceleyebilirsiniz.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {masterItems.map((item) => {
                const isSaved = learningProgress.savedIds.includes(item.id);
                const isCompleted = learningProgress.completedIds.includes(item.id);
                const isStarted = learningProgress.startedIds.includes(item.id);
                return (
                  <article
                    key={item.id}
                    className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between group"
                  >
                    <div>
                      <a
                        href={`/ogrenme/${item.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onSelectItem(item.slug);
                        }}
                        className="block aspect-[16/10] overflow-hidden bg-[var(--theme-surface-muted)]"
                      >
                        <MediaFrame
                          src={item.coverImage}
                          alt={item.title}
                          className="w-full h-full"
                          imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      </a>
                      <div className="p-5">
                        <p className="text-[11px] font-semibold text-[var(--theme-accent)]">
                          {item.level} · {item.format} · {item.duration}
                        </p>
                        <a
                          href={`/ogrenme/${item.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            onSelectItem(item.slug);
                          }}
                          className="block mt-1.5"
                        >
                          <h3 className="text-lg font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors leading-snug">
                            {item.title}
                          </h3>
                        </a>
                        <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-2 line-clamp-2 leading-relaxed">
                          {item.summary}
                        </p>
                      </div>
                    </div>
                    <div className="px-5 pb-4 pt-3 border-t border-[var(--theme-border)] flex items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--theme-text-muted)] inline-flex items-center gap-1">
                        {isCompleted ? (
                          <span className="font-semibold text-[var(--theme-primary)]">
                            Tamamlandı
                          </span>
                        ) : isStarted ? (
                          <span className="font-semibold text-[var(--theme-accent)]">
                            Devam Ediyor
                          </span>
                        ) : isSaved ? (
                          <span className="inline-flex items-center gap-1">
                            <Heart className="w-3 h-3 text-[var(--theme-accent)] fill-current" />
                            <span>Kaydedildi</span>
                          </span>
                        ) : (
                          <span>{item.craftArea}</span>
                        )}
                      </span>
                      <a
                        href={`/ogrenme/${item.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onSelectItem(item.slug);
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)]"
                      >
                        <span>Rehberi Aç</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Master's Workshop Events if present */}
        {storeEvents.length > 0 && (
          <section className="pt-8 border-t border-[var(--theme-border)]">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                  Atölye Buluşmaları (Demo Takvim)
                </p>
                <h2 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)] mt-1">
                  {store.artisanName} ile Planlanan Oturumlar
                </h2>
              </div>
              <button
                type="button"
                onClick={onOpenEventsTab}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-accent)] hover:underline self-start sm:self-auto"
              >
                <span>Tüm Etkinlik Takvimini Gör</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {storeEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--theme-accent)]">
                    <span>{ev.typeLabel}</span>
                    <span>{ev.priceLabel}</span>
                  </div>
                  <h3 className="text-base font-bold text-[var(--theme-text)]">
                    {ev.title}
                  </h3>
                  <p className="text-xs text-[var(--theme-text-muted)] leading-relaxed">
                    {ev.summary}
                  </p>
                  <div className="pt-2 border-t border-[var(--theme-border)] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--theme-text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                      <span>{ev.date}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                      <span>{ev.time}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                      <span>{ev.location}</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Authentic Store Products Created by This Master */}
        {storeProducts.length > 0 && (
          <section className="pt-8 border-t border-[var(--theme-border)]">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                  Atölye Vitrini
                </p>
                <h2 className="text-2xl font-bold text-[var(--theme-text)] mt-1">
                  {store.storeName} El Emeği Eserleri
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onOpenStore(store.id)}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] underline underline-offset-4 self-start sm:self-auto"
              >
                <span>Mağazadaki Tüm Ürünleri Gör</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {storeProducts.slice(0, 6).map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isFavorite={favoriteIds.includes(product.id)}
                  onToggleFavorite={onToggleFavorite}
                  onAddToCart={onAddToCart}
                  onSelectProduct={onSelectProduct}
                  onOpenStore={onOpenStore}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
