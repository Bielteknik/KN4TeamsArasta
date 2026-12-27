import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Bookmark,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  Link2,
  MapPin,
  Share2,
  ShoppingBag,
  Store,
  X,
} from 'lucide-react';
import { FEATURED_COLLECTIONS } from '../data/mallData';
import {
  ArtisanStore,
  CategorySlug,
  Collection,
  EditorialStory,
  Product,
} from '../types/mall';
import { MediaFrame } from './MediaFrame';

interface StoryDetailPageProps {
  story: EditorialStory;
  allStories: EditorialStory[];
  stores: ArtisanStore[];
  products: Product[];
  collections?: Collection[];
  favoriteIds: string[];
  followedStoreIds: string[];
  favoriteCollectionIds?: string[];
  onNavigateHome: () => void;
  onOpenStoriesHub: (category?: string) => void;
  onOpenStory: (slug: string) => void;
  onOpenStore: (storeId: string) => void;
  onSelectProduct: (product: Product) => void;
  onSelectCategory?: (slug: CategorySlug) => void;
  onToggleFavorite: (product: Product) => void;
  onToggleFollowStore: (storeId: string) => void;
  onToggleFavoriteCollection?: (collectionId: string) => void;
  onAddToCart: (product: Product) => void;
}

type OpeningArchetype = 'split-feature' | 'asymmetric-folio' | 'panoramic-spread';
type NarrativeRhythm = 'editorial-spread' | 'centered-feature' | 'asymmetric-journal';

const FAVORITE_STORIES_STORAGE_KEY = 'arasta_v7_favorite_stories';

function loadSavedStorySlugs(): string[] {
  try {
    const raw = window.localStorage.getItem(FAVORITE_STORIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const StoryDetailPage: React.FC<StoryDetailPageProps> = ({
  story,
  allStories,
  stores,
  products,
  collections = FEATURED_COLLECTIONS,
  favoriteIds,
  followedStoreIds,
  favoriteCollectionIds = [],
  onNavigateHome,
  onOpenStoriesHub,
  onOpenStory,
  onOpenStore,
  onSelectProduct,
  onSelectCategory,
  onToggleFavorite,
  onToggleFollowStore,
  onToggleFavoriteCollection,
  onAddToCart,
}) => {
  const [copied, setCopied] = useState(false);
  const [closingShared, setClosingShared] = useState(false);
  const [addedProductId, setAddedProductId] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [savedStorySlugs, setSavedStorySlugs] = useState<string[]>(loadSavedStorySlugs);

  const featuredStore = stores.find((s) => s.id === story.featuredStoreId);

  const relatedProducts = useMemo(
    () =>
      story.relatedProductIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [story.relatedProductIds, products]
  );

  const relatedCollections = useMemo(() => {
    const productCategories = new Set(relatedProducts.map((p) => p.categorySlug));
    const scored = collections
      .map((col) => {
        let score = 0;
        if (col.storeId && col.storeId === story.featuredStoreId) score += 3;
        if (productCategories.has(col.categorySlug)) score += 2;
        if (featuredStore && col.categorySlug === featuredStore.categorySlug) score += 1;
        return { col, score };
      })
      .sort((a, b) => b.score - a.score);

    const matched = scored.filter((item) => item.score > 0).map((item) => item.col);
    return (matched.length > 0 ? matched : collections).slice(0, 2);
  }, [collections, relatedProducts, story.featuredStoreId, featuredStore]);

  const producerExpertise = useMemo(() => {
    if (!featuredStore) return [];
    if (featuredStore.expertiseAreas && featuredStore.expertiseAreas.length > 0) {
      return featuredStore.expertiseAreas;
    }
    return featuredStore.specialty
      .split(/,| ve /i)
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 5);
  }, [featuredStore]);

  const similarStories = useMemo(() => {
    const picked: EditorialStory[] = [];
    const seen = new Set<string>([story.slug]);

    for (const slug of story.relatedStorySlugs) {
      const match = allStories.find((s) => s.slug === slug);
      if (match && !seen.has(match.slug)) {
        picked.push(match);
        seen.add(match.slug);
      }
    }

    if (picked.length < 4) {
      for (const candidate of allStories) {
        if (!seen.has(candidate.slug)) {
          picked.push(candidate);
          seen.add(candidate.slug);
          if (picked.length === 4) break;
        }
      }
    }

    return picked.slice(0, 4);
  }, [story.slug, story.relatedStorySlugs, allStories]);

  const currentIdx = allStories.findIndex((s) => s.slug === story.slug);
  const prevStory =
    currentIdx > 0 ? allStories[currentIdx - 1] : allStories[allStories.length - 1];
  const nextStory =
    currentIdx >= 0 && currentIdx < allStories.length - 1
      ? allStories[currentIdx + 1]
      : allStories[0];

  const isFollowingStore = featuredStore
    ? followedStoreIds.includes(featuredStore.id)
    : false;
  const isStorySaved = savedStorySlugs.includes(story.slug);

  // Controlled editorial opening archetype shared across ARASTA's magazine system
  const openingArchetype: OpeningArchetype = useMemo(() => {
    const idx = Math.max(0, currentIdx);
    const archetypes: OpeningArchetype[] = [
      'split-feature',
      'asymmetric-folio',
      'panoramic-spread',
    ];
    return archetypes[idx % archetypes.length];
  }, [currentIdx]);

  // Distinct narrative body rhythm so stories avoid repeating one mechanical template
  const narrativeRhythm: NarrativeRhythm = useMemo(() => {
    const idx = Math.max(0, currentIdx);
    const rhythms: NarrativeRhythm[] = [
      'editorial-spread',
      'centered-feature',
      'asymmetric-journal',
    ];
    return rhythms[idx % rhythms.length];
  }, [currentIdx]);

  useEffect(() => {
    setCopied(false);
    setClosingShared(false);
    setAddedProductId(null);
    setLightboxIndex(null);
  }, [story.slug]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        FAVORITE_STORIES_STORAGE_KEY,
        JSON.stringify(savedStorySlugs)
      );
    } catch {
      // ignore storage quota restrictions
    }
  }, [savedStorySlugs]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % story.workshopGallery.length
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + story.workshopGallery.length) % story.workshopGallery.length
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxIndex, story.workshopGallery.length]);

  const currentUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/hikayeler/${story.slug}`
      : `/hikayeler/${story.slug}`;

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(currentUrl);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  const toggleSaveStory = () => {
    setSavedStorySlugs((prev) =>
      prev.includes(story.slug)
        ? prev.filter((slug) => slug !== story.slug)
        : [story.slug, ...prev]
    );
  };

  const handleAddCuratedProduct = (product: Product) => {
    onAddToCart(product);
    setAddedProductId(product.id);
    window.setTimeout(() => {
      setAddedProductId((current) => (current === product.id ? null : current));
    }, 1800);
  };

  const handleShareStory = async () => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: story.title,
          text: story.spot,
          url: currentUrl,
        });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(currentUrl);
      }
    } catch {
      // Fallback to link copied notice
    }
    setClosingShared(true);
    window.setTimeout(() => setClosingShared(false), 2400);
  };

  const handleScrollToSimilarStories = () => {
    const target = document.getElementById('benzer-hikayeler');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `${story.title} — ARASTA El Emeği & Göz Nuru ${currentUrl}`
  )}`;

  const xShareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    `${story.title} — ARASTA`
  )}&url=${encodeURIComponent(currentUrl)}`;

  const renderBylineAndActions = () => (
    <div className="mt-6 pb-[5px] border-b border-[var(--theme-border)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-y-2.5 gap-x-4">
      {/* Left Info Cluster: 1. Editor · 2. Thin Divider · 3. Guest Producer */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 min-w-0">
        {/* 1. Editör avatarı, adı ve görevi */}
        <div className="flex items-center gap-2 min-w-0">
          {featuredStore && (
            <MediaFrame
              src={featuredStore.profileImage}
              alt={featuredStore.artisanName}
              className="w-8 h-8 rounded-[8px] border border-[var(--theme-border)] shrink-0"
            />
          )}
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-[var(--theme-text)] leading-tight truncate">
              {story.author}
            </p>
            <p className="text-[11px] text-[var(--theme-text-muted)] leading-tight mt-0.5 truncate">
              {story.authorRole}
            </p>
          </div>
        </div>

        {/* 2. İnce dikey ayraç & 3. Konuk üretici etiketi ve mağaza bağlantısı */}
        {featuredStore && (
          <>
            <span
              aria-hidden="true"
              className="w-px h-7 bg-[var(--theme-border)] opacity-75 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-[10.5px] font-medium text-[var(--theme-text-muted)] leading-tight">
                Konuk Üretici
              </p>
              <button
                type="button"
                onClick={() => onOpenStore(featuredStore.id)}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--theme-accent)] hover:text-[var(--theme-text)] hover:underline underline-offset-4 leading-tight mt-0.5 transition-colors rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
              >
                <span className="truncate">{featuredStore.storeName}</span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          </>
        )}
      </div>

      {/* Right Action Cluster: 4. Kaydet · 5. Takip Et · 6. Bağlantı · 7. WhatsApp & X */}
      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
        {/* 4. Hikâyeyi Kaydet */}
        <button
          type="button"
          onClick={toggleSaveStory}
          aria-pressed={isStorySaved}
          className={`inline-flex items-center gap-1.5 px-2.5 h-8 rounded-[8px] border text-[11.5px] font-semibold leading-none transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] ${
            isStorySaved
              ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)] hover:bg-[var(--theme-primary-hover)]'
              : 'bg-[var(--theme-surface)] border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-accent)] hover:bg-[var(--theme-surface-muted)]'
          }`}
        >
          <Bookmark
            className="w-3.5 h-3.5 shrink-0"
            fill={isStorySaved ? 'currentColor' : 'none'}
          />
          <span>{isStorySaved ? 'Hikâye Kaydedildi' : 'Hikâyeyi Kaydet'}</span>
        </button>

        {/* 5. Atölyeyi Takip Et */}
        {featuredStore && (
          <button
            type="button"
            onClick={() => onToggleFollowStore(featuredStore.id)}
            aria-pressed={isFollowingStore}
            className={`inline-flex items-center gap-1.5 px-2.5 h-8 rounded-[8px] border text-[11.5px] font-semibold leading-none transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] ${
              isFollowingStore
                ? 'bg-[var(--theme-accent-soft)] border-[var(--theme-accent)] text-[var(--theme-text)]'
                : 'bg-[var(--theme-surface)] border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-accent)] hover:bg-[var(--theme-surface-muted)]'
            }`}
          >
            <Heart
              className="w-3.5 h-3.5 shrink-0 text-[var(--theme-accent)]"
              fill={isFollowingStore ? 'currentColor' : 'none'}
            />
            <span>{isFollowingStore ? 'Atölye Takipte' : 'Atölyeyi Takip Et'}</span>
          </button>
        )}

        {/* 6. Bağlantı */}
        <button
          type="button"
          onClick={handleCopyLink}
          className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[11.5px] font-semibold leading-none text-[var(--theme-text)] hover:border-[var(--theme-accent)] hover:bg-[var(--theme-surface-muted)] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 shrink-0 text-[var(--theme-success)]" />
              <span>Kopyalandı</span>
            </>
          ) : (
            <>
              <Link2 className="w-3.5 h-3.5 shrink-0 text-[var(--theme-text-muted)]" />
              <span>Bağlantı</span>
            </>
          )}
        </button>

        {/* 7. WhatsApp ve X paylaşım butonları */}
        <a
          href={whatsappShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="WhatsApp ile paylaş"
          className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[11.5px] font-semibold leading-none text-[var(--theme-text)] hover:border-[var(--theme-accent)] hover:bg-[var(--theme-surface-muted)] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
        >
          <Share2 className="w-3.5 h-3.5 shrink-0 text-[var(--theme-accent)]" />
          <span>WhatsApp</span>
        </a>

        <a
          href={xShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="X platformunda paylaş"
          className="inline-flex items-center justify-center px-2.5 h-8 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[11.5px] font-semibold leading-none text-[var(--theme-text)] hover:border-[var(--theme-accent)] hover:bg-[var(--theme-surface-muted)] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
        >
          X
        </a>
      </div>
    </div>
  );

  const renderMetadataLine = () => (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-[var(--theme-accent)]">
      <button
        type="button"
        onClick={() => onOpenStoriesHub(story.category)}
        className="hover:underline underline-offset-4 text-left"
      >
        {story.category}
      </button>
      <span aria-hidden="true" className="text-[var(--theme-text-muted)]">
        ·
      </span>
      <span className="text-[var(--theme-text-muted)] font-medium">{story.date}</span>
      <span aria-hidden="true" className="text-[var(--theme-text-muted)]">
        ·
      </span>
      <span className="inline-flex items-center gap-1 text-[var(--theme-text-muted)] font-medium tabular-nums">
        <Clock className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
        <span>{story.readTime}</span>
      </span>
      <span aria-hidden="true" className="text-[var(--theme-text-muted)]">
        ·
      </span>
      <span className="inline-flex items-center gap-1 text-[var(--theme-text-muted)] font-medium">
        <MapPin className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
        <span>{story.location}</span>
      </span>
    </div>
  );

  const leadProduct = relatedProducts[0];
  const secondaryOpeningPhoto = story.workshopGallery[0];

  return (
    <div className="bg-[var(--theme-background)] min-h-screen">
      {/* Top Magazine Breadcrumb & Issue Ribbon */}
      <div className="border-b border-[var(--theme-border)] bg-[var(--theme-surface)]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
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
              className="hover:text-[var(--theme-text)] transition-colors"
            >
              Ana Sayfa
            </a>
            <span aria-hidden="true">/</span>
            <a
              href="/hikayeler"
              onClick={(e) => {
                e.preventDefault();
                onOpenStoriesHub();
              }}
              className="hover:text-[var(--theme-text)] transition-colors"
            >
              ARASTA Dergi
            </a>
            <span aria-hidden="true">/</span>
            <button
              type="button"
              onClick={() => onOpenStoriesHub(story.category)}
              className="text-[var(--theme-accent)] font-semibold hover:underline underline-offset-4"
            >
              {story.category}
            </button>
          </nav>

          <div className="flex items-center gap-4">
            <span className="hidden sm:inline text-[11px] font-semibold tracking-[0.12em] text-[var(--theme-text-muted)]">
              EL EMEĞİ &amp; GÖZ NURU
            </span>
            <a
              href="/hikayeler"
              onClick={(e) => {
                e.preventDefault();
                onOpenStoriesHub();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] transition-colors min-h-[36px] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Tüm Hikâyelere Dön</span>
            </a>
          </div>
        </div>
      </div>

      <article>
        {/* ============================================================ */}
        {/* 1. MAGAZINE OPENING SPREAD (1280px Editorial Architecture)   */}
        {/* ============================================================ */}
        {openingArchetype === 'split-feature' && (
          <header className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-7 sm:pt-10 lg:pt-12 pb-0">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-stretch">
              <div className="lg:col-span-5 flex flex-col justify-center order-2 lg:order-1">
                {renderMetadataLine()}
                <h1 className="text-3xl sm:text-4xl xl:text-[44px] font-bold text-[var(--theme-text)] leading-[1.12] tracking-[-0.02em] mt-4">
                  {story.title}
                </h1>
                <p className="text-base sm:text-lg text-[var(--theme-text-muted)] leading-[1.65] mt-5">
                  {story.spot}
                </p>
              </div>

              <figure className="lg:col-span-7 flex flex-col order-1 lg:order-2">
                <div className="flex-1 overflow-hidden rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                  <MediaFrame
                    src={story.image}
                    alt={story.title}
                    className="w-full aspect-[4/3] lg:aspect-auto lg:h-full lg:min-h-[460px]"
                    imgClassName="w-full h-full object-cover"
                  />
                </div>
                <figcaption className="mt-2.5 text-xs sm:text-sm text-[var(--theme-text-muted)] flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                  <span>{story.coverCaption}</span>
                  <span className="text-[11px] font-semibold text-[var(--theme-accent)] shrink-0">
                    {story.location}
                  </span>
                </figcaption>
              </figure>
            </div>

            {renderBylineAndActions()}
          </header>
        )}

        {openingArchetype === 'asymmetric-folio' && (
          <header className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-7 sm:pt-10 lg:pt-12 pb-0">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end pb-7 border-b border-[var(--theme-border)]">
              <div className="lg:col-span-8">
                {renderMetadataLine()}
                <h1 className="text-3xl sm:text-4xl lg:text-[48px] font-bold text-[var(--theme-text)] leading-[1.1] tracking-[-0.02em] mt-3.5">
                  {story.title}
                </h1>
              </div>
              <div className="lg:col-span-4">
                <p className="text-sm sm:text-base text-[var(--theme-text-muted)] leading-[1.65]">
                  {story.spot}
                </p>
              </div>
            </div>

            <div className="mt-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <figure className="lg:col-span-8 flex flex-col">
                <div className="flex-1 overflow-hidden rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                  <MediaFrame
                    src={story.image}
                    alt={story.title}
                    className="w-full aspect-[4/3] sm:aspect-[16/10] lg:h-full lg:min-h-[470px]"
                    imgClassName="w-full h-full object-cover"
                  />
                </div>
                <figcaption className="mt-2.5 text-xs sm:text-sm text-[var(--theme-text-muted)]">
                  {story.coverCaption}
                </figcaption>
              </figure>

              {secondaryOpeningPhoto && (
                <figure className="hidden lg:flex lg:col-span-4 flex-col">
                  <div className="flex-1 overflow-hidden rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                    <MediaFrame
                      src={secondaryOpeningPhoto.src}
                      alt={secondaryOpeningPhoto.caption}
                      className="w-full h-full min-h-[340px]"
                      imgClassName="w-full h-full object-cover"
                    />
                  </div>
                  <figcaption className="mt-2.5 text-xs text-[var(--theme-text-muted)] leading-relaxed">
                    {secondaryOpeningPhoto.caption}
                  </figcaption>
                </figure>
              )}
            </div>

            {renderBylineAndActions()}
          </header>
        )}

        {openingArchetype === 'panoramic-spread' && (
          <header className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-7 sm:pt-10 lg:pt-12 pb-0">
            <div className="max-w-[960px]">
              {renderMetadataLine()}
              <h1 className="text-3xl sm:text-4xl lg:text-[50px] font-bold text-[var(--theme-text)] leading-[1.1] tracking-[-0.02em] mt-4">
                {story.title}
              </h1>
              <p className="text-base sm:text-xl text-[var(--theme-text-muted)] leading-[1.62] mt-4 max-w-[780px]">
                {story.spot}
              </p>
            </div>

            <figure className="mt-7 sm:mt-9">
              <div className="overflow-hidden rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                <MediaFrame
                  src={story.image}
                  alt={story.title}
                  className="w-full aspect-[4/3] sm:aspect-[16/9] lg:aspect-[21/10]"
                  imgClassName="w-full h-full object-cover"
                />
              </div>
              <figcaption className="mt-3 text-xs sm:text-sm text-[var(--theme-text-muted)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>{story.coverCaption}</span>
                <span className="text-[11px] font-semibold text-[var(--theme-accent)] shrink-0">
                  ARASTA Atölye Dosyası · {story.location}
                </span>
              </figcaption>
            </figure>

            {renderBylineAndActions()}
          </header>
        )}

        {/* ============================================================ */}
        {/* 2. OPENING NARRATIVE & ATELIER LEDGER (Varied by Story)      */}
        {/* ============================================================ */}
        {(() => {
          const leadCollection = relatedCollections[0];
          const pullQuoteAfterIntro = narrativeRhythm === 'centered-feature';

          const renderPullQuoteBand = () => (
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 my-12 sm:my-16">
              <blockquote className="py-9 sm:py-12 px-5 sm:px-12 border-y border-[var(--theme-border)] bg-[var(--theme-surface)] rounded-[8px]">
                <div className="max-w-[860px] mx-auto text-center">
                  <p className="font-editorial-italic text-2xl sm:text-3xl lg:text-[34px] text-[var(--theme-text)] leading-[1.36]">
                    “{story.pullQuote}”
                  </p>
                  <footer className="mt-4 text-xs sm:text-sm font-semibold text-[var(--theme-accent)]">
                    — {story.pullQuoteAuthor}
                  </footer>
                </div>
              </blockquote>
            </div>
          );

          const renderAtelierLedgerCard = () => (
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 sm:p-6 space-y-4">
              <p className="text-xs font-semibold tracking-[0.12em] text-[var(--theme-accent)]">
                Atölye Künyesi
              </p>

              <dl className="space-y-3 text-sm border-t border-[var(--theme-border)] pt-4">
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-xs text-[var(--theme-text-muted)]">Usta &amp; Atölye</dt>
                  <dd className="text-right font-semibold text-[var(--theme-text)]">
                    {story.featuredArtisanName}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="text-xs text-[var(--theme-text-muted)]">Üretim Yeri</dt>
                  <dd className="text-right font-medium text-[var(--theme-text)]">
                    {story.location}
                  </dd>
                </div>
                {featuredStore && (
                  <>
                    <div className="flex items-start justify-between gap-4">
                      <dt className="text-xs text-[var(--theme-text-muted)]">Zanaat Tecrübesi</dt>
                      <dd className="text-right font-medium text-[var(--theme-text)] tabular-nums">
                        {featuredStore.yearsOfCraft} yıl
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-4">
                      <dt className="text-xs text-[var(--theme-text-muted)]">Uzmanlık</dt>
                      <dd className="text-right text-xs text-[var(--theme-text)] max-w-[200px]">
                        {featuredStore.title}
                      </dd>
                    </div>
                  </>
                )}
              </dl>

              {featuredStore && (
                <div className="pt-3 border-t border-[var(--theme-border)] flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenStore(featuredStore.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors whitespace-nowrap"
                  >
                    <Store className="w-3.5 h-3.5" />
                    <span>Mağazayı Gör</span>
                  </button>
                  {leadProduct && (
                    <button
                      type="button"
                      onClick={() => onSelectProduct(leadProduct)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)] transition-colors whitespace-nowrap"
                    >
                      <span>Öne Çıkan Parça</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );

          const renderOpeningProse = (centered = false) => (
            <div
              className={`${
                centered ? 'max-w-[700px] mx-auto' : 'max-w-[700px]'
              } space-y-5 text-base sm:text-[17.5px] leading-[1.84] text-[var(--theme-text)]`}
            >
              {story.bodyParagraphs.map((para, idx) => (
                <p
                  key={idx}
                  className={
                    idx === 0
                      ? 'flow-root text-[17px] sm:text-[19px] leading-[1.82] font-medium text-[var(--theme-text)] first-letter:font-bold first-letter:text-[2.6rem] first-letter:leading-[0.9] first-letter:float-left first-letter:mr-2.5 first-letter:mt-1 first-letter:text-[var(--theme-accent)]'
                      : 'text-[var(--theme-text)]/90'
                  }
                >
                  {para}
                </p>
              ))}
            </div>
          );

          let figureCounter = 0;

          return (
            <>
              {/* Opening Prose Composition — varies across narrativeRhythm */}
              <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-9 sm:pt-12 pb-6">
                {narrativeRhythm === 'centered-feature' ? (
                  <div className="space-y-8">
                    {renderOpeningProse(true)}

                    {/* Quiet horizontal atelier ledger directly below centered prose */}
                    <div className="max-w-[920px] mx-auto pt-5 border-t border-[var(--theme-border)] grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 text-xs">
                      <div>
                        <span className="block text-[var(--theme-text-muted)]">Usta &amp; Atölye</span>
                        <span className="block mt-1 font-semibold text-[var(--theme-text)]">
                          {story.featuredArtisanName}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[var(--theme-text-muted)]">Üretim Yeri</span>
                        <span className="block mt-1 font-semibold text-[var(--theme-text)]">
                          {story.location}
                        </span>
                      </div>
                      {featuredStore && (
                        <>
                          <div>
                            <span className="block text-[var(--theme-text-muted)]">Zanaat Tecrübesi</span>
                            <span className="block mt-1 font-semibold text-[var(--theme-text)] tabular-nums">
                              {featuredStore.yearsOfCraft} yıllık emek
                            </span>
                          </div>
                          <div>
                            <span className="block text-[var(--theme-text-muted)]">Atölye Mağazası</span>
                            <button
                              type="button"
                              onClick={() => onOpenStore(featuredStore.id)}
                              className="mt-1 inline-flex items-center gap-1 font-semibold text-[var(--theme-accent)] hover:text-[var(--theme-text)] hover:underline underline-offset-4 text-left"
                            >
                              <span className="truncate">{featuredStore.storeName}</span>
                              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ) : narrativeRhythm === 'asymmetric-journal' ? (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
                    <aside className="lg:col-span-4 order-2 lg:order-1 lg:pt-1">
                      {renderAtelierLedgerCard()}
                    </aside>
                    <div className="lg:col-span-8 order-1 lg:order-2">
                      {renderOpeningProse(false)}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
                    <div className="lg:col-span-8">{renderOpeningProse(false)}</div>
                    <aside className="lg:col-span-4 lg:pt-1">{renderAtelierLedgerCard()}</aside>
                  </div>
                )}
              </section>

              {pullQuoteAfterIntro && renderPullQuoteBand()}

              {/* ============================================================ */}
              {/* 3. VARIED EDITORIAL STORYTELLING SECTIONS                    */}
              {/* ============================================================ */}
              <div className="space-y-12 sm:space-y-16 mt-6 sm:mt-8">
                {story.sections.map((section, idx) => {
                  const photos = section.photos ?? [];
                  const hasPhotos = photos.length > 0;
                  const isDiptych = section.photoLayout === 'diptych' && photos.length >= 2;
                  const chapterNum = `0${idx + 1}`;
                  const patternSelector = (Math.max(0, currentIdx) + idx) % 3;

                  // Single-photo modes: text-left/image-right, image-left/text-right, or full-1280px breakout
                  const singlePhotoMode: 'text-left' | 'image-left' | 'breakout' =
                    patternSelector === 0
                      ? 'text-left'
                      : patternSelector === 2
                        ? 'image-left'
                        : 'breakout';

                  // Diptych modes: side-by-side staggered OR wide 7+5 / 5+7 breakout
                  const diptychSideBySide =
                    isDiptych && narrativeRhythm === 'asymmetric-journal' && idx === 0;
                  const flipDiptych = (Math.max(0, currentIdx) + idx) % 2 === 1;

                  // Text-only quote spread flip
                  const flipQuoteSpread =
                    !hasPhotos && Math.max(0, currentIdx) % 2 === 0 && idx % 2 === 1;

                  const firstFigNum = hasPhotos ? ++figureCounter : 0;
                  const secondFigNum = isDiptych ? ++figureCounter : 0;

                  const shouldInsertPullQuoteAfter =
                    !pullQuoteAfterIntro && idx === 0;

                  return (
                    <React.Fragment key={idx}>
                      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12 border-t border-[var(--theme-border)]">
                        {/* CASE 1: Single Photo — Side-by-Side Split (Text Left OR Image Left) */}
                        {hasPhotos && !isDiptych && singlePhotoMode !== 'breakout' ? (
                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                            <div
                              className={`lg:col-span-5 ${
                                singlePhotoMode === 'image-left' ? 'lg:order-2' : 'lg:order-1'
                              }`}
                            >
                              <div className="max-w-[680px]">
                                <p className="text-xs font-semibold text-[var(--theme-accent)] tracking-[0.08em] tabular-nums">
                                  {chapterNum}. Bölüm
                                </p>
                                <h2 className="text-2xl sm:text-[30px] font-bold text-[var(--theme-text)] leading-[1.2] tracking-[-0.015em] mt-2 mb-5">
                                  {section.heading}
                                </h2>
                                <div className="space-y-4 text-base sm:text-[17px] leading-[1.82] text-[var(--theme-text)]/90">
                                  {section.paragraphs.map((p, pIdx) => (
                                    <p key={pIdx}>{p}</p>
                                  ))}
                                </div>

                                {section.quote && (
                                  <blockquote className="mt-7 pt-5 border-t border-[var(--theme-border)]">
                                    <p className="font-editorial-italic text-xl sm:text-2xl text-[var(--theme-text)] leading-[1.38]">
                                      “{section.quote.text}”
                                    </p>
                                    {section.quote.attribution && (
                                      <footer className="mt-2.5 text-xs font-semibold text-[var(--theme-accent)]">
                                        — {section.quote.attribution}
                                      </footer>
                                    )}
                                  </blockquote>
                                )}
                              </div>
                            </div>

                            <figure
                              className={`lg:col-span-7 ${
                                singlePhotoMode === 'image-left' ? 'lg:order-1' : 'lg:order-2'
                              }`}
                            >
                              <div className="overflow-hidden rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                                <MediaFrame
                                  src={photos[0].src}
                                  alt={photos[0].caption}
                                  className="aspect-[4/3] sm:aspect-[16/11]"
                                  imgClassName="w-full h-full object-cover"
                                />
                              </div>
                              <figcaption className="mt-2.5 text-xs sm:text-[13px] text-[var(--theme-text-muted)] leading-relaxed flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
                                <span>{photos[0].caption}</span>
                                <span className="text-[11px] font-semibold text-[var(--theme-accent)] tabular-nums shrink-0">
                                  Kare 0{firstFigNum}
                                </span>
                              </figcaption>
                            </figure>
                          </div>
                        ) : diptychSideBySide ? (
                          /* CASE 2: Diptych Side-by-Side (Prose Left 5 cols + Asymmetric Paired Plates Right 7 cols) */
                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
                            <div className="lg:col-span-5 lg:pt-2">
                              <div className="max-w-[680px]">
                                <p className="text-xs font-semibold text-[var(--theme-accent)] tracking-[0.08em] tabular-nums">
                                  {chapterNum}. Bölüm
                                </p>
                                <h2 className="text-2xl sm:text-[30px] font-bold text-[var(--theme-text)] leading-[1.2] tracking-[-0.015em] mt-2 mb-5">
                                  {section.heading}
                                </h2>
                                <div className="space-y-4 text-base sm:text-[17px] leading-[1.82] text-[var(--theme-text)]/90">
                                  {section.paragraphs.map((p, pIdx) => (
                                    <p key={pIdx}>{p}</p>
                                  ))}
                                </div>
                                {section.quote && (
                                  <blockquote className="mt-7 pt-5 border-t border-[var(--theme-border)]">
                                    <p className="font-editorial-italic text-xl sm:text-2xl text-[var(--theme-text)] leading-[1.38]">
                                      “{section.quote.text}”
                                    </p>
                                    {section.quote.attribution && (
                                      <footer className="mt-2.5 text-xs font-semibold text-[var(--theme-accent)]">
                                        — {section.quote.attribution}
                                      </footer>
                                    )}
                                  </blockquote>
                                )}
                              </div>
                            </div>

                            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
                              <figure className="sm:col-span-7">
                                <div className="overflow-hidden rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                                  <MediaFrame
                                    src={photos[0].src}
                                    alt={photos[0].caption}
                                    className="aspect-[4/3]"
                                    imgClassName="w-full h-full object-cover"
                                  />
                                </div>
                                <figcaption className="mt-2.5 text-xs text-[var(--theme-text-muted)] leading-relaxed">
                                  <span className="font-semibold text-[var(--theme-accent)] tabular-nums mr-1.5">
                                    Kare 0{firstFigNum} ·
                                  </span>
                                  {photos[0].caption}
                                </figcaption>
                              </figure>

                              <figure className="sm:col-span-5 sm:mt-8">
                                <div className="overflow-hidden rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                                  <MediaFrame
                                    src={photos[1].src}
                                    alt={photos[1].caption}
                                    className="aspect-[4/5] sm:aspect-[3/4]"
                                    imgClassName="w-full h-full object-cover"
                                  />
                                </div>
                                <figcaption className="mt-2.5 text-xs text-[var(--theme-text-muted)] leading-relaxed">
                                  <span className="font-semibold text-[var(--theme-accent)] tabular-nums mr-1.5">
                                    Kare 0{secondFigNum} ·
                                  </span>
                                  {photos[1].caption}
                                </figcaption>
                              </figure>
                            </div>
                          </div>
                        ) : !hasPhotos ? (
                          /* CASE 3: Editorial Text + Spacious Quote Spread (Alternating Left/Right) */
                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
                            <div
                              className={`lg:col-span-7 ${
                                flipQuoteSpread ? 'lg:order-2' : 'lg:order-1'
                              }`}
                            >
                              <div className="max-w-[700px]">
                                <p className="text-xs font-semibold text-[var(--theme-accent)] tracking-[0.08em] tabular-nums">
                                  {chapterNum}. Bölüm
                                </p>
                                <h2 className="text-2xl sm:text-[30px] font-bold text-[var(--theme-text)] leading-[1.2] tracking-[-0.015em] mt-2 mb-5">
                                  {section.heading}
                                </h2>
                                <div className="space-y-4 text-base sm:text-[17px] leading-[1.82] text-[var(--theme-text)]/90">
                                  {section.paragraphs.map((p, pIdx) => (
                                    <p key={pIdx}>{p}</p>
                                  ))}
                                </div>
                              </div>
                            </div>

                            {section.quote && (
                              <div
                                className={`lg:col-span-5 lg:pt-6 ${
                                  flipQuoteSpread ? 'lg:order-1' : 'lg:order-2'
                                }`}
                              >
                                <blockquote className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-7">
                                  <p className="text-xs font-semibold text-[var(--theme-accent)] mb-3">
                                    Üreticiden Not
                                  </p>
                                  <p className="font-editorial-italic text-2xl sm:text-[26px] text-[var(--theme-text)] leading-[1.35]">
                                    “{section.quote.text}”
                                  </p>
                                  <footer className="mt-4 pt-3 border-t border-[var(--theme-border)] text-xs font-semibold text-[var(--theme-text-muted)]">
                                    — {section.quote.attribution || story.featuredArtisanName}
                                  </footer>
                                </blockquote>
                              </div>
                            )}
                          </div>
                        ) : (
                          /* CASE 4: Focused Reading Prose + Full-Width Breakout Photography (1280px) */
                          <div className="space-y-9 sm:space-y-11">
                            {section.quote ? (
                              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
                                <div className="lg:col-span-7">
                                  <div className="max-w-[700px]">
                                    <p className="text-xs font-semibold text-[var(--theme-accent)] tracking-[0.08em] tabular-nums">
                                      {chapterNum}. Bölüm
                                    </p>
                                    <h2 className="text-2xl sm:text-[30px] font-bold text-[var(--theme-text)] leading-[1.2] tracking-[-0.015em] mt-2 mb-5">
                                      {section.heading}
                                    </h2>
                                    <div className="space-y-4 text-base sm:text-[17px] leading-[1.82] text-[var(--theme-text)]/90">
                                      {section.paragraphs.map((p, pIdx) => (
                                        <p key={pIdx}>{p}</p>
                                      ))}
                                    </div>
                                  </div>
                                </div>

                                <div className="lg:col-span-5 lg:pt-7">
                                  <blockquote className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6">
                                    <p className="text-xs font-semibold text-[var(--theme-accent)] mb-2.5">
                                      Üreticiden Not
                                    </p>
                                    <p className="font-editorial-italic text-xl sm:text-2xl text-[var(--theme-text)] leading-[1.36]">
                                      “{section.quote.text}”
                                    </p>
                                    <footer className="mt-3.5 text-xs font-semibold text-[var(--theme-text-muted)]">
                                      — {section.quote.attribution || story.featuredArtisanName}
                                    </footer>
                                  </blockquote>
                                </div>
                              </div>
                            ) : (
                              <div className="max-w-[700px] mx-auto">
                                <p className="text-xs font-semibold text-[var(--theme-accent)] tracking-[0.08em] tabular-nums">
                                  {chapterNum}. Bölüm
                                </p>
                                <h2 className="text-2xl sm:text-[30px] font-bold text-[var(--theme-text)] leading-[1.2] tracking-[-0.015em] mt-2 mb-5">
                                  {section.heading}
                                </h2>
                                <div className="space-y-4 text-base sm:text-[17px] leading-[1.82] text-[var(--theme-text)]/90">
                                  {section.paragraphs.map((p, pIdx) => (
                                    <p key={pIdx}>{p}</p>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Wide Breakout Media Outside the 700px Reading Column */}
                            {isDiptych ? (
                              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                                <figure
                                  className={
                                    flipDiptych ? 'md:col-span-5 md:mt-6' : 'md:col-span-7'
                                  }
                                >
                                  <div className="overflow-hidden rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                                    <MediaFrame
                                      src={photos[0].src}
                                      alt={photos[0].caption}
                                      className={flipDiptych ? 'aspect-[4/3]' : 'aspect-[16/10]'}
                                      imgClassName="w-full h-full object-cover"
                                    />
                                  </div>
                                  <figcaption className="mt-2.5 text-xs sm:text-[13px] text-[var(--theme-text-muted)] leading-relaxed">
                                    <span className="font-semibold text-[var(--theme-accent)] tabular-nums mr-1.5">
                                      Kare 0{firstFigNum} ·
                                    </span>
                                    {photos[0].caption}
                                  </figcaption>
                                </figure>

                                <figure
                                  className={
                                    flipDiptych ? 'md:col-span-7' : 'md:col-span-5 md:mt-6'
                                  }
                                >
                                  <div className="overflow-hidden rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                                    <MediaFrame
                                      src={photos[1].src}
                                      alt={photos[1].caption}
                                      className={flipDiptych ? 'aspect-[16/10]' : 'aspect-[4/3]'}
                                      imgClassName="w-full h-full object-cover"
                                    />
                                  </div>
                                  <figcaption className="mt-2.5 text-xs sm:text-[13px] text-[var(--theme-text-muted)] leading-relaxed">
                                    <span className="font-semibold text-[var(--theme-accent)] tabular-nums mr-1.5">
                                      Kare 0{secondFigNum} ·
                                    </span>
                                    {photos[1].caption}
                                  </figcaption>
                                </figure>
                              </div>
                            ) : (
                              <figure>
                                <div className="overflow-hidden rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                                  <MediaFrame
                                    src={photos[0].src}
                                    alt={photos[0].caption}
                                    className="aspect-[4/3] sm:aspect-[16/9]"
                                    imgClassName="w-full h-full object-cover"
                                  />
                                </div>
                                <figcaption className="mt-3 text-xs sm:text-[13px] text-[var(--theme-text-muted)] leading-relaxed flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
                                  <span>{photos[0].caption}</span>
                                  <span className="text-[11px] font-semibold text-[var(--theme-accent)] tabular-nums shrink-0">
                                    Kare 0{firstFigNum} · {story.location}
                                  </span>
                                </figcaption>
                              </figure>
                            )}
                          </div>
                        )}
                      </section>

                      {shouldInsertPullQuoteAfter && renderPullQuoteBand()}
                    </React.Fragment>
                  );
                })}
              </div>

              {/* ============================================================ */}
              {/* 4. WORKSHOP PHOTO GALLERY (Lightbox Preserved)               */}
              {/* ============================================================ */}
              {story.workshopGallery.length > 0 && (
                <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 mt-14 sm:mt-18 pt-10 border-t border-[var(--theme-border)]">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
                    <div>
                      <p className="text-xs font-semibold text-[var(--theme-accent)] inline-flex items-center gap-1.5">
                        <Camera className="w-3.5 h-3.5" />
                        <span>Atölye Fotoğraf Galerisi</span>
                      </p>
                      <h2 className="text-2xl sm:text-[28px] font-bold text-[var(--theme-text)] mt-1">
                        Üretim Anından Kareler
                      </h2>
                    </div>
                    <p className="text-xs text-[var(--theme-text-muted)] tabular-nums">
                      Büyütmek için fotoğrafa dokunun ({story.workshopGallery.length} kare)
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-5 items-stretch">
                    {story.workshopGallery.map((photo, idx) => {
                      const spanClass =
                        story.workshopGallery.length === 3
                          ? idx === 0
                            ? 'sm:col-span-2 lg:col-span-6'
                            : 'sm:col-span-1 lg:col-span-3'
                          : 'lg:col-span-3';
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setLightboxIndex(idx)}
                          className={`${spanClass} group text-left rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden hover:border-[var(--theme-accent)] transition-colors flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]`}
                        >
                          <div
                            className={`w-full overflow-hidden ${
                              story.workshopGallery.length === 3 && idx === 0
                                ? 'aspect-[16/10] lg:flex-1 lg:aspect-auto lg:min-h-[240px]'
                                : 'aspect-[4/3] lg:flex-1 lg:aspect-auto lg:min-h-[210px]'
                            }`}
                          >
                            <MediaFrame
                              src={photo.src}
                              alt={photo.caption}
                              className="w-full h-full"
                              imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                            />
                          </div>
                          <div className="p-3.5 border-t border-[var(--theme-border)] flex items-start justify-between gap-2">
                            <p className="text-xs text-[var(--theme-text-muted)] line-clamp-2 leading-relaxed">
                              {photo.caption}
                            </p>
                            <span className="text-[11px] font-semibold text-[var(--theme-accent)] shrink-0 tabular-nums">
                              0{idx + 1}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* ============================================================ */}
              {/* 5. ÜRETİCİYİ TANI (Introduced BEFORE Editorial Shopping)     */}
              {/* ============================================================ */}
              {featuredStore && (
                <section
                  aria-labelledby="ureticiyi-tani-heading"
                  className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 mt-14 sm:mt-18 pt-12 border-t border-[var(--theme-border)]"
                >
                  <div className="mb-6">
                    <p className="text-xs font-semibold text-[var(--theme-accent)]">
                      Üreticiyi Tanı
                    </p>
                    <h2
                      id="ureticiyi-tani-heading"
                      className="text-2xl sm:text-3xl font-bold text-[var(--theme-text)] mt-1"
                    >
                      Bu Hikâyenin Ardındaki Emeği Tanıyın
                    </h2>
                  </div>

                  <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
                    {/* Prominent Artisan Portrait */}
                    <div className="lg:col-span-4 relative bg-[var(--theme-surface-muted)]">
                      <MediaFrame
                        src={featuredStore.profileImage}
                        alt={`${featuredStore.artisanName} — ${featuredStore.storeName}`}
                        className="w-full aspect-[4/3] sm:aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[360px]"
                        imgClassName="w-full h-full object-cover object-top"
                      />
                    </div>

                    {/* Artisan Story, Craft Areas & Direct Workshop Actions */}
                    <div className="lg:col-span-8 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
                      <div className="space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                          <div>
                            <p className="text-xs font-medium text-[var(--theme-text-muted)]">
                              {featuredStore.city} ·{' '}
                              <span className="tabular-nums">
                                {featuredStore.yearsOfCraft} yıllık ustalık
                              </span>
                            </p>
                            <h3 className="text-2xl sm:text-[26px] font-bold text-[var(--theme-text)] mt-1 leading-tight">
                              {featuredStore.artisanName}
                            </h3>
                            <p className="text-sm sm:text-base font-semibold text-[var(--theme-accent)] mt-0.5">
                              {featuredStore.storeName}
                            </p>
                          </div>

                          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onToggleFollowStore(featuredStore.id)}
                              aria-pressed={isFollowingStore}
                              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-[8px] border text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] ${
                                isFollowingStore
                                  ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] text-[var(--theme-text)]'
                                  : 'border-[var(--theme-border)] bg-[var(--theme-background)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]'
                              }`}
                            >
                              <Heart
                                className="w-4 h-4 text-[var(--theme-accent)] shrink-0"
                                fill={isFollowingStore ? 'currentColor' : 'none'}
                              />
                              <span>
                                {isFollowingStore ? 'Atölye Takipte' : 'Atölyeyi Takip Et'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => onOpenStore(featuredStore.id)}
                              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
                            >
                              <Store className="w-4 h-4 shrink-0" />
                              <span>Mağazayı Ziyaret Et</span>
                            </button>
                          </div>
                        </div>

                        {/* Short Bio & Manifesto */}
                        <div className="space-y-3 max-w-[680px]">
                          <p className="text-sm sm:text-[15.5px] text-[var(--theme-text)]/90 leading-[1.75]">
                            {featuredStore.shortDescription}
                          </p>
                          <p className="font-editorial-italic text-lg sm:text-xl text-[var(--theme-text)] leading-snug">
                            “{featuredStore.manifesto}”
                          </p>
                        </div>
                      </div>

                      {/* Production Area & Craft Expertise (Unboxed Editorial Typography) */}
                      <div className="pt-5 border-t border-[var(--theme-border)] grid grid-cols-1 md:grid-cols-12 gap-5 text-sm">
                        <div className="md:col-span-5">
                          <p className="text-xs font-semibold text-[var(--theme-accent)]">
                            Üretim Alanı
                          </p>
                          <p className="text-sm text-[var(--theme-text)] font-medium mt-1 leading-relaxed">
                            {featuredStore.title}
                          </p>
                        </div>

                        <div className="md:col-span-7">
                          <p className="text-xs font-semibold text-[var(--theme-accent)]">
                            Uzmanlıklar
                          </p>
                          <p className="text-sm text-[var(--theme-text-muted)] mt-1 leading-relaxed">
                            {producerExpertise.join(' · ')}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* ============================================================ */}
              {/* 6. HİKÂYEDEN ALIŞVERİŞ — "Bu Hikâyenin İzinde"               */}
              {/* ============================================================ */}
              {relatedProducts.length > 0 && (
                <section
                  aria-labelledby="hikayeden-alisveris-heading"
                  className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 mt-14 sm:mt-18 pt-12 border-t border-[var(--theme-border)]"
                >
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                    <div className="max-w-2xl">
                      <p className="text-xs font-semibold text-[var(--theme-accent)]">
                        Hikâyeden Seçki
                      </p>
                      <h2
                        id="hikayeden-alisveris-heading"
                        className="text-2xl sm:text-3xl font-bold text-[var(--theme-text)] mt-1"
                      >
                        Bu Hikâyenin İzinde
                      </h2>
                      <p className="text-sm sm:text-[15px] text-[var(--theme-text-muted)] mt-2 leading-relaxed">
                        Anlatıda dokusunu ve yapım sürecini gördüğünüz el emeği parçaları doğrudan üreticisinden inceleyebilirsiniz.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 shrink-0">
                      {leadCollection && onSelectCategory && (
                        <button
                          type="button"
                          onClick={() => onSelectCategory(leadCollection.categorySlug)}
                          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--theme-text-muted)] hover:text-[var(--theme-accent)] underline underline-offset-4 whitespace-nowrap"
                        >
                          <span>{leadCollection.title}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {featuredStore && (
                        <button
                          type="button"
                          onClick={() => onOpenStore(featuredStore.id)}
                          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] underline underline-offset-4 whitespace-nowrap"
                        >
                          <span>{featuredStore.storeName} Tüm Ürünleri</span>
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
                    {relatedProducts.map((product) => {
                      const isFav = favoriteIds.includes(product.id);
                      const justAdded = addedProductId === product.id;

                      return (
                        <article
                          key={product.id}
                          className="group rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between transition-colors hover:border-[var(--theme-accent)]"
                        >
                          <div>
                            {/* Large High-Priority Product Photo */}
                            <div className="relative aspect-[5/4] overflow-hidden bg-[var(--theme-surface-muted)]">
                              <button
                                type="button"
                                onClick={() => onSelectProduct(product)}
                                aria-label={`${product.title} ürününü incele`}
                                className="w-full h-full block text-left"
                              >
                                <MediaFrame
                                  src={product.image}
                                  alt={product.title}
                                  className="w-full h-full"
                                  imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                />
                              </button>

                              <button
                                type="button"
                                onClick={() => onToggleFavorite(product)}
                                aria-label={isFav ? 'Favorilerden çıkar' : 'Favorilere ekle'}
                                aria-pressed={isFav}
                                className={`absolute top-3 right-3 w-10 h-10 rounded-[8px] flex items-center justify-center border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] ${
                                  isFav
                                    ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                                    : 'bg-[var(--theme-surface)]/95 border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]'
                                }`}
                              >
                                <Heart
                                  className="w-4 h-4"
                                  fill={isFav ? 'currentColor' : 'none'}
                                />
                              </button>
                            </div>

                            {/* Quiet Editorial Product Copy */}
                            <div className="p-5 sm:p-6">
                              <p className="text-xs text-[var(--theme-text-muted)]">
                                <span>{product.subCraft}</span>
                                <span aria-hidden="true" className="mx-1.5">
                                  ·
                                </span>
                                <span>{product.productionType}</span>
                              </p>

                              <button
                                type="button"
                                onClick={() => onSelectProduct(product)}
                                className="block text-left w-full mt-2"
                              >
                                <h3 className="text-lg sm:text-[19px] font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors leading-snug">
                                  {product.title}
                                </h3>
                              </button>

                              <button
                                type="button"
                                onClick={() => onOpenStore(product.storeId)}
                                className="mt-1.5 text-xs sm:text-[13px] font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:underline underline-offset-4 text-left block"
                              >
                                {product.artisanName} · {product.storeName}
                              </button>

                              <p className="text-xs text-[var(--theme-text-muted)] mt-3 pt-3 border-t border-[var(--theme-border)] truncate">
                                {product.material}
                              </p>
                            </div>
                          </div>

                          {/* Price & Curated Shopping Controls */}
                          <div className="px-5 sm:px-6 pb-5 sm:pb-6 pt-3.5 border-t border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-3">
                            <span className="tabular-nums text-xl sm:text-[22px] font-bold text-[var(--theme-text)] leading-none">
                              {product.price.toLocaleString('tr-TR')} ₺
                            </span>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => onSelectProduct(product)}
                                className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)] hover:text-[var(--theme-accent)] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
                              >
                                <span>Ürünü İncele</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleAddCuratedProduct(product)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
                              >
                                {justAdded ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Sepette</span>
                                  </>
                                ) : (
                                  <>
                                    <ShoppingBag className="w-3.5 h-3.5" />
                                    <span>Sepete Ekle</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* ============================================================ */}
              {/* 7. BENZER HİKÂYELER (Consistent 4-Story Discovery Grid)      */}
              {/* ============================================================ */}
              {similarStories.length > 0 && (
                <section
                  id="benzer-hikayeler"
                  aria-labelledby="benzer-hikayeler-heading"
                  className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 mt-14 sm:mt-18 pt-12 border-t border-[var(--theme-border)] scroll-mt-24"
                >
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                    <div>
                      <p className="text-xs font-semibold text-[var(--theme-accent)]">
                        Okumaya Devam Edin
                      </p>
                      <h2
                        id="benzer-hikayeler-heading"
                        className="text-2xl sm:text-3xl font-bold text-[var(--theme-text)] mt-1"
                      >
                        Benzer Hikâyeler
                      </h2>
                    </div>

                    <a
                      href="/hikayeler"
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenStoriesHub();
                      }}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] underline underline-offset-4 whitespace-nowrap"
                    >
                      <span>Tüm Hikâyeler ({allStories.length})</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </a>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {similarStories.map((sim) => (
                      <article
                        key={sim.id}
                        className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between group transition-colors hover:border-[var(--theme-accent)]"
                      >
                        <a
                          href={`/hikayeler/${sim.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            onOpenStory(sim.slug);
                          }}
                          className="block flex-1"
                        >
                          <div className="aspect-[4/3] overflow-hidden bg-[var(--theme-surface-muted)]">
                            <MediaFrame
                              src={sim.image}
                              alt={sim.title}
                              className="w-full h-full"
                              imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                            />
                          </div>
                          <div className="p-4 sm:p-5">
                            <p className="text-[11.5px] font-semibold text-[var(--theme-accent)] truncate">
                              {sim.category}
                            </p>
                            <h3 className="text-base font-bold text-[var(--theme-text)] mt-1.5 group-hover:text-[var(--theme-accent)] transition-colors leading-snug line-clamp-2 min-h-[2.75rem]">
                              {sim.title}
                            </h3>
                            <p className="text-xs sm:text-[13px] text-[var(--theme-text-muted)] mt-2 line-clamp-2 leading-relaxed min-h-[2.5rem]">
                              {sim.excerpt}
                            </p>
                          </div>
                        </a>

                        <div className="px-4 sm:px-5 py-3 border-t border-[var(--theme-border)] flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 text-[var(--theme-text-muted)] tabular-nums">
                            <Clock className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0" />
                            <span>{sim.readTime}</span>
                          </span>
                          <a
                            href={`/hikayeler/${sim.slug}`}
                            onClick={(e) => {
                              e.preventDefault();
                              onOpenStory(sim.slug);
                            }}
                            className="inline-flex items-center gap-1 font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] whitespace-nowrap"
                          >
                            <span>Oku</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              )}

              {/* Subtle Previous / Next Editorial Links */}
              <nav
                aria-label="Önceki ve sonraki hikâye"
                className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 mt-12 pt-8 border-t border-[var(--theme-border)]"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                  {prevStory && (
                    <a
                      href={`/hikayeler/${prevStory.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenStory(prevStory.slug);
                      }}
                      className="group p-4 sm:p-5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)] transition-colors flex flex-col justify-between"
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-accent)]">
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Önceki Hikâye</span>
                      </span>
                      <p className="text-base font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] mt-1.5 transition-colors line-clamp-1">
                        {prevStory.title}
                      </p>
                      <span className="text-xs text-[var(--theme-text-muted)] mt-1">
                        {prevStory.category} · {prevStory.readTime}
                      </span>
                    </a>
                  )}

                  {nextStory && (
                    <a
                      href={`/hikayeler/${nextStory.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenStory(nextStory.slug);
                      }}
                      className="group p-4 sm:p-5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)] transition-colors flex flex-col justify-between md:text-right"
                    >
                      <span className="inline-flex md:justify-end items-center gap-1.5 text-xs font-semibold text-[var(--theme-accent)]">
                        <span>Sonraki Hikâye</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                      <p className="text-base font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] mt-1.5 transition-colors line-clamp-1">
                        {nextStory.title}
                      </p>
                      <span className="text-xs text-[var(--theme-text-muted)] mt-1">
                        {nextStory.category} · {nextStory.readTime}
                      </span>
                    </a>
                  )}
                </div>
              </nav>

              {/* ============================================================ */}
              {/* 8. SAYFA SONU — SADE VE ZARİF KAPANIŞ ALANI                  */}
              {/* ============================================================ */}
              <footer
                aria-label="Hikâye kapanış ve devam seçenekleri"
                className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 sm:pb-16"
              >
                <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] px-6 py-8 sm:px-10 sm:py-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  <div className="max-w-xl">
                    <p className="text-xs font-semibold text-[var(--theme-accent)]">
                      ARASTA Dergi · El Emeği &amp; Göz Nuru
                    </p>
                    <p className="text-lg sm:text-xl font-bold text-[var(--theme-text)] mt-1.5 leading-snug">
                      Emeği yaşatmak, hikâyesini paylaşmakla başlar.
                    </p>
                    <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1.5">
                      {story.location} · {story.featuredArtisanName} atölye söyleşisinin sonuna geldiniz.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleShareStory}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs sm:text-sm font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
                    >
                      {closingShared ? (
                        <>
                          <Check className="w-4 h-4 text-[var(--theme-success)] shrink-0" />
                          <span>Bağlantı Kopyalandı</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
                          <span>Hikâyeyi Paylaş</span>
                        </>
                      )}
                    </button>

                    {featuredStore && (
                      <button
                        type="button"
                        onClick={() => onToggleFollowStore(featuredStore.id)}
                        aria-pressed={isFollowingStore}
                        className={`inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-[8px] border text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] ${
                          isFollowingStore
                            ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] text-[var(--theme-text)]'
                            : 'border-[var(--theme-border)] bg-[var(--theme-background)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]'
                        }`}
                      >
                        <Heart
                          className="w-4 h-4 text-[var(--theme-accent)] shrink-0"
                          fill={isFollowingStore ? 'currentColor' : 'none'}
                        />
                        <span>
                          {isFollowingStore ? 'Atölye Takipte' : 'Üreticiyi Takip Et'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleScrollToSimilarStories}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs sm:text-sm font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
                    >
                      <ArrowUp className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
                      <span>Benzer Hikâyelere Dön</span>
                    </button>

                    <a
                      href="/hikayeler"
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenStoriesHub();
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)]"
                    >
                      <BookOpen className="w-4 h-4 shrink-0" />
                      <span>Hikâyeler Sayfasına Git</span>
                    </a>
                  </div>
                </div>
              </footer>
            </>
          );
        })()}
      </article>

      {/* Lightbox for Workshop Photo Gallery */}
      {lightboxIndex !== null && story.workshopGallery[lightboxIndex] && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Atölye fotoğrafı büyük görünüm"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="max-w-4xl w-full bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-[8px] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[var(--theme-border)] flex items-center justify-between gap-4">
              <p className="text-xs font-semibold text-[var(--theme-text-muted)] tabular-nums">
                Atölye Galerisi · {lightboxIndex + 1} / {story.workshopGallery.length}
              </p>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Galeriyi kapat"
                className="w-10 h-10 rounded-[8px] flex items-center justify-center text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="relative bg-[var(--theme-background)]">
              <MediaFrame
                src={story.workshopGallery[lightboxIndex].src}
                alt={story.workshopGallery[lightboxIndex].caption}
                className="w-full max-h-[68vh] aspect-[16/10]"
                imgClassName="w-full h-full object-contain"
              />
              {story.workshopGallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex(
                        (lightboxIndex - 1 + story.workshopGallery.length) %
                          story.workshopGallery.length
                      )
                    }
                    aria-label="Önceki fotoğraf"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-[8px] bg-[var(--theme-surface)]/95 border border-[var(--theme-border)] flex items-center justify-center text-[var(--theme-text)] hover:border-[var(--theme-accent)]"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex((lightboxIndex + 1) % story.workshopGallery.length)
                    }
                    aria-label="Sonraki fotoğraf"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-[8px] bg-[var(--theme-surface)]/95 border border-[var(--theme-border)] flex items-center justify-center text-[var(--theme-text)] hover:border-[var(--theme-accent)]"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
            <div className="p-4 sm:p-5 text-sm text-[var(--theme-text)]">
              {story.workshopGallery[lightboxIndex].caption}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
