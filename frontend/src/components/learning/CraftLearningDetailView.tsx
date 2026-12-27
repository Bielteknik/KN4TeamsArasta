import React, { useMemo } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Hammer,
  Info,
  MapPin,
  Store,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  ArtisanStore,
  CraftLearningItem,
  CraftLearningStep,
  CustomerLearningProgress,
  Product,
} from '../../types/mall';
import { MediaFrame } from '../MediaFrame';
import { ProductCard } from '../ProductCard';

interface CraftLearningDetailViewProps {
  item: CraftLearningItem;
  levelDescription: string;
  store?: ArtisanStore;
  relatedProducts: Product[];
  similarItems: CraftLearningItem[];
  favoriteIds: string[];
  isFollowingStore: boolean;
  learningProgress: CustomerLearningProgress;
  onBackToList: () => void;
  onNavigateHome: () => void;
  onOpenMasterProfile: (storeId: string) => void;
  onOpenStore: (storeId: string) => void;
  onToggleFollowStore: (storeId: string) => void;
  onSelectProduct: (product: Product) => void;
  onToggleFavorite: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onSelectItem: (slug: string) => void;
  onStartLearning: (itemId: string) => void;
  onToggleStep: (
    itemId: string,
    stepIndex: number,
    step: CraftLearningStep
  ) => void;
  onSetLastSection: (itemId: string, step: CraftLearningStep) => void;
  onToggleSaveItem: (itemId: string) => void;
  onToggleCompleteItem: (itemId: string) => void;
}

const VALID_VIDEO_URL_PATTERN = /^(\/|https?:\/\/).*\.(mp4|webm|mov)(\?|$)/i;

export const CraftLearningDetailView: React.FC<CraftLearningDetailViewProps> = ({
  item,
  levelDescription,
  store,
  relatedProducts,
  similarItems,
  favoriteIds,
  isFollowingStore,
  learningProgress,
  onBackToList,
  onNavigateHome,
  onOpenMasterProfile,
  onOpenStore,
  onToggleFollowStore,
  onSelectProduct,
  onToggleFavorite,
  onAddToCart,
  onSelectItem,
  onStartLearning,
  onToggleStep,
  onSetLastSection,
  onToggleSaveItem,
  onToggleCompleteItem,
}) => {
  const hasRealVideo = Boolean(
    item.videoSourceUrl && VALID_VIDEO_URL_PATTERN.test(item.videoSourceUrl.trim())
  );

  const isStarted = learningProgress.startedIds.includes(item.id);
  const isCompleted = learningProgress.completedIds.includes(item.id);
  const isSaved = learningProgress.savedIds.includes(item.id);
  const lastBookmark = learningProgress.lastVisitedSections[item.id];

  const completedStepsCount = useMemo(
    () =>
      item.steps.filter((_, idx) =>
        learningProgress.completedStepKeys.includes(`${item.id}-step-${idx}`)
      ).length,
    [item.id, item.steps, learningProgress.completedStepKeys]
  );

  const progressRatio =
    item.steps.length > 0
      ? Math.round((completedStepsCount / item.steps.length) * 100)
      : 0;

  const scrollToSteps = () => {
    if (!isStarted && !isCompleted) {
      onStartLearning(item.id);
    }
    const target = document.getElementById('atolyeden-adimlar');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="bg-[var(--theme-background)] min-h-screen">
      {/* Top Breadcrumb */}
      <div className="border-b border-[var(--theme-border)] bg-[var(--theme-surface)]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <nav
            aria-label="Sayfa yolu"
            className="flex flex-wrap items-center gap-2 text-xs text-[var(--theme-text-muted)]"
          >
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigateHome();
              }}
              className="hover:text-[var(--theme-text)]"
            >
              Ana Sayfa
            </a>
            <span aria-hidden="true">/</span>
            <a
              href="/ogrenme"
              onClick={(e) => {
                e.preventDefault();
                onBackToList();
              }}
              className="hover:text-[var(--theme-text)]"
            >
              ARASTA Atölyeler
            </a>
            <span aria-hidden="true">/</span>
            <span className="text-[var(--theme-text)]">{item.craftArea}</span>
            <span aria-hidden="true">/</span>
            <span className="text-[var(--theme-accent)] font-semibold">
              {item.level}
            </span>
          </nav>

          <button
            type="button"
            onClick={onBackToList}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] min-h-[36px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>ARASTA Atölyelere Dön</span>
          </button>
        </div>
      </div>

      <article className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-12 space-y-12">
        {/* Top Hero / Overview Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
              <span>{item.craftArea}</span>
              <span aria-hidden="true">·</span>
              <span>{item.level}</span>
              <span aria-hidden="true">·</span>
              <span>{item.format}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{item.duration}</span>
            </div>

            <h1 className="font-editorial text-3xl sm:text-4xl lg:text-[42px] font-semibold text-[var(--theme-text)] leading-[1.12]">
              {item.title}
            </h1>

            <p className="text-base sm:text-lg text-[var(--theme-text-muted)] leading-relaxed">
              {item.summary}
            </p>

            {/* Master Profile Card + Follow + Go to Store */}
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                {store && (
                  <div className="w-12 h-12 rounded-[8px] border border-[var(--theme-border)] overflow-hidden shrink-0 bg-[var(--theme-surface-muted)]">
                    <MediaFrame
                      src={store.profileImage || store.coverImage}
                      alt={item.masterName}
                      className="w-full h-full"
                    />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[var(--theme-text)] truncate">
                    {item.masterName}
                  </p>
                  <p className="text-xs text-[var(--theme-text-muted)] truncate">
                    {item.masterRole} · {item.city}
                  </p>
                </div>
              </div>

              {store && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenMasterProfile(store.id)}
                    className="px-3.5 py-2 min-h-[40px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)] transition-colors"
                  >
                    Usta Profili
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenStore(store.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)] transition-colors"
                  >
                    <Store className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                    <span>Mağazaya Git</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFollowStore(store.id)}
                    aria-pressed={isFollowingStore}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-[8px] text-xs font-semibold border transition-colors ${
                      isFollowingStore
                        ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)]/45 text-[var(--theme-text)]'
                        : 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] hover:bg-[var(--theme-primary-hover)]'
                    }`}
                  >
                    {isFollowingStore ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                        <span>Takip Ediliyor</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Ustayı Takip Et</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Honest Account-Synced Learning Progress Actions (Zero Certificates) */}
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs">
                  <span className="font-bold text-[var(--theme-text)]">
                    Öğrenme Takibim:
                  </span>{' '}
                  <span className="text-[var(--theme-text-muted)] tabular-nums">
                    {completedStepsCount} / {item.steps.length} aşama işaretlendi ({progressRatio}%)
                  </span>
                  {lastBookmark && (
                    <span className="block sm:inline sm:ml-2 text-[var(--theme-accent)] font-semibold">
                      · Son kaldığınız bölüm: Adım {lastBookmark.stepNumber} ({lastBookmark.stepTitle})
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!isStarted && !isCompleted && (
                    <button
                      type="button"
                      onClick={() => onStartLearning(item.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)]"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Rehbere Başla</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onToggleSaveItem(item.id)}
                    aria-pressed={isSaved}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-[8px] border text-xs font-semibold transition-colors ${
                      isSaved
                        ? 'border-[var(--theme-accent)] bg-[var(--theme-surface)] text-[var(--theme-accent)]'
                        : 'border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]'
                    }`}
                  >
                    <Bookmark
                      className="w-3.5 h-3.5"
                      fill={isSaved ? 'currentColor' : 'none'}
                    />
                    <span>{isSaved ? 'Kaydedildi' : 'Daha Sonra Oku'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleCompleteItem(item.id)}
                    aria-pressed={isCompleted}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-[8px] border text-xs font-semibold transition-colors ${
                      isCompleted
                        ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                        : 'border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {isCompleted ? 'Tamamlandı Olarak İşaretli' : 'Tamamladım'}
                    </span>
                  </button>
                </div>
              </div>

              <div
                aria-label="Rehber ilerleme çubuğu"
                className="w-full h-1.5 rounded-[4px] bg-[var(--theme-border)] overflow-hidden"
              >
                <div
                  className="h-full bg-[var(--theme-primary)] transition-all duration-300"
                  style={{ width: `${isCompleted ? 100 : progressRatio}%` }}
                />
              </div>
            </div>
          </div>

          {/* Visual / Real Video Container — Honest Handling */}
          <div className="lg:col-span-5 space-y-3">
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden">
              <div className="aspect-[16/10] bg-[var(--theme-surface-muted)]">
                {hasRealVideo ? (
                  <video
                    src={item.videoSourceUrl}
                    poster={item.coverImage}
                    controls
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <MediaFrame
                    src={item.coverImage}
                    alt={item.title}
                    className="w-full h-full"
                  />
                )}
              </div>

              <div className="p-4 border-t border-[var(--theme-border)] bg-[var(--theme-surface)] flex items-start justify-between gap-3">
                <div className="text-xs text-[var(--theme-text-muted)] leading-relaxed flex items-start gap-2">
                  <Info className="w-4 h-4 text-[var(--theme-accent)] shrink-0 mt-0.5" />
                  <span>
                    {hasRealVideo
                      ? `Atölye videosu oynatılabilir durumdadır (${item.duration}).`
                      : `Görsel & Yazılı Atölye Rehberi: Bu içerik için video kaydı henüz yüklenmedi; usta fotoğrafları ve ${item.steps.length} aşamalı yazılı uygulama rehberi sunulmaktadır.`}
                  </span>
                </div>
                {!hasRealVideo && (
                  <button
                    type="button"
                    onClick={scrollToSteps}
                    className="px-3 py-1.5 min-h-[34px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)] whitespace-nowrap shrink-0"
                  >
                    Adımlara Geç ↓
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Main Content Grid: Intro + Steps | Prerequisites + Materials + Level Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-8">
            <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8 space-y-4">
              <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                Atölyeden Giriş Notu
              </p>
              <div className="space-y-3 text-base text-[var(--theme-text)] leading-[1.8]">
                {item.introParagraphs.map((para, pIdx) => (
                  <p key={pIdx}>{para}</p>
                ))}
              </div>
              <blockquote className="pt-4 mt-4 border-t border-[var(--theme-border)] font-editorial-italic text-xl sm:text-2xl text-[var(--theme-text)] leading-snug">
                “{item.quote}”
              </blockquote>
            </section>

            {/* Step-by-Step Interactive Guide */}
            <section id="atolyeden-adimlar" className="space-y-4 scroll-mt-24">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold text-[var(--theme-text)]">
                    Adım Adım Üretim ve Gözlem Akışı
                  </h2>
                  <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                    Tamamladığınız aşamaları işaretleyin veya kaldığınız bölümü hesabınıza kaydedin.
                  </p>
                </div>
                <span className="text-xs font-semibold text-[var(--theme-accent)] tabular-nums">
                  {completedStepsCount} / {item.steps.length} aşama
                </span>
              </div>

              {item.steps.map((step, idx) => {
                const key = `${item.id}-step-${idx}`;
                const done = learningProgress.completedStepKeys.includes(key);
                const isLastVisited = lastBookmark?.stepNumber === step.stepNumber;
                return (
                  <div
                    key={key}
                    className={`rounded-[8px] border p-5 sm:p-6 transition-colors ${
                      done
                        ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)]/30'
                        : 'border-[var(--theme-border)] bg-[var(--theme-surface)]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <span className="w-9 h-9 rounded-[8px] bg-[var(--theme-surface-muted)] border border-[var(--theme-border)] flex items-center justify-center text-xs font-bold text-[var(--theme-accent)] tabular-nums shrink-0 mt-0.5">
                          {step.stepNumber}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg font-bold text-[var(--theme-text)]">
                              {step.title}
                            </h3>
                            {step.duration && (
                              <span className="text-xs text-[var(--theme-accent)] font-semibold">
                                · {step.duration}
                              </span>
                            )}
                            {isLastVisited && (
                              <span className="text-[11px] font-semibold text-[var(--theme-primary)]">
                                · Son kaldığınız bölüm
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-[var(--theme-text-muted)] mt-1.5 leading-relaxed">
                            {step.detail}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap sm:flex-col items-center sm:items-end gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleStep(item.id, idx, step)}
                          aria-pressed={done}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-[8px] text-xs font-semibold border transition-colors ${
                            done
                              ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)] border-[var(--theme-primary)]'
                              : 'bg-[var(--theme-background)] text-[var(--theme-text)] border-[var(--theme-border)] hover:border-[var(--theme-accent)]'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{done ? 'İncelendi' : 'Tamamla'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onSetLastSection(item.id, step)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] text-[11px] font-semibold transition-colors ${
                            isLastVisited
                              ? 'text-[var(--theme-primary)] bg-[var(--theme-surface-muted)]'
                              : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                          }`}
                        >
                          <Bookmark className="w-3 h-3" />
                          <span>
                            {isLastVisited ? 'Kaldığım Yer' : 'Burada Kaldım'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>
          </div>

          {/* Right Sidebar: Level, Prerequisites, Workshop Materials & Tools */}
          <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-2.5">
              <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold inline-flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5" />
                <span>Eğitim Seviyesi ve Ön Koşullar</span>
              </p>
              <p className="text-lg font-bold text-[var(--theme-text)]">
                {item.level}
              </p>
              <p className="text-xs text-[var(--theme-text-muted)] leading-relaxed">
                {levelDescription}
              </p>
              {item.prerequisites && item.prerequisites.length > 0 && (
                <div className="pt-3 mt-3 border-t border-[var(--theme-border)] space-y-2">
                  <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[var(--theme-text)] inline-flex items-center gap-1.5">
                    <ClipboardCheck className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                    <span>Ön Koşul Bilgisi</span>
                  </p>
                  <ul className="space-y-1.5 text-xs text-[var(--theme-text-muted)] leading-relaxed">
                    {item.prerequisites.map((pre, pIdx) => (
                      <li key={pIdx} className="flex items-start gap-2">
                        <span className="text-[var(--theme-accent)] font-bold">·</span>
                        <span>{pre}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-3">
              <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold inline-flex items-center gap-1.5">
                <Hammer className="w-3.5 h-3.5" />
                <span>Gerekli Malzeme ve Atölye Araçları</span>
              </p>
              <ul className="space-y-2.5 text-sm text-[var(--theme-text)]">
                {item.toolsAndMaterials.map((tool, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 pb-2.5 border-b border-[var(--theme-border)] last:border-b-0 last:pb-0"
                  >
                    <span className="text-[var(--theme-accent)] font-bold">·</span>
                    <span>{tool}</span>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-[var(--theme-text-muted)] pt-2 border-t border-[var(--theme-border)] leading-relaxed">
                Bu liste ustanın atölye gözlemi için kullanılan ekipmanları tanıtır; hammadde veya ham araç satışı için ayrı stok oluşturulmaz. Bu teknikle üretilen bitmiş el emeği eserlere aşağıdan ulaşabilirsiniz.
              </p>
            </div>
          </aside>
        </div>

        {/* Real Catalog Products Produced with This Technique */}
        {relatedProducts.length > 0 && (
          <section className="pt-10 border-t border-[var(--theme-border)]">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
                  Bu Teknikle Üretilen Doğrulanmış Eserler
                </p>
                <h2 className="text-2xl font-bold text-[var(--theme-text)] mt-1">
                  Atölyeden İlgili El Emeği Ürünler
                </h2>
              </div>
              {store && (
                <button
                  type="button"
                  onClick={() => onOpenStore(store.id)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] underline underline-offset-4 self-start sm:self-auto"
                >
                  <span>{store.storeName} Vitrinine Git</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {relatedProducts.map((product) => (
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

        {/* Similar Guides */}
        {similarItems.length > 0 && (
          <section className="pt-10 border-t border-[var(--theme-border)]">
            <div className="flex items-center justify-between gap-3 mb-5">
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)]">
                Benzer Teknik ve Usta Rehberleri
              </h2>
              <button
                type="button"
                onClick={onBackToList}
                className="text-xs font-semibold text-[var(--theme-accent)] hover:underline"
              >
                Tüm Rehberler →
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {similarItems.map((sim) => (
                <a
                  key={sim.id}
                  href={`/ogrenme/${sim.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onSelectItem(sim.slug);
                  }}
                  className="group rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between hover:border-[var(--theme-accent)] transition-colors"
                >
                  <div>
                    <div className="aspect-[16/10] bg-[var(--theme-surface-muted)] overflow-hidden">
                      <MediaFrame
                        src={sim.coverImage}
                        alt={sim.title}
                        className="w-full h-full"
                        imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="p-5">
                      <p className="text-[11px] font-semibold text-[var(--theme-accent)]">
                        {sim.craftArea} · {sim.level}
                      </p>
                      <h3 className="text-base font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] mt-1.5 leading-snug">
                        {sim.title}
                      </h3>
                      <p className="text-xs text-[var(--theme-text-muted)] mt-2 line-clamp-2">
                        {sim.summary}
                      </p>
                    </div>
                  </div>
                  <div className="px-5 pb-4 pt-3 border-t border-[var(--theme-border)] flex items-center justify-between text-xs text-[var(--theme-text-muted)]">
                    <span className="truncate">{sim.masterName}</span>
                    <span className="font-semibold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] shrink-0 ml-2">
                      İncele →
                    </span>
                  </div>
                </a>
              ))}
            </div>
          </section>
        )}
      </article>
    </div>
  );
};
