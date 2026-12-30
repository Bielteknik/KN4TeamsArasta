import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  ArrowUpRight,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  Search,
  SlidersHorizontal,
  Store,
  User,
  X,
} from 'lucide-react';
import {
  ArtisanStore,
  EditorialStory,
  Product,
  StoryCategory,
} from '../types/mall';
import { STORY_CATEGORIES } from '../data/editorialData';
import { ARTISAN_STORES, PRODUCTS } from '../data/mallData';
import { USE_BACKEND_CATALOG } from '../services/catalogApi';
import { MediaFrame } from './MediaFrame';

interface StoriesHubPageProps {
  stories: EditorialStory[];
  stores?: ArtisanStore[];
  products?: Product[];
  initialCategory?: string | null;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onOpenStory: (slug: string) => void;
  onOpenStore?: (storeId: string) => void;
  onSelectProduct?: (product: Product) => void;
  onOpenLearningHub: () => void;
  onNavigateHome: () => void;
}

type DateFilterPreset = 'all' | 'last-14' | '2026-12' | '2026-11';
type StorySortBy = 'newest' | 'most-read' | 'oldest' | 'shortest';

const TURKISH_MONTHS: Record<string, number> = {
  ocak: 0,
  şubat: 1,
  mart: 2,
  nisan: 3,
  mayıs: 4,
  haziran: 5,
  temmuz: 6,
  ağustos: 7,
  eylül: 8,
  ekim: 9,
  kasım: 10,
  aralık: 11,
};

function toIsoDateString(dateStr: string): string {
  const parts = dateStr.trim().split(/\s+/);
  const day = Number(parts[0]) || 1;
  const monthIdx = TURKISH_MONTHS[(parts[1] ?? '').toLocaleLowerCase('tr-TR')] ?? 0;
  const year = Number(parts[2]) || 2026;
  return `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseReadMinutes(readTime: string): number {
  const match = readTime.match(/\d+/);
  return match ? Number(match[0]) : 5;
}

function getPopularityRank(story: EditorialStory, fallbackIdx: number): number {
  return story.popularityRank ?? fallbackIdx + 1;
}

export const StoriesHubPage: React.FC<StoriesHubPageProps> = ({
  stories,
  stores = USE_BACKEND_CATALOG ? [] : ARTISAN_STORES,
  products = USE_BACKEND_CATALOG ? [] : PRODUCTS,
  initialCategory = null,
  isLoading = false,
  error = null,
  onRetry,
  onOpenStory,
  onOpenStore,
  onSelectProduct,
  onOpenLearningHub,
  onNavigateHome,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<StoryCategory | 'all'>(
    initialCategory && STORY_CATEGORIES.includes(initialCategory as StoryCategory)
      ? (initialCategory as StoryCategory)
      : 'all'
  );
  const [selectedProducerId, setSelectedProducerId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [datePreset, setDatePreset] = useState<DateFilterPreset>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<StorySortBy>('newest');

  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [collapsedSections, setCollapsedSections] = useState({
    category: false,
    date: true,
  });

  useEffect(() => {
    if (!mobileFilterOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileFilterOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileFilterOpen]);

  const storeById = useMemo(() => {
    const map = new Map<string, ArtisanStore>();
    for (const store of stores) {
      map.set(store.id, store);
    }
    return map;
  }, [stores]);

  const productById = useMemo(() => {
    const map = new Map<string, Product>();
    for (const product of products) {
      map.set(product.id, product);
    }
    return map;
  }, [products]);

  const producerFilterOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{
      storeId: string;
      artisanName: string;
      storeName: string;
      city: string;
      storyCount: number;
    }> = [];

    for (const story of stories) {
      if (seen.has(story.featuredStoreId)) continue;
      seen.add(story.featuredStoreId);
      const store = storeById.get(story.featuredStoreId);
      const count = stories.filter((s) => s.featuredStoreId === story.featuredStoreId).length;
      list.push({
        storeId: story.featuredStoreId,
        artisanName: store?.artisanName ?? story.featuredArtisanName,
        storeName: store?.storeName ?? story.featuredArtisanName,
        city: store?.city ?? story.location,
        storyCount: count,
      });
    }
    return list;
  }, [stories, storeById]);

  const latestIsoDate = useMemo(() => {
    if (stories.length === 0) return '2026-12-18';
    return stories
      .map((s) => toIsoDateString(s.date))
      .sort((a, b) => b.localeCompare(a))[0];
  }, [stories]);

  const fourteenDaysCutoffIso = useMemo(() => {
    const [y, m, d] = latestIsoDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) - 14));
    return dt.toISOString().slice(0, 10);
  }, [latestIsoDate]);

  const datePresetCounts = useMemo(() => {
    const isos = stories.map((s) => toIsoDateString(s.date));
    return {
      all: stories.length,
      last14: isos.filter((iso) => iso >= fourteenDaysCutoffIso).length,
      dec2026: isos.filter((iso) => iso.startsWith('2026-12')).length,
      nov2026: isos.filter((iso) => iso.startsWith('2026-11')).length,
    };
  }, [stories, fourteenDaysCutoffIso]);

  const categoryCards = useMemo(
    () =>
      STORY_CATEGORIES.map((category) => {
        const matches = stories.filter((s) => s.category === category);
        return {
          category,
          count: matches.length,
          coverImage: matches[0]?.image ?? stories[0]?.image ?? '',
        };
      }),
    [stories]
  );

  // Featured cover story for the magazine hero showcase
  const coverStory = useMemo(() => {
    return (
      stories.find((s) => s.isEditorPick && s.popularityRank === 1) ??
      stories[0] ??
      null
    );
  }, [stories]);

  const coverStoryStore = coverStory ? storeById.get(coverStory.featuredStoreId) : undefined;
  const coverStoryLeadProduct = coverStory
    ? coverStory.relatedProductIds
        .map((id) => productById.get(id))
        .find((p): p is Product => Boolean(p))
    : undefined;

  // Filtered & sorted archive list
  const filteredStories = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');

    const filtered = stories.filter((story) => {
      if (selectedCategory !== 'all' && story.category !== selectedCategory) {
        return false;
      }

      if (selectedProducerId !== 'all' && story.featuredStoreId !== selectedProducerId) {
        return false;
      }

      const iso = toIsoDateString(story.date);

      if (datePreset === 'last-14' && iso < fourteenDaysCutoffIso) {
        return false;
      }
      if (datePreset === '2026-12' && !iso.startsWith('2026-12')) {
        return false;
      }
      if (datePreset === '2026-11' && !iso.startsWith('2026-11')) {
        return false;
      }
      if (dateFrom && iso < dateFrom) {
        return false;
      }
      if (dateTo && iso > dateTo) {
        return false;
      }

      if (q) {
        const store = storeById.get(story.featuredStoreId);
        const haystack = `${story.title} ${story.spot} ${story.excerpt} ${story.author} ${story.featuredArtisanName} ${store?.storeName ?? ''} ${story.location} ${story.category}`.toLocaleLowerCase('tr-TR');
        if (!haystack.includes(q)) {
          return false;
        }
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      const idxA = stories.indexOf(a);
      const idxB = stories.indexOf(b);

      if (q) {
        const titleA = a.title.toLocaleLowerCase('tr-TR').includes(q) ? 1 : 0;
        const titleB = b.title.toLocaleLowerCase('tr-TR').includes(q) ? 1 : 0;
        if (titleA !== titleB) return titleB - titleA;
      }

      if (sortBy === 'most-read') {
        return getPopularityRank(a, idxA) - getPopularityRank(b, idxB);
      }

      const isoA = toIsoDateString(a.date);
      const isoB = toIsoDateString(b.date);

      if (sortBy === 'oldest') return isoA.localeCompare(isoB);
      if (sortBy === 'shortest') {
        return parseReadMinutes(a.readTime) - parseReadMinutes(b.readTime);
      }
      return isoB.localeCompare(isoA);
    });
  }, [
    stories,
    selectedCategory,
    selectedProducerId,
    searchQuery,
    datePreset,
    dateFrom,
    dateTo,
    sortBy,
    fourteenDaysCutoffIso,
    storeById,
  ]);

  // 5 Distinct Discovery Sections
  const editorPicks = useMemo(() => {
    const picks = stories.filter((s) => s.isEditorPick);
    return (picks.length >= 3 ? picks : stories).slice(0, 3);
  }, [stories]);

  const mostReadStories = useMemo(() => {
    return [...stories]
      .sort(
        (a, b) =>
          getPopularityRank(a, stories.indexOf(a)) -
          getPopularityRank(b, stories.indexOf(b))
      )
      .slice(0, 4);
  }, [stories]);

  const newestStories = useMemo(() => {
    return [...stories]
      .sort((a, b) => toIsoDateString(b.date).localeCompare(toIsoDateString(a.date)))
      .slice(0, 3);
  }, [stories]);

  const featuredProducers = useMemo(() => {
    const seen = new Set<string>();
    const items: Array<{ store: ArtisanStore; story: EditorialStory }> = [];
    for (const story of stories) {
      if (seen.has(story.featuredStoreId)) continue;
      const store = storeById.get(story.featuredStoreId);
      if (store) {
        seen.add(store.id);
        items.push({ store, story });
      }
    }
    return items;
  }, [stories, storeById]);

  const workshopStories = useMemo(() => {
    const editorIds = new Set(editorPicks.map((s) => s.id));
    const nonEditor = stories.filter((s) => !editorIds.has(s.id));
    return (nonEditor.length >= 4 ? nonEditor : stories).slice(0, 4);
  }, [stories, editorPicks]);

  const activeFilterCount =
    (selectedCategory !== 'all' ? 1 : 0) +
    (selectedProducerId !== 'all' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0) +
    (datePreset !== 'all' ? 1 : 0) +
    (dateFrom || dateTo ? 1 : 0);

  const selectedProducerOption = producerFilterOptions.find(
    (opt) => opt.storeId === selectedProducerId
  );

  const resetAllFilters = () => {
    setSelectedCategory('all');
    setSelectedProducerId('all');
    setSearchQuery('');
    setDatePreset('all');
    setDateFrom('');
    setDateTo('');
    setSortBy('newest');
  };

  const handleSelectCategoryCard = (category: StoryCategory) => {
    setSelectedCategory((prev) => (prev === category ? 'all' : category));
    const el = document.getElementById('dergi-arsivi');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const toggleSection = (key: 'category' | 'date') => {
    setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const leadArchiveStory = filteredStories[0] ?? null;
  const restArchiveStories = filteredStories.slice(1);

  const getStoryStore = (story: EditorialStory) => storeById.get(story.featuredStoreId);
  const getStoryLeadProduct = (story: EditorialStory) =>
    story.relatedProductIds
      .map((id) => productById.get(id))
      .find((p): p is Product => Boolean(p));

  const datePresetLabel =
    datePreset === 'last-14'
      ? 'Son 14 Gün'
      : datePreset === '2026-12'
        ? 'Aralık 2026'
        : datePreset === '2026-11'
          ? 'Kasım 2026'
          : '';

  const filterPanelBody = (
    <div className="space-y-3.5">
      {/* 1. Hikâye Başlığına Göre Arama */}
      <div>
        <label
          htmlFor="stories-sidebar-search"
          className="block text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold mb-1.5"
        >
          Hikâye Ara
        </label>
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--theme-accent)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="stories-sidebar-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Başlık, usta, şehir veya konu..."
            className="w-full pl-9 pr-8 py-1.5 min-h-[36px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)] placeholder:text-[var(--theme-text-muted)]/70 focus:outline-none focus:border-[var(--theme-accent)]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Aramayı temizle"
              className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 rounded-[6px] flex items-center justify-center text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 2. Üreticiye Göre Filtrele */}
      <div className="pt-3 border-t border-[var(--theme-border)]">
        <label
          htmlFor="stories-producer-filter"
          className="block text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold mb-1.5"
        >
          Üretici / Atölye
        </label>
        <select
          id="stories-producer-filter"
          value={selectedProducerId}
          onChange={(e) => setSelectedProducerId(e.target.value)}
          className="w-full px-2.5 py-1.5 min-h-[36px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs font-medium text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)]"
        >
          <option value="all">Tüm Üreticiler ({producerFilterOptions.length})</option>
          {producerFilterOptions.map((opt) => (
            <option key={opt.storeId} value={opt.storeId}>
              {opt.artisanName} — {opt.storeName} ({opt.storyCount})
            </option>
          ))}
        </select>
      </div>

      {/* 3. Kategori Filtresi (8 Dergi Kategorisi) */}
      <div className="pt-3 border-t border-[var(--theme-border)]">
        <button
          type="button"
          onClick={() => toggleSection('category')}
          aria-expanded={!collapsedSections.category}
          className="w-full flex items-center justify-between gap-2 py-0.5 text-left"
        >
          <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
            Kategoriler
            {selectedCategory !== 'all' && (
              <span className="ml-1.5 text-[var(--theme-text)] tabular-nums">(1)</span>
            )}
          </span>
          {collapsedSections.category ? (
            <ChevronDown className="w-4 h-4 text-[var(--theme-text-muted)] shrink-0" />
          ) : (
            <ChevronUp className="w-4 h-4 text-[var(--theme-text-muted)] shrink-0" />
          )}
        </button>

        {!collapsedSections.category && (
          <div className="mt-2 space-y-0.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 min-h-[30px] rounded-[8px] text-xs font-medium transition-colors text-left ${
                selectedCategory === 'all'
                  ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                  : 'text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface)] hover:text-[var(--theme-text)]'
              }`}
            >
              <span>Tüm Hikâyeler</span>
              <span className="tabular-nums text-[11px] opacity-80 shrink-0">
                {stories.length}
              </span>
            </button>

            {STORY_CATEGORIES.map((category) => {
              const count = stories.filter((s) => s.category === category).length;
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 min-h-[30px] rounded-[8px] text-xs font-medium transition-colors text-left ${
                    active
                      ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                      : 'text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface)] hover:text-[var(--theme-text)]'
                  }`}
                >
                  <span className="pr-2 leading-snug">{category}</span>
                  <span className="tabular-nums text-[11px] opacity-80 shrink-0">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Yayın Tarihi (Kompakt, açılır-kapanır) */}
      <div className="pt-3 border-t border-[var(--theme-border)]">
        <button
          type="button"
          onClick={() => toggleSection('date')}
          aria-expanded={!collapsedSections.date}
          className="w-full flex items-center justify-between gap-2 py-0.5 text-left"
        >
          <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            <span>Yayın Tarihi</span>
            {(datePreset !== 'all' || dateFrom || dateTo) && (
              <span className="text-[var(--theme-text)] tabular-nums">(Aktif)</span>
            )}
          </span>
          {collapsedSections.date ? (
            <ChevronDown className="w-4 h-4 text-[var(--theme-text-muted)] shrink-0" />
          ) : (
            <ChevronUp className="w-4 h-4 text-[var(--theme-text-muted)] shrink-0" />
          )}
        </button>

        {!collapsedSections.date && (
          <div className="mt-2 space-y-2.5">
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { key: 'all', label: 'Tüm Tarihler', count: datePresetCounts.all },
                { key: 'last-14', label: 'Son 14 Gün', count: datePresetCounts.last14 },
                { key: '2026-12', label: 'Aralık 2026', count: datePresetCounts.dec2026 },
                { key: '2026-11', label: 'Kasım 2026', count: datePresetCounts.nov2026 },
              ].map((opt) => {
                const active = datePreset === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setDatePreset(opt.key as DateFilterPreset)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 min-h-[30px] rounded-[8px] text-[11px] font-medium transition-colors text-left ${
                      active
                        ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                        : 'text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface)] hover:text-[var(--theme-text)]'
                    }`}
                  >
                    <span className="truncate pr-1">{opt.label}</span>
                    <span className="tabular-nums text-[10px] opacity-80 shrink-0">
                      {opt.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[var(--theme-border)] grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="story-date-from"
                  className="block text-[10px] text-[var(--theme-text-muted)] mb-1"
                >
                  Başlangıç
                </label>
                <input
                  id="story-date-from"
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full px-2 py-1.5 min-h-[32px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[11px] text-[var(--theme-text)] tabular-nums focus:outline-none focus:border-[var(--theme-accent)]"
                />
              </div>
              <div>
                <label
                  htmlFor="story-date-to"
                  className="block text-[10px] text-[var(--theme-text-muted)] mb-1"
                >
                  Bitiş
                </label>
                <input
                  id="story-date-to"
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full px-2 py-1.5 min-h-[32px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[11px] text-[var(--theme-text)] tabular-nums focus:outline-none focus:border-[var(--theme-accent)]"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (stories.length === 0 && (isLoading || error)) {
    return (
      <div className="bg-[var(--theme-background)] min-h-screen py-12 px-4 sm:px-6 lg:px-10">
        <div className="max-w-3xl mx-auto bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-[8px] p-6 space-y-3 text-center">
          <p className="text-sm font-bold text-[var(--theme-text)]">
            {isLoading ? 'Hikâyeler ve editoryal içerikler yükleniyor...' : 'İçerikler yüklenemedi'}
          </p>
          {error && <p className="text-xs text-[#991B1B]">{error}</p>}
          <div className="flex justify-center gap-2 pt-2">
            {error && onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="px-4 py-2 rounded-[8px] bg-[var(--theme-accent)] text-white text-xs font-semibold"
              >
                Tekrar Dene
              </button>
            )}
            <button
              type="button"
              onClick={onNavigateHome}
              className="px-4 py-2 rounded-[8px] border border-[var(--theme-border)] text-xs font-semibold"
            >
              Ana Sayfaya Dön
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[var(--theme-background)] min-h-screen">
      {/* ================================================================== */}
      {/* 1. DERGİ AÇILIŞ ALANI & ÖNE ÇIKAN HİKÂYE VİTRİNİ                   */}
      {/* ================================================================== */}
      <section className="border-b border-[var(--theme-border)] bg-[var(--theme-surface)]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-5 pb-9 sm:pb-12">
          {/* Top Utility Navigation Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[var(--theme-border)]">
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] min-h-[36px] whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>ARASTA Ana Sayfaya Dön</span>
            </button>

            <button
              type="button"
              onClick={onOpenLearningHub}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[38px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)] transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
              <span>Usta-Çırak &amp; Öğrenme Rehberleri</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Magazine Masthead */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-10 items-end py-7 sm:py-9">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold tracking-[0.16em] text-[var(--theme-accent)]">
                EL EMEĞİ &amp; GÖZ NURU
              </p>
              <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-bold text-[var(--theme-text)] leading-[1.06] tracking-[-0.02em] mt-2">
                ARASTA Dergi
              </h1>
            </div>
            <div className="lg:col-span-5">
              <p className="text-sm sm:text-base text-[var(--theme-text-muted)] leading-[1.68]">
                Türkiye’nin dört bir yanındaki bağımsız atölyeler, kadın kooperatifleri ve zanaatkârlarla yaptığımız söyleşiler; malzeme yolculukları, üretim kültürü ve el emeğinin bugünün yaşamına dokunan hikâyeleri.
              </p>
            </div>
          </div>

          {/* Featured Cover Story Showcase */}
          {coverStory && (
            <article className="grid grid-cols-1 lg:grid-cols-12 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] overflow-hidden group items-stretch">
              <a
                href={`/hikayeler/${coverStory.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onOpenStory(coverStory.slug);
                }}
                className="lg:col-span-7 block overflow-hidden bg-[var(--theme-surface-muted)]"
              >
                <MediaFrame
                  src={coverStory.image}
                  alt={coverStory.title}
                  className="w-full aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[430px]"
                  imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                />
              </a>

              <div className="lg:col-span-5 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
                <div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-[var(--theme-accent)]">
                    <span>Öne Çıkan Hikâye</span>
                    <span aria-hidden="true" className="text-[var(--theme-text-muted)]">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectCategoryCard(coverStory.category)}
                      className="hover:underline underline-offset-4"
                    >
                      {coverStory.category}
                    </button>
                    <span aria-hidden="true" className="text-[var(--theme-text-muted)]">
                      ·
                    </span>
                    <span className="text-[var(--theme-text-muted)] font-medium tabular-nums">
                      {coverStory.readTime}
                    </span>
                  </div>

                  <a
                    href={`/hikayeler/${coverStory.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenStory(coverStory.slug);
                    }}
                    className="block mt-3"
                  >
                    <h2 className="text-2xl sm:text-3xl lg:text-[32px] font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors leading-[1.16] tracking-[-0.015em]">
                      {coverStory.title}
                    </h2>
                  </a>

                  <p className="text-sm sm:text-[15.5px] text-[var(--theme-text-muted)] mt-3.5 leading-[1.68]">
                    {coverStory.spot}
                  </p>

                  <p className="font-editorial-italic text-lg sm:text-xl text-[var(--theme-text)] mt-5 pt-4 border-t border-[var(--theme-border)] leading-snug">
                    “{coverStory.pullQuote}”
                  </p>
                </div>

                <div className="pt-4 border-t border-[var(--theme-border)] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-[var(--theme-text-muted)] min-w-0">
                      <p className="font-semibold text-[var(--theme-text)]">
                        {coverStory.author} · {coverStory.date}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[var(--theme-accent)]" />
                          <span>{coverStory.location}</span>
                        </span>
                        {coverStoryStore && onOpenStore && (
                          <>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => onOpenStore(coverStoryStore.id)}
                              className="font-semibold text-[var(--theme-accent)] hover:text-[var(--theme-text)] hover:underline underline-offset-4"
                            >
                              {coverStoryStore.storeName}
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <a
                      href={`/hikayeler/${coverStory.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenStory(coverStory.slug);
                      }}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Oku</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </a>
                  </div>

                  {coverStoryLeadProduct && onSelectProduct && (
                    <div className="pt-3 border-t border-[var(--theme-border)] flex items-center justify-between gap-3 text-xs">
                      <span className="text-[var(--theme-text-muted)] truncate">
                        Hikâyedeki parça:{' '}
                        <strong className="font-semibold text-[var(--theme-text)]">
                          {coverStoryLeadProduct.title}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectProduct(coverStoryLeadProduct)}
                        className="inline-flex items-center gap-1 font-semibold text-[var(--theme-accent)] hover:text-[var(--theme-text)] whitespace-nowrap shrink-0"
                      >
                        <span className="tabular-nums">
                          {coverStoryLeadProduct.price.toLocaleString('tr-TR')} ₺
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          )}
        </div>
      </section>

      {/* ================================================================== */}
      {/* 2. HİKÂYE KATEGORİLERİ (Görsel & İşlevsel 8 Kategori Şeridi)       */}
      {/* ================================================================== */}
      <section
        aria-labelledby="hikaye-kategorileri-heading"
        className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-9 sm:pt-11"
      >
        <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
          <div>
            <p className="text-xs font-semibold text-[var(--theme-accent)]">
              Konuya Göre Keşfet
            </p>
            <h2
              id="hikaye-kategorileri-heading"
              className="text-xl sm:text-2xl font-bold text-[var(--theme-text)] mt-0.5"
            >
              Hikâye Kategorileri
            </h2>
          </div>

          {selectedCategory !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className="text-xs font-semibold text-[var(--theme-accent)] hover:text-[var(--theme-text)] underline underline-offset-4"
            >
              Tüm Kategorileri Göster ({stories.length})
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {categoryCards.map(({ category, count, coverImage }) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => handleSelectCategoryCard(category)}
                aria-pressed={active}
                className={`group flex items-center gap-3 p-2.5 sm:p-3 rounded-[8px] border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] ${
                  active
                    ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                    : 'bg-[var(--theme-surface)] border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]'
                }`}
              >
                <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-[6px] overflow-hidden shrink-0 border border-black/10 bg-[var(--theme-surface-muted)]">
                  <MediaFrame
                    src={coverImage}
                    alt={category}
                    className="w-full h-full"
                    imgClassName="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-[13px] font-bold leading-snug line-clamp-2">
                    {category}
                  </p>
                  <p
                    className={`text-[11px] mt-0.5 tabular-nums ${
                      active ? 'opacity-85' : 'text-[var(--theme-text-muted)]'
                    }`}
                  >
                    {count} hikâye
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ================================================================== */}
      {/* 3. DERGİ ARŞİVİ — ARAMA, FİLTRELEME VE HİKÂYE KARTLARI             */}
      {/* ================================================================== */}
      <section
        id="dergi-arsivi"
        aria-labelledby="dergi-arsivi-heading"
        className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-10 sm:pt-12 pb-12 scroll-mt-24"
      >
        <div className="mb-6">
          <p className="text-xs font-semibold text-[var(--theme-accent)]">
            Dergi Arşivi
          </p>
          <h2
            id="dergi-arsivi-heading"
            className="text-2xl sm:text-3xl font-bold text-[var(--theme-text)] mt-0.5"
          >
            Tüm Hikâyeleri Keşfet ve Filtrele
          </h2>
        </div>

        {/* Mobile Search & Filter Toolbar */}
        <div className="lg:hidden mb-6 space-y-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[var(--theme-accent)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Hikâye başlığı, usta veya konu ara..."
                aria-label="Hikâye ara"
                className="w-full pl-9 pr-3 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)]"
              />
            </div>
            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold shrink-0"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>
                Filtrele{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Sticky Filter Panel — zero internal scrollbar */}
          <aside
            aria-label="Hikâye filtreleri"
            className="hidden lg:block lg:col-span-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] p-4 sticky top-[88px] self-start"
          >
            {filterPanelBody}

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-4 w-full py-2 min-h-[36px] rounded-[8px] border border-[var(--theme-primary)] text-xs font-semibold text-[var(--theme-text)] hover:bg-[var(--theme-primary)] hover:text-[var(--theme-on-primary)] transition-colors"
              >
                Tüm Filtreleri Temizle
              </button>
            )}
          </aside>

          {/* Right Archive Results */}
          <div className="lg:col-span-9 space-y-7">
            {/* Status, Active Filter Chips & Sort Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--theme-border)]">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--theme-text-muted)]">
                <span className="font-semibold text-[var(--theme-text)] tabular-nums">
                  {filteredStories.length} hikâye listeleniyor
                </span>

                {selectedCategory !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-[11px] font-medium"
                  >
                    <span>{selectedCategory}</span>
                    <X className="w-3 h-3" />
                  </button>
                )}

                {selectedProducerOption && (
                  <button
                    type="button"
                    onClick={() => setSelectedProducerId('all')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-[11px] font-medium"
                  >
                    <span>Üretici: {selectedProducerOption.artisanName}</span>
                    <X className="w-3 h-3" />
                  </button>
                )}

                {searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[var(--theme-secondary)] text-[var(--theme-on-secondary)] text-[11px] font-medium"
                  >
                    <span>Arama: “{searchQuery.trim()}”</span>
                    <X className="w-3 h-3" />
                  </button>
                )}

                {datePresetLabel && (
                  <button
                    type="button"
                    onClick={() => setDatePreset('all')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-[11px] font-medium"
                  >
                    <span>Tarih: {datePresetLabel}</span>
                    <X className="w-3 h-3" />
                  </button>
                )}

                {(dateFrom || dateTo) && (
                  <button
                    type="button"
                    onClick={() => {
                      setDateFrom('');
                      setDateTo('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-[11px] font-medium tabular-nums"
                  >
                    <span>
                      Aralık: {dateFrom || '...'} – {dateTo || '...'}
                    </span>
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Quick Sort Segmented Controls (En Yeni / En Çok Okunan) */}
                <div
                  role="group"
                  aria-label="Hızlı sıralama"
                  className="hidden sm:inline-flex items-center p-0.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]"
                >
                  <button
                    type="button"
                    onClick={() => setSortBy('newest')}
                    aria-pressed={sortBy === 'newest'}
                    className={`px-3 py-1.5 rounded-[6px] text-xs font-semibold transition-colors whitespace-nowrap ${
                      sortBy === 'newest'
                        ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                        : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                    }`}
                  >
                    En Yeni
                  </button>
                  <button
                    type="button"
                    onClick={() => setSortBy('most-read')}
                    aria-pressed={sortBy === 'most-read'}
                    className={`px-3 py-1.5 rounded-[6px] text-xs font-semibold transition-colors whitespace-nowrap ${
                      sortBy === 'most-read'
                        ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                        : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                    }`}
                  >
                    En Çok Okunan
                  </button>
                </div>

                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="text-xs font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] underline underline-offset-4 px-1"
                  >
                    Temizle
                  </button>
                )}

                <div className="inline-flex items-center gap-2 px-3 py-1.5 min-h-[38px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                  <ArrowUpDown className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as StorySortBy)}
                    aria-label="Hikâye sıralaması"
                    className="bg-transparent text-xs font-semibold text-[var(--theme-text)] focus:outline-none"
                  >
                    <option value="newest">En Yeni</option>
                    <option value="most-read">En Çok Okunan</option>
                    <option value="oldest">En Eski Yayın</option>
                    <option value="shortest">En Kısa Okuma</option>
                  </select>
                </div>
              </div>
            </div>

            {filteredStories.length === 0 ? (
              <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] py-16 px-6 text-center">
                <p className="text-2xl font-bold text-[var(--theme-text)]">
                  Aradığınız kriterlere uygun hikâye bulunamadı.
                </p>
                <p className="text-sm text-[var(--theme-text-muted)] mt-2 max-w-md mx-auto">
                  Arama kelimesini, kategori, üretici veya tarih seçimini sıfırlayarak tüm dergi arşivine göz atabilirsiniz.
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="mt-6 px-5 py-2.5 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
                >
                  Tüm Hikâyeleri Göster
                </button>
              </div>
            ) : (
              <>
                {/* Lead Editorial Archive Card (Large Horizontal Composition) */}
                {leadArchiveStory && (() => {
                  const leadStore = getStoryStore(leadArchiveStory);
                  const leadProd = getStoryLeadProduct(leadArchiveStory);
                  return (
                    <article className="grid grid-cols-1 xl:grid-cols-12 items-stretch rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden group transition-colors hover:border-[var(--theme-accent)]">
                      <a
                        href={`/hikayeler/${leadArchiveStory.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onOpenStory(leadArchiveStory.slug);
                        }}
                        className="xl:col-span-7 overflow-hidden block bg-[var(--theme-surface-muted)]"
                      >
                        <MediaFrame
                          src={leadArchiveStory.image}
                          alt={leadArchiveStory.title}
                          className="w-full h-full aspect-[16/10] xl:aspect-auto min-h-[260px]"
                          imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                        />
                      </a>
                      <div className="xl:col-span-5 p-6 sm:p-7 flex flex-col justify-between gap-5">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--theme-accent)] font-semibold">
                            <span>{leadArchiveStory.category}</span>
                            <span aria-hidden="true" className="text-[var(--theme-text-muted)]">
                              ·
                            </span>
                            <span className="text-[var(--theme-text-muted)] font-medium">
                              {leadArchiveStory.date}
                            </span>
                            <span aria-hidden="true" className="text-[var(--theme-text-muted)]">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1 text-[var(--theme-text-muted)] font-medium tabular-nums">
                              <Clock className="w-3 h-3 text-[var(--theme-accent)]" />
                              {leadArchiveStory.readTime}
                            </span>
                          </div>

                          <a
                            href={`/hikayeler/${leadArchiveStory.slug}`}
                            onClick={(e) => {
                              e.preventDefault();
                              onOpenStory(leadArchiveStory.slug);
                            }}
                            className="block mt-2.5"
                          >
                            <h3 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors leading-snug">
                              {leadArchiveStory.title}
                            </h3>
                          </a>

                          <p className="text-sm text-[var(--theme-text-muted)] mt-3 leading-relaxed line-clamp-3">
                            {leadArchiveStory.spot}
                          </p>
                        </div>

                        <div className="space-y-3 pt-4 border-t border-[var(--theme-border)]">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <p className="font-semibold text-[var(--theme-text)] truncate">
                                {leadArchiveStory.author} · {leadArchiveStory.featuredArtisanName}
                              </p>
                              {leadStore && onOpenStore && (
                                <button
                                  type="button"
                                  onClick={() => onOpenStore(leadStore.id)}
                                  className="text-[var(--theme-accent)] hover:text-[var(--theme-text)] font-semibold hover:underline underline-offset-4 mt-0.5 text-left"
                                >
                                  {leadStore.storeName}
                                </button>
                              )}
                            </div>

                            <a
                              href={`/hikayeler/${leadArchiveStory.slug}`}
                              onClick={(e) => {
                                e.preventDefault();
                                onOpenStory(leadArchiveStory.slug);
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors whitespace-nowrap shrink-0"
                            >
                              <span>Oku</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </a>
                          </div>

                          {leadProd && onSelectProduct && (
                            <div className="pt-2.5 border-t border-[var(--theme-border)] flex items-center justify-between gap-2 text-xs">
                              <button
                                type="button"
                                onClick={() => onSelectProduct(leadProd)}
                                className="text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] truncate text-left"
                              >
                                İlgili Ürün:{' '}
                                <span className="font-semibold text-[var(--theme-text)]">
                                  {leadProd.title}
                                </span>
                              </button>
                              <span className="tabular-nums font-semibold text-[var(--theme-accent)] shrink-0">
                                {leadProd.price.toLocaleString('tr-TR')} ₺
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })()}

                {/* Balanced Editorial Grid for Remaining Filtered Stories */}
                {restArchiveStories.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {restArchiveStories.map((story) => {
                      const store = getStoryStore(story);
                      const leadProd = getStoryLeadProduct(story);

                      return (
                        <article
                          key={story.id}
                          className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between group transition-colors hover:border-[var(--theme-accent)]"
                        >
                          <div>
                            <a
                              href={`/hikayeler/${story.slug}`}
                              onClick={(e) => {
                                e.preventDefault();
                                onOpenStory(story.slug);
                              }}
                              className="block aspect-[16/10] overflow-hidden bg-[var(--theme-surface-muted)]"
                            >
                              <MediaFrame
                                src={story.image}
                                alt={story.title}
                                className="w-full h-full"
                                imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                              />
                            </a>

                            <div className="p-5 sm:p-6">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--theme-accent)] font-semibold">
                                <span>{story.category}</span>
                                <span aria-hidden="true" className="text-[var(--theme-text-muted)]">
                                  ·
                                </span>
                                <span className="inline-flex items-center gap-1 text-[var(--theme-text-muted)] font-medium tabular-nums">
                                  <Clock className="w-3 h-3 text-[var(--theme-accent)]" />
                                  {story.readTime}
                                </span>
                              </div>

                              <a
                                href={`/hikayeler/${story.slug}`}
                                onClick={(e) => {
                                  e.preventDefault();
                                  onOpenStory(story.slug);
                                }}
                                className="block mt-2"
                              >
                                <h3 className="text-lg sm:text-xl font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors leading-snug line-clamp-2 min-h-[3.2rem]">
                                  {story.title}
                                </h3>
                              </a>

                              <p className="text-sm text-[var(--theme-text-muted)] mt-2 leading-relaxed line-clamp-2 min-h-[2.75rem]">
                                {story.excerpt}
                              </p>

                              {leadProd && onSelectProduct && (
                                <div className="mt-3.5 pt-3 border-t border-[var(--theme-border)] flex items-center justify-between gap-2 text-xs">
                                  <button
                                    type="button"
                                    onClick={() => onSelectProduct(leadProd)}
                                    className="text-[var(--theme-text-muted)] hover:text-[var(--theme-accent)] truncate text-left"
                                  >
                                    {leadProd.title}
                                  </button>
                                  <span className="tabular-nums font-semibold text-[var(--theme-text)] shrink-0">
                                    {leadProd.price.toLocaleString('tr-TR')} ₺
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="px-5 sm:px-6 pb-4 pt-3.5 border-t border-[var(--theme-border)] flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <span className="text-[var(--theme-text-muted)] block truncate">
                                {story.author}
                                {store && onOpenStore ? (
                                  <>
                                    {' '}
                                    ·{' '}
                                    <button
                                      type="button"
                                      onClick={() => onOpenStore(store.id)}
                                      className="font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] hover:underline underline-offset-4"
                                    >
                                      {store.storeName}
                                    </button>
                                  </>
                                ) : (
                                  ` · ${story.featuredArtisanName}`
                                )}
                              </span>
                            </div>

                            <a
                              href={`/hikayeler/${story.slug}`}
                              onClick={(e) => {
                                e.preventDefault();
                                onOpenStory(story.slug);
                              }}
                              className="inline-flex items-center gap-1 font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] shrink-0 min-h-[34px] whitespace-nowrap"
                            >
                              <span>Oku</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {/* ================================================================== */}
      {/* 4. İÇERİK KEŞİF ALANLARI (5 Farklı Editoryal Keşif Bölümü)          */}
      {/* ================================================================== */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pb-16 space-y-14 sm:space-y-16">
        {/* 4.1 Editörün Seçimi — Asymmetric 1 Large + 2 Stacked Editorial Spread */}
        {editorPicks.length > 0 && (
          <section
            aria-labelledby="editorun-secimi-heading"
            className="pt-12 border-t border-[var(--theme-border)]"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
              <div>
                <p className="text-xs font-semibold text-[var(--theme-accent)]">
                  ARASTA Yayın Kurulu
                </p>
                <h2
                  id="editorun-secimi-heading"
                  className="text-2xl sm:text-3xl font-bold text-[var(--theme-text)] mt-0.5"
                >
                  Editörün Seçimi
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] max-w-md">
                Zanaat derinliği ve görsel anlatımıyla öne çıkan seçilmiş dergi dosyaları.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Primary Editor Pick (7 cols) */}
              {(() => {
                const primary = editorPicks[0];
                const primaryStore = getStoryStore(primary);
                return (
                  <article className="lg:col-span-7 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between group transition-colors hover:border-[var(--theme-accent)]">
                    <a
                      href={`/hikayeler/${primary.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenStory(primary.slug);
                      }}
                      className="block aspect-[16/10] overflow-hidden bg-[var(--theme-surface-muted)]"
                    >
                      <MediaFrame
                        src={primary.image}
                        alt={primary.title}
                        className="w-full h-full"
                        imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </a>
                    <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between gap-5">
                      <div>
                        <p className="text-xs font-semibold text-[var(--theme-accent)]">
                          {primary.category} · {primary.readTime}
                        </p>
                        <a
                          href={`/hikayeler/${primary.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            onOpenStory(primary.slug);
                          }}
                          className="block mt-2"
                        >
                          <h3 className="text-2xl font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors leading-snug">
                            {primary.title}
                          </h3>
                        </a>
                        <p className="text-sm text-[var(--theme-text-muted)] mt-2.5 leading-relaxed">
                          {primary.spot}
                        </p>
                        <p className="font-editorial-italic text-lg text-[var(--theme-text)] mt-4 pt-3.5 border-t border-[var(--theme-border)]">
                          “{primary.pullQuote}”
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--theme-border)] text-xs">
                        <span className="text-[var(--theme-text-muted)]">
                          <strong className="font-semibold text-[var(--theme-text)]">
                            {primary.author}
                          </strong>
                          {primaryStore && onOpenStore && (
                            <>
                              {' '}
                              ·{' '}
                              <button
                                type="button"
                                onClick={() => onOpenStore(primaryStore.id)}
                                className="font-semibold text-[var(--theme-accent)] hover:underline underline-offset-4"
                              >
                                {primaryStore.storeName}
                              </button>
                            </>
                          )}
                        </span>
                        <a
                          href={`/hikayeler/${primary.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            onOpenStory(primary.slug);
                          }}
                          className="inline-flex items-center gap-1.5 font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] whitespace-nowrap"
                        >
                          <span>Oku</span>
                          <ArrowUpRight className="w-4 h-4" />
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })()}

              {/* Secondary Stacked Editor Picks (5 cols) */}
              <div className="lg:col-span-5 flex flex-col gap-6">
                {editorPicks.slice(1, 3).map((pick) => {
                  const pickStore = getStoryStore(pick);
                  return (
                    <article
                      key={pick.id}
                      className="flex-1 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden grid grid-cols-1 sm:grid-cols-12 group transition-colors hover:border-[var(--theme-accent)]"
                    >
                      <a
                        href={`/hikayeler/${pick.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onOpenStory(pick.slug);
                        }}
                        className="sm:col-span-5 block aspect-[16/10] sm:aspect-auto sm:h-full overflow-hidden bg-[var(--theme-surface-muted)]"
                      >
                        <MediaFrame
                          src={pick.image}
                          alt={pick.title}
                          className="w-full h-full"
                          imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                      </a>
                      <div className="sm:col-span-7 p-5 flex flex-col justify-between gap-3">
                        <div>
                          <p className="text-[11.5px] font-semibold text-[var(--theme-accent)]">
                            {pick.category} · {pick.readTime}
                          </p>
                          <a
                            href={`/hikayeler/${pick.slug}`}
                            onClick={(e) => {
                              e.preventDefault();
                              onOpenStory(pick.slug);
                            }}
                            className="block mt-1.5"
                          >
                            <h3 className="text-base sm:text-lg font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors leading-snug line-clamp-2">
                              {pick.title}
                            </h3>
                          </a>
                          <p className="text-xs sm:text-[13px] text-[var(--theme-text-muted)] mt-2 line-clamp-2 leading-relaxed">
                            {pick.excerpt}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-[var(--theme-border)] flex items-center justify-between gap-2 text-xs">
                          <span className="text-[var(--theme-text-muted)] truncate">
                            {pickStore ? pickStore.artisanName : pick.featuredArtisanName}
                          </span>
                          <a
                            href={`/hikayeler/${pick.slug}`}
                            onClick={(e) => {
                              e.preventDefault();
                              onOpenStory(pick.slug);
                            }}
                            className="inline-flex items-center gap-1 font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] shrink-0"
                          >
                            <span>Oku</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* 4.2 En Çok Okunan Hikâyeler — Numbered 01-04 Editorial Reading Index */}
        {mostReadStories.length > 0 && (
          <section
            aria-labelledby="en-cok-okunan-heading"
            className="pt-12 border-t border-[var(--theme-border)]"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
              <div>
                <p className="text-xs font-semibold text-[var(--theme-accent)]">
                  Okur İlgi Sırası
                </p>
                <h2
                  id="en-cok-okunan-heading"
                  className="text-2xl sm:text-3xl font-bold text-[var(--theme-text)] mt-0.5"
                >
                  En Çok Okunan Hikâyeler
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSortBy('most-read');
                  const el = document.getElementById('dergi-arsivi');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] underline underline-offset-4 whitespace-nowrap self-start sm:self-end"
              >
                <span>Arşivde Popülerliğe Göre Sırala</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {mostReadStories.map((story, idx) => (
                <article
                  key={story.id}
                  className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-4 sm:p-5 flex items-start gap-4 group transition-colors hover:border-[var(--theme-accent)]"
                >
                  <span className="text-2xl sm:text-3xl font-bold text-[var(--theme-accent)]/70 tabular-nums leading-none pt-1 shrink-0 w-9">
                    0{idx + 1}
                  </span>

                  <a
                    href={`/hikayeler/${story.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenStory(story.slug);
                    }}
                    className="w-24 sm:w-28 aspect-[4/3] rounded-[6px] overflow-hidden shrink-0 border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] block"
                  >
                    <MediaFrame
                      src={story.image}
                      alt={story.title}
                      className="w-full h-full"
                      imgClassName="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                  </a>

                  <div className="min-w-0 flex-1 flex flex-col justify-between">
                    <div>
                      <p className="text-[11.5px] font-semibold text-[var(--theme-accent)] truncate">
                        {story.category} · {story.readTime}
                      </p>
                      <a
                        href={`/hikayeler/${story.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onOpenStory(story.slug);
                        }}
                        className="block mt-1"
                      >
                        <h3 className="text-sm sm:text-base font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors leading-snug line-clamp-2">
                          {story.title}
                        </h3>
                      </a>
                      <p className="text-xs text-[var(--theme-text-muted)] mt-1.5 line-clamp-1">
                        {story.excerpt}
                      </p>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="text-[var(--theme-text-muted)] truncate">
                        {story.featuredArtisanName} · {story.location}
                      </span>
                      <a
                        href={`/hikayeler/${story.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onOpenStory(story.slug);
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] shrink-0"
                      >
                        <span>Oku</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* 4.3 Yeni Yayınlananlar — 3-Column Chronological Issue Strip */}
        {newestStories.length > 0 && (
          <section
            aria-labelledby="yeni-yayinlananlar-heading"
            className="pt-12 border-t border-[var(--theme-border)]"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
              <div>
                <p className="text-xs font-semibold text-[var(--theme-accent)]">
                  Son Sayılar
                </p>
                <h2
                  id="yeni-yayinlananlar-heading"
                  className="text-2xl sm:text-3xl font-bold text-[var(--theme-text)] mt-0.5"
                >
                  Yeni Yayınlananlar
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[var(--theme-text-muted)]">
                En güncel atölye ziyaretleri ve yeni eklenen söyleşiler.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {newestStories.map((story) => (
                <article
                  key={story.id}
                  className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between group transition-colors hover:border-[var(--theme-accent)]"
                >
                  <div>
                    <a
                      href={`/hikayeler/${story.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenStory(story.slug);
                      }}
                      className="block aspect-[16/10] overflow-hidden bg-[var(--theme-surface-muted)]"
                    >
                      <MediaFrame
                        src={story.image}
                        alt={story.title}
                        className="w-full h-full"
                        imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </a>
                    <div className="p-5">
                      <p className="text-xs font-semibold text-[var(--theme-accent)]">
                        {story.date} · {story.category}
                      </p>
                      <a
                        href={`/hikayeler/${story.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onOpenStory(story.slug);
                        }}
                        className="block mt-2"
                      >
                        <h3 className="text-lg font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors leading-snug line-clamp-2 min-h-[3.1rem]">
                          {story.title}
                        </h3>
                      </a>
                      <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-2 line-clamp-2 leading-relaxed min-h-[2.6rem]">
                        {story.excerpt}
                      </p>
                    </div>
                  </div>

                  <div className="px-5 py-3.5 border-t border-[var(--theme-border)] flex items-center justify-between gap-2 text-xs">
                    <span className="text-[var(--theme-text-muted)] truncate tabular-nums">
                      {story.author} · {story.readTime}
                    </span>
                    <a
                      href={`/hikayeler/${story.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenStory(story.slug);
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] shrink-0"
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

        {/* 4.4 Ustalarımızı Tanıyalım — Portrait-Led Maker & Store Directory */}
        {featuredProducers.length > 0 && (
          <section
            aria-labelledby="ustalarimizi-taniyalim-heading"
            className="pt-12 border-t border-[var(--theme-border)]"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
              <div>
                <p className="text-xs font-semibold text-[var(--theme-accent)]">
                  Hikâyelerin Ardındaki Emek
                </p>
                <h2
                  id="ustalarimizi-taniyalim-heading"
                  className="text-2xl sm:text-3xl font-bold text-[var(--theme-text)] mt-0.5"
                >
                  Ustalarımızı Tanıyalım
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] max-w-md">
                Söyleşilerimize konuk olan üreticilerin hikâyelerini okuyun veya doğrudan atölye mağazalarını ziyaret edin.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredProducers.map(({ store, story }) => (
                <article
                  key={store.id}
                  className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 sm:p-6 flex flex-col justify-between gap-5 transition-colors hover:border-[var(--theme-accent)]"
                >
                  <div className="space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-[8px] overflow-hidden border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] shrink-0">
                        <MediaFrame
                          src={store.profileImage}
                          alt={store.artisanName}
                          className="w-full h-full"
                          imgClassName="w-full h-full object-cover object-top"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-[var(--theme-text-muted)] truncate">
                          {store.city} ·{' '}
                          <span className="tabular-nums">{store.yearsOfCraft} yıllık ustalık</span>
                        </p>
                        <h3 className="text-lg font-bold text-[var(--theme-text)] mt-0.5 leading-snug truncate">
                          {store.artisanName}
                        </h3>
                        <p className="text-xs font-semibold text-[var(--theme-accent)] truncate">
                          {store.storeName}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] leading-relaxed line-clamp-2 min-h-[2.6rem]">
                      {store.shortDescription}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[var(--theme-border)] flex flex-wrap items-center gap-2">
                    <a
                      href={`/hikayeler/${story.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenStory(story.slug);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)] transition-colors whitespace-nowrap"
                    >
                      <User className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0" />
                      <span>Hikâyesini Oku</span>
                    </a>

                    {onOpenStore && (
                      <button
                        type="button"
                        onClick={() => onOpenStore(store.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors whitespace-nowrap"
                      >
                        <Store className="w-3.5 h-3.5 shrink-0" />
                        <span>Mağazayı Gör</span>
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* 4.5 Atölyeden Hikâyeler — Craft Process & Direct Product Bridge */}
        {workshopStories.length > 0 && (
          <section
            aria-labelledby="atolyeden-hikayeler-heading"
            className="pt-12 border-t border-[var(--theme-border)]"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
              <div>
                <p className="text-xs font-semibold text-[var(--theme-accent)]">
                  Tezgâhtan Sofraya &amp; Eve
                </p>
                <h2
                  id="atolyeden-hikayeler-heading"
                  className="text-2xl sm:text-3xl font-bold text-[var(--theme-text)] mt-0.5"
                >
                  Atölyeden Hikâyeler
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] max-w-md">
                Malzeme hazırlığından son dokunuşa uzanan üretim günlükleri ve bu atölyelerden çıkan el emeği parçalar.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {workshopStories.map((story) => {
                const store = getStoryStore(story);
                const leadProd = getStoryLeadProduct(story);

                return (
                  <article
                    key={story.id}
                    className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden grid grid-cols-1 sm:grid-cols-12 group transition-colors hover:border-[var(--theme-accent)]"
                  >
                    <a
                      href={`/hikayeler/${story.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenStory(story.slug);
                      }}
                      className="sm:col-span-5 block aspect-[16/10] sm:aspect-auto sm:h-full overflow-hidden bg-[var(--theme-surface-muted)]"
                    >
                      <MediaFrame
                        src={story.workshopGallery[0]?.src ?? story.image}
                        alt={story.title}
                        className="w-full h-full"
                        imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </a>

                    <div className="sm:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
                      <div>
                        <p className="text-[11.5px] font-semibold text-[var(--theme-accent)]">
                          {story.category} · {story.readTime}
                        </p>
                        <a
                          href={`/hikayeler/${story.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            onOpenStory(story.slug);
                          }}
                          className="block mt-1.5"
                        >
                          <h3 className="text-lg font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors leading-snug line-clamp-2">
                            {story.title}
                          </h3>
                        </a>
                        <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-2 line-clamp-2 leading-relaxed">
                          {story.excerpt}
                        </p>
                      </div>

                      <div className="space-y-3 pt-3.5 border-t border-[var(--theme-border)]">
                        {leadProd && onSelectProduct && (
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => onSelectProduct(leadProd)}
                              className="inline-flex items-center gap-2 min-w-0 text-left hover:text-[var(--theme-accent)]"
                            >
                              <MediaFrame
                                src={leadProd.image}
                                alt={leadProd.title}
                                className="w-9 h-9 rounded-[6px] border border-[var(--theme-border)] shrink-0"
                              />
                              <span className="font-semibold text-[var(--theme-text)] truncate">
                                {leadProd.title}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectProduct(leadProd)}
                              className="tabular-nums font-bold text-[var(--theme-accent)] hover:underline underline-offset-4 shrink-0"
                            >
                              {leadProd.price.toLocaleString('tr-TR')} ₺
                            </button>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 text-xs pt-2.5 border-t border-[var(--theme-border)]">
                          {store && onOpenStore ? (
                            <button
                              type="button"
                              onClick={() => onOpenStore(store.id)}
                              className="text-[var(--theme-text-muted)] hover:text-[var(--theme-accent)] font-medium truncate text-left"
                            >
                              {store.storeName}
                            </button>
                          ) : (
                            <span className="text-[var(--theme-text-muted)] truncate">
                              {story.featuredArtisanName}
                            </span>
                          )}

                          <a
                            href={`/hikayeler/${story.slug}`}
                            onClick={(e) => {
                              e.preventDefault();
                              onOpenStory(story.slug);
                            }}
                            className="inline-flex items-center gap-1 font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] shrink-0"
                          >
                            <span>Oku</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex justify-end lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Hikâye Filtreleri"
          onClick={() => setMobileFilterOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-[var(--theme-surface)] h-full border-l border-[var(--theme-border)] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[var(--theme-border)] flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-[var(--theme-text)]">
                  Hikâye Filtreleri
                </h3>
                <p className="text-xs text-[var(--theme-text-muted)] tabular-nums">
                  {filteredStories.length} eşleşen hikâye
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                aria-label="Filtreleri kapat"
                className="w-10 h-10 rounded-[8px] flex items-center justify-center text-[var(--theme-text-muted)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">{filterPanelBody}</div>
            <div className="p-4 border-t border-[var(--theme-border)] bg-[var(--theme-background)] flex gap-2.5">
              <button
                type="button"
                onClick={resetAllFilters}
                className="flex-1 py-3 min-h-[44px] rounded-[8px] border border-[var(--theme-primary)] text-xs font-semibold text-[var(--theme-text)]"
              >
                Temizle ({activeFilterCount})
              </button>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="flex-1 py-3 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold tabular-nums"
              >
                Sonuçları Gör ({filteredStories.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
