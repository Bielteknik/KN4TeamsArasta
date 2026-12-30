import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUpDown,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Info,
  MapPin,
  Search,
  SlidersHorizontal,
  Store,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  CRAFT_LEARNING_CATEGORIES,
  CRAFT_LEARNING_LEVEL_INFO,
  INITIAL_CUSTOMER_LEARNING_PROGRESS,
} from '../data/editorialData';
import { SOCIAL_EVENTS } from '../data/mallData';
import {
  ArtisanStore,
  CraftLearningFormat,
  CraftLearningItem,
  CraftLearningLevel,
  CraftLearningStep,
  CustomerLearningProgress,
  Product,
  SocialEvent,
  SocialEventType,
} from '../types/mall';
import { LearningHubTab } from '../utils/router';
import { MediaFrame } from './MediaFrame';
import { CraftLearningDetailView } from './learning/CraftLearningDetailView';
import { CraftMasterProfileView } from './learning/CraftMasterProfileView';

interface CraftLearningPageProps {
  items: CraftLearningItem[];
  activeSlug: string | null;
  activeTab?: LearningHubTab;
  activeMasterId?: string | null;
  stores: ArtisanStore[];
  products: Product[];
  favoriteIds: string[];
  followedStoreIds?: string[];
  learningProgress?: CustomerLearningProgress;
  customerName?: string;
  onSelectItem: (slug: string | null) => void;
  onSelectTab?: (tab: LearningHubTab) => void;
  onSelectMaster?: (masterId: string | null) => void;
  onOpenStore: (storeId: string) => void;
  onToggleFollowStore?: (storeId: string) => void;
  onSelectProduct: (product: Product) => void;
  onToggleFavorite: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onOpenStoriesHub: () => void;
  onOpenAccount?: () => void;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onStartLearning?: (itemId: string) => void;
  onToggleLearningStep?: (
    itemId: string,
    stepIndex: number,
    step: CraftLearningStep
  ) => void;
  onSetLastLearningSection?: (itemId: string, step: CraftLearningStep) => void;
  onToggleSaveLearning?: (itemId: string) => void;
  onToggleCompleteLearning?: (itemId: string) => void;
  onToggleEventInterest?: (eventId: string) => void;
  onNavigateHome: () => void;
}

const LEVELS: readonly CraftLearningLevel[] = [
  'Meraklı ve Acemi',
  'Çırak',
  'Kalfa',
  'Usta',
];

const ALL_FORMATS: readonly CraftLearningFormat[] = [
  'Usta Anlatımı',
  'Adım Adım Üretim Rehberi',
  'Teknik Gösterim',
  'Malzeme ve Araç Tanıtımı',
  'Kalfa ve Çırak Deneyimi',
  'Söyleşi',
  'Kısa Atölye Videosu',
];

type LearningSortBy = 'default' | 'duration-asc' | 'title-asc';

function parseDurationMinutes(duration: string): number {
  const match = duration.match(/\d+/);
  return match ? Number(match[0]) : 10;
}

function matchStoreForEvent(
  ev: SocialEvent,
  stores: ArtisanStore[]
): ArtisanStore | undefined {
  const hostLower = ev.host.toLocaleLowerCase('tr-TR');
  return stores.find(
    (s) =>
      hostLower.includes(s.artisanName.toLocaleLowerCase('tr-TR')) ||
      hostLower.includes(s.storeName.toLocaleLowerCase('tr-TR'))
  );
}

export const CraftLearningPage: React.FC<CraftLearningPageProps> = ({
  items,
  activeSlug,
  activeTab: controlledTab,
  activeMasterId: controlledMasterId,
  stores,
  products,
  favoriteIds,
  followedStoreIds = [],
  learningProgress: controlledProgress,
  customerName = 'Selin Arslan',
  onSelectItem,
  onSelectTab,
  onSelectMaster,
  onOpenStore,
  onToggleFollowStore,
  onSelectProduct,
  onToggleFavorite,
  onAddToCart,
  onOpenStoriesHub,
  onOpenAccount,
  isLoading = false,
  error = null,
  onRetry,
  onStartLearning,
  onToggleLearningStep,
  onSetLastLearningSection,
  onToggleSaveLearning,
  onToggleCompleteLearning,
  onToggleEventInterest,
  onNavigateHome,
}) => {
  const [localTab, setLocalTab] = useState<LearningHubTab>(
    controlledTab ?? 'rehberler'
  );
  const [localMasterId, setLocalMasterId] = useState<string | null>(
    controlledMasterId ?? null
  );
  const [localProgress, setLocalProgress] = useState<CustomerLearningProgress>(
    controlledProgress ?? INITIAL_CUSTOMER_LEARNING_PROGRESS
  );

  useEffect(() => {
    if (controlledTab !== undefined) {
      setLocalTab(controlledTab);
    }
  }, [controlledTab]);

  useEffect(() => {
    if (controlledMasterId !== undefined) {
      setLocalMasterId(controlledMasterId);
    }
  }, [controlledMasterId]);

  const activeTab = controlledTab ?? localTab;
  const activeMasterId = controlledMasterId ?? localMasterId;
  const learningProgress = controlledProgress ?? localProgress;

  const setActiveTab = (tab: LearningHubTab) => {
    setLocalTab(tab);
    setLocalMasterId(null);
    onSelectTab?.(tab);
  };

  const setActiveMaster = (masterId: string | null) => {
    setLocalMasterId(masterId);
    if (onSelectMaster) {
      onSelectMaster(masterId);
    } else if (masterId) {
      setLocalTab('ustalar');
    }
  };

  // Safe local progress fallbacks if parent doesn't supply handlers
  const handleStartLearning = (itemId: string) => {
    if (onStartLearning) {
      onStartLearning(itemId);
      return;
    }
    setLocalProgress((prev) =>
      prev.startedIds.includes(itemId)
        ? prev
        : { ...prev, startedIds: [...prev.startedIds, itemId] }
    );
  };

  const handleToggleStep = (
    itemId: string,
    stepIndex: number,
    step: CraftLearningStep
  ) => {
    if (onToggleLearningStep) {
      onToggleLearningStep(itemId, stepIndex, step);
      return;
    }
    const key = `${itemId}-step-${stepIndex}`;
    setLocalProgress((prev) => {
      const exists = prev.completedStepKeys.includes(key);
      const nextStepKeys = exists
        ? prev.completedStepKeys.filter((k) => k !== key)
        : [...prev.completedStepKeys, key];
      const nextStarted = prev.startedIds.includes(itemId)
        ? prev.startedIds
        : [...prev.startedIds, itemId];
      return {
        ...prev,
        startedIds: nextStarted,
        completedStepKeys: nextStepKeys,
        lastVisitedSections: {
          ...prev.lastVisitedSections,
          [itemId]: {
            stepNumber: step.stepNumber,
            stepTitle: step.title,
            updatedAt: 'Az önce',
          },
        },
      };
    });
  };

  const handleSetLastSection = (itemId: string, step: CraftLearningStep) => {
    if (onSetLastLearningSection) {
      onSetLastLearningSection(itemId, step);
      return;
    }
    setLocalProgress((prev) => ({
      ...prev,
      startedIds: prev.startedIds.includes(itemId)
        ? prev.startedIds
        : [...prev.startedIds, itemId],
      lastVisitedSections: {
        ...prev.lastVisitedSections,
        [itemId]: {
          stepNumber: step.stepNumber,
          stepTitle: step.title,
          updatedAt: 'Az önce',
        },
      },
    }));
  };

  const handleToggleSave = (itemId: string) => {
    if (onToggleSaveLearning) {
      onToggleSaveLearning(itemId);
      return;
    }
    setLocalProgress((prev) => ({
      ...prev,
      savedIds: prev.savedIds.includes(itemId)
        ? prev.savedIds.filter((id) => id !== itemId)
        : [...prev.savedIds, itemId],
    }));
  };

  const handleToggleComplete = (itemId: string) => {
    if (onToggleCompleteLearning) {
      onToggleCompleteLearning(itemId);
      return;
    }
    setLocalProgress((prev) => {
      const isDone = prev.completedIds.includes(itemId);
      return {
        ...prev,
        startedIds: prev.startedIds.includes(itemId)
          ? prev.startedIds
          : [...prev.startedIds, itemId],
        completedIds: isDone
          ? prev.completedIds.filter((id) => id !== itemId)
          : [...prev.completedIds, itemId],
      };
    });
  };

  const handleToggleEvent = (eventId: string) => {
    if (onToggleEventInterest) {
      onToggleEventInterest(eventId);
      return;
    }
    setLocalProgress((prev) => ({
      ...prev,
      interestedEventIds: prev.interestedEventIds.includes(eventId)
        ? prev.interestedEventIds.filter((id) => id !== eventId)
        : [...prev.interestedEventIds, eventId],
    }));
  };

  const handleToggleFollow = (storeId: string) => {
    onToggleFollowStore?.(storeId);
  };

  // Filter State for Guides Tab
  const [selectedLevel, setSelectedLevel] = useState<CraftLearningLevel | 'all'>(
    'all'
  );
  const [selectedFormat, setSelectedFormat] = useState<CraftLearningFormat | 'all'>(
    'all'
  );
  const [selectedCraftArea, setSelectedCraftArea] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<LearningSortBy>('default');
  const [eventTypeFilter, setEventTypeFilter] = useState<SocialEventType | 'all'>(
    'all'
  );

  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [collapsedSections, setCollapsedSections] = useState({
    level: false,
    format: false,
  });

  useEffect(() => {
    if (!mobileFilterOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileFilterOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileFilterOpen]);

  const activeItem = activeSlug
    ? items.find((i) => i.slug === activeSlug) ?? null
    : null;

  const activeMasterStore = activeMasterId
    ? stores.find((s) => s.id === activeMasterId || s.slug === activeMasterId) ??
      null
    : null;

  const availableFormats = useMemo(
    () => ALL_FORMATS.filter((fmt) => items.some((item) => item.format === fmt)),
    [items]
  );

  const craftAreasList = useMemo(() => {
    const base = [...CRAFT_LEARNING_CATEGORIES];
    const extras = items
      .map((i) => i.craftArea)
      .filter((area) => !base.includes(area as (typeof CRAFT_LEARNING_CATEGORIES)[number]));
    return Array.from(new Set([...base, ...extras]));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');

    const filtered = items.filter((item) => {
      if (selectedLevel !== 'all' && item.level !== selectedLevel) return false;
      if (selectedFormat !== 'all' && item.format !== selectedFormat) return false;
      if (selectedCraftArea !== 'all' && item.craftArea !== selectedCraftArea) {
        return false;
      }

      if (q) {
        const haystack = `${item.title} ${item.summary} ${item.masterName} ${item.craftArea} ${item.city} ${item.level} ${item.format} ${item.toolsAndMaterials.join(' ')}`.toLocaleLowerCase(
          'tr-TR'
        );
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    if (sortBy === 'duration-asc') {
      return [...filtered].sort(
        (a, b) => parseDurationMinutes(a.duration) - parseDurationMinutes(b.duration)
      );
    }
    if (sortBy === 'title-asc') {
      return [...filtered].sort((a, b) => a.title.localeCompare(b.title, 'tr-TR'));
    }
    return filtered;
  }, [items, selectedLevel, selectedFormat, selectedCraftArea, searchQuery, sortBy]);

  const activeFilterCount =
    (selectedLevel !== 'all' ? 1 : 0) +
    (selectedFormat !== 'all' ? 1 : 0) +
    (selectedCraftArea !== 'all' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const resetAllFilters = () => {
    setSelectedLevel('all');
    setSelectedFormat('all');
    setSelectedCraftArea('all');
    setSearchQuery('');
    setSortBy('default');
  };

  const toggleSection = (key: 'level' | 'format') => {
    setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // 1. GUIDE DETAIL VIEW (/ogrenme/:slug)
  if (activeItem) {
    const store = stores.find((s) => s.id === activeItem.storeId);
    const levelMeta = CRAFT_LEARNING_LEVEL_INFO.find(
      (l) => l.level === activeItem.level
    );
    const relatedProducts = activeItem.relatedProductIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p));

    const similarItems = items
      .filter((i) => i.id !== activeItem.id)
      .sort((a, b) => {
        const aScore =
          (a.craftArea === activeItem.craftArea ? 2 : 0) +
          (a.level === activeItem.level ? 1 : 0);
        const bScore =
          (b.craftArea === activeItem.craftArea ? 2 : 0) +
          (b.level === activeItem.level ? 1 : 0);
        return bScore - aScore;
      })
      .slice(0, 3);

    return (
      <CraftLearningDetailView
        item={activeItem}
        levelDescription={
          levelMeta?.description ??
          'ARASTA Atölyeler içeriği el emeği zanaat kültürünü yakından tanımanız için hazırlanmıştır.'
        }
        store={store}
        relatedProducts={relatedProducts}
        similarItems={similarItems}
        favoriteIds={favoriteIds}
        isFollowingStore={Boolean(store && followedStoreIds.includes(store.id))}
        learningProgress={learningProgress}
        onBackToList={() => onSelectItem(null)}
        onNavigateHome={onNavigateHome}
        onOpenMasterProfile={(storeId) => {
          onSelectItem(null);
          setActiveMaster(storeId);
        }}
        onOpenStore={onOpenStore}
        onToggleFollowStore={handleToggleFollow}
        onSelectProduct={onSelectProduct}
        onToggleFavorite={onToggleFavorite}
        onAddToCart={onAddToCart}
        onSelectItem={(slug) => onSelectItem(slug)}
        onStartLearning={handleStartLearning}
        onToggleStep={handleToggleStep}
        onSetLastSection={handleSetLastSection}
        onToggleSaveItem={handleToggleSave}
        onToggleCompleteItem={handleToggleComplete}
      />
    );
  }

  // 2. MASTER / INSTRUCTOR PROFILE VIEW (/ogrenme?sekme=ustalar&usta=...)
  if (activeMasterStore) {
    const masterItems = items.filter((i) => i.storeId === activeMasterStore.id);
    const storeProducts = products.filter(
      (p) =>
        p.storeId === activeMasterStore.id && p.listingStatus !== 'Taslak'
    );
    const storeEvents = SOCIAL_EVENTS.filter((ev) => {
      const matched = matchStoreForEvent(ev, stores);
      return matched?.id === activeMasterStore.id;
    });

    return (
      <CraftMasterProfileView
        store={activeMasterStore}
        masterItems={masterItems}
        storeProducts={storeProducts}
        storeEvents={storeEvents}
        favoriteIds={favoriteIds}
        isFollowing={followedStoreIds.includes(activeMasterStore.id)}
        learningProgress={learningProgress}
        onBackToMasters={() => {
          setActiveMaster(null);
          setActiveTab('ustalar');
        }}
        onSelectItem={(slug) => onSelectItem(slug)}
        onOpenStore={onOpenStore}
        onToggleFollowStore={handleToggleFollow}
        onSelectProduct={onSelectProduct}
        onToggleFavorite={onToggleFavorite}
        onAddToCart={onAddToCart}
        onOpenEventsTab={() => {
          setActiveMaster(null);
          setActiveTab('etkinlikler');
        }}
      />
    );
  }

  // Spotlights for Hub Header
  const featuredMaster =
    stores.find((s) => s.id === 'store-nallihan') ?? stores[0];
  const featuredGuide = items.find((i) => i.id === 'learn-1') ?? items[0];

  const filteredEvents =
    eventTypeFilter === 'all'
      ? SOCIAL_EVENTS
      : SOCIAL_EVENTS.filter((ev) => ev.type === eventTypeFilter);

  const startedItems = items.filter((i) =>
    learningProgress.startedIds.includes(i.id)
  );
  const completedItems = items.filter((i) =>
    learningProgress.completedIds.includes(i.id)
  );
  const savedItems = items.filter((i) => learningProgress.savedIds.includes(i.id));
  const interestedEvents = SOCIAL_EVENTS.filter((ev) =>
    learningProgress.interestedEventIds.includes(ev.id)
  );

  const scrollToExplore = () => {
    const el = document.getElementById('atolyeler-kesif');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const filterPanelBody = (
    <div className="space-y-4">
      {/* 1. Search */}
      <div>
        <label
          htmlFor="learning-sidebar-search"
          className="block text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold mb-1.5"
        >
          Teknik veya Usta Ara
        </label>
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--theme-accent)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="learning-sidebar-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Teknik, usta veya malzeme..."
            className="w-full pl-9 pr-8 py-1.5 min-h-[38px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)] placeholder:text-[var(--theme-text-muted)]/70 focus:outline-none focus:border-[var(--theme-accent)]"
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

      {/* 2. Eğitim Seviyesi (4 Levels) */}
      <div className="pt-3 border-t border-[var(--theme-border)]">
        <button
          type="button"
          onClick={() => toggleSection('level')}
          aria-expanded={!collapsedSections.level}
          className="w-full flex items-center justify-between gap-2 py-0.5 text-left"
        >
          <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
            Eğitim Seviyesi
            {selectedLevel !== 'all' && (
              <span className="ml-1.5 text-[var(--theme-text)] tabular-nums">
                (1)
              </span>
            )}
          </span>
          {collapsedSections.level ? (
            <ChevronDown className="w-4 h-4 text-[var(--theme-text-muted)] shrink-0" />
          ) : (
            <ChevronUp className="w-4 h-4 text-[var(--theme-text-muted)] shrink-0" />
          )}
        </button>

        {!collapsedSections.level && (
          <div className="mt-2 space-y-1">
            <button
              type="button"
              onClick={() => setSelectedLevel('all')}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 min-h-[34px] rounded-[8px] text-xs font-medium transition-colors text-left ${
                selectedLevel === 'all'
                  ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                  : 'text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface)] hover:text-[var(--theme-text)]'
              }`}
            >
              <span>Tüm Seviyeler</span>
              <span className="tabular-nums text-[11px] opacity-80">
                {items.length}
              </span>
            </button>
            {LEVELS.map((lvl) => {
              const count = items.filter((item) => item.level === lvl).length;
              const active = selectedLevel === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelectedLevel(lvl)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 min-h-[34px] rounded-[8px] text-xs font-medium transition-colors text-left ${
                    active
                      ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                      : 'text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface)] hover:text-[var(--theme-text)]'
                  }`}
                >
                  <span>{lvl}</span>
                  <span className="tabular-nums text-[11px] opacity-80">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. İçerik Türü */}
      <div className="pt-3 border-t border-[var(--theme-border)]">
        <button
          type="button"
          onClick={() => toggleSection('format')}
          aria-expanded={!collapsedSections.format}
          className="w-full flex items-center justify-between gap-2 py-0.5 text-left"
        >
          <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
            İçerik Türü
            {selectedFormat !== 'all' && (
              <span className="ml-1.5 text-[var(--theme-text)] tabular-nums">
                (1)
              </span>
            )}
          </span>
          {collapsedSections.format ? (
            <ChevronDown className="w-4 h-4 text-[var(--theme-text-muted)] shrink-0" />
          ) : (
            <ChevronUp className="w-4 h-4 text-[var(--theme-text-muted)] shrink-0" />
          )}
        </button>

        {!collapsedSections.format && (
          <div className="mt-2 space-y-1">
            <button
              type="button"
              onClick={() => setSelectedFormat('all')}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 min-h-[34px] rounded-[8px] text-xs font-medium transition-colors text-left ${
                selectedFormat === 'all'
                  ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                  : 'text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface)] hover:text-[var(--theme-text)]'
              }`}
            >
              <span>Tüm İçerikler</span>
              <span className="tabular-nums text-[11px] opacity-80">
                {items.length}
              </span>
            </button>
            {availableFormats.map((fmt) => {
              const count = items.filter((item) => item.format === fmt).length;
              const active = selectedFormat === fmt;
              return (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setSelectedFormat(fmt)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 min-h-[34px] rounded-[8px] text-xs font-medium transition-colors text-left ${
                    active
                      ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                      : 'text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface)] hover:text-[var(--theme-text)]'
                  }`}
                >
                  <span className="pr-2 leading-snug">{fmt}</span>
                  <span className="tabular-nums text-[11px] opacity-80 shrink-0">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. Zanaat ve Teknik Kategorisi */}
      <div className="pt-3 border-t border-[var(--theme-border)]">
        <label
          htmlFor="learning-craft-area"
          className="block text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold mb-1.5"
        >
          Zanaat Kategorisi
        </label>
        <select
          id="learning-craft-area"
          value={selectedCraftArea}
          onChange={(e) => setSelectedCraftArea(e.target.value)}
          className="w-full px-3 py-1.5 min-h-[38px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs font-medium text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)]"
        >
          <option value="all">Tüm Zanaat Kategorileri ({items.length})</option>
          {craftAreasList.map((area) => {
            const count = items.filter((i) => i.craftArea === area).length;
            return (
              <option key={area} value={area}>
                {area} ({count})
              </option>
            );
          })}
        </select>
      </div>
    </div>
  );

  // 3. MAIN HUB VIEW (/ogrenme)
  if (items.length === 0 && (isLoading || error)) {
    return (
      <div className="bg-[var(--theme-background)] min-h-screen py-12 px-4 sm:px-6 lg:px-10">
        <div className="max-w-3xl mx-auto bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-[8px] p-6 space-y-3 text-center">
          <p className="text-sm font-bold text-[var(--theme-text)]">
            {isLoading ? 'Atölye ve öğrenme rehberleri yükleniyor...' : 'Atölye içerikleri yüklenemedi'}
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
      {/* Opening Showcase: ARASTA Atölyeler + Featured Master + Featured Technique */}
      <section className="border-b border-[var(--theme-border)] bg-[var(--theme-surface)]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-12 space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] min-h-[36px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>ARASTA Ana Sayfaya Dön</span>
            </button>

            <button
              type="button"
              onClick={onOpenStoriesHub}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--theme-accent)] hover:underline min-h-[36px]"
            >
              <span>ARASTA Dergi Hikâyeleri</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Intro & CTA */}
            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Ustalık ve Üretim Kültürü</span>
              </p>

              <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[var(--theme-text)] leading-[1.08]">
                ARASTA Atölyeler
              </h1>

              <p className="text-sm sm:text-base text-[var(--theme-text-muted)] leading-relaxed max-w-xl">
                Ustaların tezgâh başındaki bilgi birikimini paylaştığı, ziyaretçilerin el sanatlarının inceliklerini keşfettiği ve üretici mağazalarıyla buluştuğu açık öğrenme alanı.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={scrollToExplore}
                  className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
                >
                  <span>Atölyeleri Keşfet</span>
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('ustalar')}
                  className="inline-flex items-center gap-2 px-4 py-3 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs sm:text-sm font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)] transition-colors"
                >
                  <Users className="w-4 h-4 text-[var(--theme-accent)]" />
                  <span>Ustalarımız ({stores.length})</span>
                </button>
              </div>

              <div className="pt-4 border-t border-[var(--theme-border)] flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[var(--theme-text-muted)]">
                <span>
                  <strong className="text-[var(--theme-text)] tabular-nums">
                    {items.length}
                  </strong>{' '}
                  Atölye Rehberi
                </span>
                <span>·</span>
                <span>
                  <strong className="text-[var(--theme-text)] tabular-nums">
                    {stores.length}
                  </strong>{' '}
                  Bağımsız Usta Atölyesi
                </span>
                <span>·</span>
                <span>
                  <strong className="text-[var(--theme-text)] tabular-nums">
                    {SOCIAL_EVENTS.length}
                  </strong>{' '}
                  Etkinlik Duyurusu
                </span>
              </div>
            </div>

            {/* Right Dual Spotlights: Featured Master + Featured Technique */}
            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {featuredMaster && (
                <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="aspect-[16/10] bg-[var(--theme-surface-muted)] overflow-hidden">
                      <MediaFrame
                        src={featuredMaster.profileImage || featuredMaster.coverImage}
                        alt={featuredMaster.artisanName}
                        className="w-full h-full"
                      />
                    </div>
                    <div className="p-4 space-y-1.5">
                      <p className="text-[11px] uppercase tracking-[0.12em] text-[var(--theme-accent)] font-semibold">
                        Öne Çıkan Usta &amp; Atölye
                      </p>
                      <h2 className="text-base font-bold text-[var(--theme-text)] leading-snug">
                        {featuredMaster.artisanName} · {featuredMaster.storeName}
                      </h2>
                      <p className="text-xs text-[var(--theme-text-muted)] line-clamp-2">
                        {featuredMaster.specialty} ({featuredMaster.city})
                      </p>
                    </div>
                  </div>
                  <div className="px-4 pb-4 pt-2 border-t border-[var(--theme-border)] flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setActiveMaster(featuredMaster.id)}
                      className="font-semibold text-[var(--theme-accent)] hover:underline"
                    >
                      Usta Profili →
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenStore(featuredMaster.id)}
                      className="font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)]"
                    >
                      Mağaza
                    </button>
                  </div>
                </div>
              )}

              {featuredGuide && (
                <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="aspect-[16/10] bg-[var(--theme-surface-muted)] overflow-hidden">
                      <MediaFrame
                        src={featuredGuide.coverImage}
                        alt={featuredGuide.title}
                        className="w-full h-full"
                      />
                    </div>
                    <div className="p-4 space-y-1.5">
                      <p className="text-[11px] uppercase tracking-[0.12em] text-[var(--theme-accent)] font-semibold">
                        Öne Çıkan Teknik · {featuredGuide.level}
                      </p>
                      <h2 className="text-base font-bold text-[var(--theme-text)] leading-snug line-clamp-2">
                        {featuredGuide.title}
                      </h2>
                      <p className="text-xs text-[var(--theme-text-muted)] line-clamp-2">
                        {featuredGuide.craftArea} · {featuredGuide.duration}
                      </p>
                    </div>
                  </div>
                  <div className="px-4 pb-4 pt-2 border-t border-[var(--theme-border)] flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => onSelectItem(featuredGuide.slug)}
                      className="font-semibold text-[var(--theme-primary)] hover:underline"
                    >
                      Rehberi Başlat →
                    </button>
                    <span className="text-[var(--theme-text-muted)] truncate">
                      {featuredGuide.masterName}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 4 Sub-Navigation Tabs */}
          <nav
            id="atolyeler-kesif"
            aria-label="ARASTA Atölyeler sekmeleri"
            className="pt-4 border-t border-[var(--theme-border)] flex flex-wrap items-center gap-2 scroll-mt-24"
          >
            {[
              {
                key: 'rehberler' as LearningHubTab,
                label: `Rehberler & Teknikler (${items.length})`,
              },
              {
                key: 'ustalar' as LearningHubTab,
                label: `Ustalar & Eğitmenler (${stores.length})`,
              },
              {
                key: 'etkinlikler' as LearningHubTab,
                label: `Atölye Etkinlikleri (${SOCIAL_EVENTS.length})`,
              },
              {
                key: 'ilerlemem' as LearningHubTab,
                label: `Öğrenme İlerlemem (${learningProgress.startedIds.length + learningProgress.savedIds.length})`,
              },
            ].map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-4 py-2.5 min-h-[42px] rounded-[8px] text-xs sm:text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                      : 'bg-[var(--theme-background)] text-[var(--theme-text-muted)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] hover:text-[var(--theme-text)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </section>

      {/* TAB 1: REHBERLER & TEKNİKLER */}
      {activeTab === 'rehberler' && (
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 lg:py-10 space-y-8">
          {/* 4-Level Explanation Cards */}
          <section aria-label="Eğitim seviyeleri" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {CRAFT_LEARNING_LEVEL_INFO.map((lvl) => {
              const count = items.filter((i) => i.level === lvl.level).length;
              const isSelected = selectedLevel === lvl.level;
              return (
                <button
                  key={lvl.level}
                  type="button"
                  onClick={() =>
                    setSelectedLevel(isSelected ? 'all' : lvl.level)
                  }
                  aria-pressed={isSelected}
                  className={`text-left rounded-[8px] border p-4 transition-colors flex flex-col justify-between gap-2 ${
                    isSelected
                      ? 'border-[var(--theme-primary)] bg-[var(--theme-surface)] ring-1 ring-[var(--theme-primary)]'
                      : 'border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[var(--theme-accent)]">
                        {lvl.shortTag}
                      </span>
                      <span className="text-xs font-bold text-[var(--theme-text)] tabular-nums">
                        {count} içerik
                      </span>
                    </div>
                    <h2 className="text-base font-bold text-[var(--theme-text)] mt-1">
                      {lvl.level}
                    </h2>
                  </div>
                  <p className="text-xs text-[var(--theme-text-muted)] leading-relaxed">
                    {lvl.description}
                  </p>
                </button>
              );
            })}
          </section>

          {/* 8 Craft Categories Horizontal Strip */}
          <section aria-label="Zanaat ve teknik kategorileri" className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                Zanaat ve Teknik Alanları ({craftAreasList.length})
              </p>
              {selectedCraftArea !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedCraftArea('all')}
                  className="text-xs font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] underline underline-offset-4"
                >
                  Tüm Alanları Göster
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCraftArea('all')}
                className={`px-3 py-2 min-h-[38px] rounded-[8px] text-xs font-semibold border transition-colors ${
                  selectedCraftArea === 'all'
                    ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)] border-[var(--theme-primary)]'
                    : 'bg-[var(--theme-surface)] text-[var(--theme-text)] border-[var(--theme-border)] hover:border-[var(--theme-accent)]'
                }`}
              >
                Tümü ({items.length})
              </button>
              {craftAreasList.map((area) => {
                const count = items.filter((i) => i.craftArea === area).length;
                const active = selectedCraftArea === area;
                return (
                  <button
                    key={area}
                    type="button"
                    onClick={() => setSelectedCraftArea(active ? 'all' : area)}
                    className={`px-3 py-2 min-h-[38px] rounded-[8px] text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)] border-[var(--theme-primary)]'
                        : 'bg-[var(--theme-surface)] text-[var(--theme-text-muted)] border-[var(--theme-border)] hover:border-[var(--theme-accent)] hover:text-[var(--theme-text)]'
                    }`}
                  >
                    {area} ({count})
                  </button>
                );
              })}
            </div>
          </section>

          {/* Mobile Filter Toolbar */}
          <div className="lg:hidden flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[var(--theme-accent)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Teknik, usta veya zanaat ara..."
                aria-label="Rehber ara"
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

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Filter Sidebar */}
            <aside
              aria-label="Atölye filtreleri"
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

            {/* Right Guides Grid */}
            <div className="lg:col-span-9 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--theme-border)]">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--theme-text-muted)]">
                  <span className="font-semibold text-[var(--theme-text)] tabular-nums">
                    {filteredItems.length} rehber listeleniyor
                  </span>

                  {selectedLevel !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setSelectedLevel('all')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-[11px] font-medium"
                    >
                      <span>Seviye: {selectedLevel}</span>
                      <X className="w-3 h-3" />
                    </button>
                  )}

                  {selectedFormat !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setSelectedFormat('all')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-[11px] font-medium"
                    >
                      <span>{selectedFormat}</span>
                      <X className="w-3 h-3" />
                    </button>
                  )}

                  {selectedCraftArea !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setSelectedCraftArea('all')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[var(--theme-secondary)] text-[var(--theme-on-secondary)] text-[11px] font-medium"
                    >
                      <span>{selectedCraftArea}</span>
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="text-xs font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] underline underline-offset-4"
                    >
                      Temizle
                    </button>
                  )}

                  <div className="inline-flex items-center gap-2 px-3 py-1.5 min-h-[38px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                    <ArrowUpDown className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as LearningSortBy)}
                      aria-label="Rehber sıralaması"
                      className="bg-transparent text-xs font-semibold text-[var(--theme-text)] focus:outline-none"
                    >
                      <option value="default">Editör Sırası</option>
                      <option value="duration-asc">En Kısa Süre</option>
                      <option value="title-asc">Başlığa Göre (A–Z)</option>
                    </select>
                  </div>
                </div>
              </div>

              {filteredItems.length === 0 ? (
                <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] py-14 px-6 text-center">
                  <p className="text-xl font-bold text-[var(--theme-text)]">
                    Seçili filtrelere uygun atölye içeriği bulunamadı.
                  </p>
                  <p className="text-sm text-[var(--theme-text-muted)] mt-1.5">
                    Filtreleri sıfırlayarak tüm usta anlatımlarına ve rehberlere dönebilirsiniz.
                  </p>
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="mt-5 px-5 py-2.5 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
                  >
                    Tüm İçerikleri Göster
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {filteredItems.map((item) => {
                    const isSaved = learningProgress.savedIds.includes(item.id);
                    const isCompleted = learningProgress.completedIds.includes(item.id);
                    const isStarted = learningProgress.startedIds.includes(item.id);

                    return (
                      <article
                        key={item.id}
                        className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between group"
                      >
                        <div>
                          <div className="relative aspect-[16/10] overflow-hidden bg-[var(--theme-surface-muted)]">
                            <a
                              href={`/ogrenme/${item.slug}`}
                              onClick={(e) => {
                                e.preventDefault();
                                onSelectItem(item.slug);
                              }}
                              className="block w-full h-full"
                            >
                              <MediaFrame
                                src={item.coverImage}
                                alt={item.title}
                                className="w-full h-full"
                                imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                              />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleToggleSave(item.id)}
                              aria-label={
                                isSaved
                                  ? `${item.title} kaydını kaldır`
                                  : `${item.title} rehberini kaydet`
                              }
                              aria-pressed={isSaved}
                              className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-[8px] border flex items-center justify-center transition-colors ${
                                isSaved
                                  ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                                  : 'bg-[var(--theme-surface)]/95 border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]'
                              }`}
                            >
                              <Bookmark
                                className="w-4 h-4"
                                fill={isSaved ? 'currentColor' : 'none'}
                              />
                            </button>
                          </div>

                          <div className="p-5 sm:p-6">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--theme-accent)] font-semibold">
                              <span>
                                {item.level} · {item.format}
                              </span>
                              {isCompleted ? (
                                <span className="text-[var(--theme-primary)] inline-flex items-center gap-1">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Tamamlandı</span>
                                </span>
                              ) : isStarted ? (
                                <span className="text-[var(--theme-accent)]">
                                  Devam Ediyor
                                </span>
                              ) : null}
                            </div>

                            <a
                              href={`/ogrenme/${item.slug}`}
                              onClick={(e) => {
                                e.preventDefault();
                                onSelectItem(item.slug);
                              }}
                              className="block mt-2"
                            >
                              <h2 className="text-lg sm:text-xl font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors leading-snug">
                                {item.title}
                              </h2>
                            </a>

                            <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-2 leading-relaxed line-clamp-3">
                              {item.summary}
                            </p>
                          </div>
                        </div>

                        <div className="px-5 sm:px-6 pb-5 pt-3.5 border-t border-[var(--theme-border)] flex items-center justify-between gap-3 text-xs">
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setActiveMaster(item.storeId)}
                              className="font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] truncate block text-left"
                            >
                              {item.masterName} · {item.city}
                            </button>
                            <p className="text-[var(--theme-text-muted)] tabular-nums">
                              {item.craftArea} · {item.duration}
                            </p>
                          </div>
                          <a
                            href={`/ogrenme/${item.slug}`}
                            onClick={(e) => {
                              e.preventDefault();
                              onSelectItem(item.slug);
                            }}
                            className="inline-flex items-center gap-1 font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] shrink-0 min-h-[36px]"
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
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: USTALAR & EĞİTMENLER */}
      {activeTab === 'ustalar' && (
        <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[var(--theme-border)]">
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                Ustalar &amp; Eğitmenler
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[var(--theme-text)] mt-1">
                Bilgisini Paylaşan Bağımsız Zanaatkârlar
              </h2>
              <p className="text-sm text-[var(--theme-text-muted)] mt-1 max-w-2xl">
                ARASTA’daki her eğitmen aynı zamanda kendi ürünlerini üreten bağımsız bir atölye sahibidir. Profillerini inceleyebilir, rehberlerine ulaşabilir veya mağazalarını takip edebilirsiniz.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {stores.map((store) => {
              const masterGuidesCount = items.filter(
                (i) => i.storeId === store.id
              ).length;
              const isFollowing = followedStoreIds.includes(store.id);
              const expertise =
                store.expertiseAreas && store.expertiseAreas.length > 0
                  ? store.expertiseAreas.slice(0, 3).join(' · ')
                  : store.specialty;

              return (
                <article
                  key={store.id}
                  className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[16/10] bg-[var(--theme-surface-muted)] overflow-hidden">
                      <MediaFrame
                        src={store.profileImage || store.coverImage}
                        alt={store.artisanName}
                        className="w-full h-full"
                      />
                    </div>
                    <div className="p-5 sm:p-6 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs text-[var(--theme-accent)] font-semibold">
                        <span>{store.city}</span>
                        <span className="tabular-nums">
                          {store.yearsOfCraft} Yıl · {masterGuidesCount} Rehber
                        </span>
                      </div>
                      <h3 className="text-xl font-bold text-[var(--theme-text)]">
                        {store.artisanName}
                      </h3>
                      <p className="text-xs font-semibold text-[var(--theme-text-muted)]">
                        {store.storeName} · {store.title}
                      </p>
                      <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] line-clamp-2 leading-relaxed">
                        {store.shortDescription}
                      </p>
                      <p className="text-xs text-[var(--theme-text)] pt-1">
                        <strong className="text-[var(--theme-accent)]">
                          Uzmanlık:
                        </strong>{' '}
                        {expertise}
                      </p>
                    </div>
                  </div>

                  <div className="px-5 sm:px-6 pb-5 pt-4 border-t border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveMaster(store.id)}
                        className="px-3.5 py-2 min-h-[38px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
                      >
                        Usta Profili
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenStore(store.id)}
                        className="inline-flex items-center gap-1 px-3 py-2 min-h-[38px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)]"
                      >
                        <Store className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                        <span>Mağaza</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleFollow(store.id)}
                      aria-pressed={isFollowing}
                      className={`inline-flex items-center gap-1 px-3 py-2 min-h-[38px] rounded-[8px] border font-semibold transition-colors ${
                        isFollowing
                          ? 'border-[var(--theme-accent)] text-[var(--theme-accent)] bg-[var(--theme-accent-soft)]/35'
                          : 'border-[var(--theme-border)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                      }`}
                    >
                      {isFollowing ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Takip Ediliyor</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Takip Et</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 3: ATÖLYE ETKİNLİKLERİ (Honest Demo Calendar) */}
      {activeTab === 'etkinlikler' && (
        <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 space-y-6">
          <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-4 sm:p-5 flex items-start gap-3">
            <Info className="w-4 h-4 text-[var(--theme-accent)] shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] leading-relaxed">
              <strong className="text-[var(--theme-text)]">
                Etkinlik Takvimi (Demo Önizleme):
              </strong>{' '}
              Burada listelenen buluşmalar atölye takvimi örneğidir; gerçek kontenjan rezervasyonu, bilet kesimi veya ödeme tahsilatı yapılmaz. İlgilendiğiniz buluşmaları yerel takip listenize ekleyebilirsiniz.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-[var(--theme-text)]">
                Canlı ve Fiziksel Atölye Takvimi
              </h2>
              <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-0.5">
                {filteredEvents.length} etkinlik planı görüntüleniyor
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[
                { key: 'all', label: 'Tümü' },
                { key: 'atolye', label: 'Atölyeler' },
                { key: 'soylesi', label: 'Söyleşiler' },
                { key: 'etkinlik', label: 'Etkinlikler' },
                { key: 'topluluk', label: 'Topluluk' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() =>
                    setEventTypeFilter(t.key as SocialEventType | 'all')
                  }
                  className={`px-3.5 py-2 min-h-[38px] rounded-[8px] text-xs font-semibold transition-colors ${
                    eventTypeFilter === t.key
                      ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                      : 'bg-[var(--theme-surface)] text-[var(--theme-text-muted)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredEvents.map((ev) => {
              const isInterested = learningProgress.interestedEventIds.includes(
                ev.id
              );
              const matchedStore = matchStoreForEvent(ev, stores);
              return (
                <article
                  key={ev.id}
                  className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--theme-accent)]">
                      <span>{ev.typeLabel}</span>
                      <span>{ev.priceLabel}</span>
                    </div>
                    <h3 className="text-xl font-bold text-[var(--theme-text)] leading-snug">
                      {ev.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--theme-text-muted)] font-medium">
                      <span>{ev.host}</span>
                      {matchedStore && (
                        <>
                          <span>·</span>
                          <button
                            type="button"
                            onClick={() => setActiveMaster(matchedStore.id)}
                            className="text-[var(--theme-accent)] font-semibold hover:underline"
                          >
                            Usta Profilini Gör
                          </button>
                        </>
                      )}
                    </div>
                    <p className="text-sm text-[var(--theme-text-muted)] leading-relaxed">
                      {ev.summary}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[var(--theme-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 text-xs text-[var(--theme-text-muted)]">
                      <p className="inline-flex items-center gap-1.5 mr-3">
                        <Calendar className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                        <span>{ev.date}</span>
                      </p>
                      <p className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                        <span className="tabular-nums">{ev.time}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0" />
                        <span>
                          {ev.location} · {ev.capacity}
                        </span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleEvent(ev.id)}
                      aria-pressed={isInterested}
                      className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[40px] rounded-[8px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        isInterested
                          ? 'bg-[var(--theme-secondary)] text-[var(--theme-on-secondary)]'
                          : 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)] hover:bg-[var(--theme-primary-hover)]'
                      }`}
                    >
                      {isInterested && <Check className="w-3.5 h-3.5" />}
                      <span>
                        {isInterested
                          ? 'Takip Listemde (Demo)'
                          : 'Takip Listeme Ekle (Demo)'}
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 4: ÖĞRENME İLERLEMEM (Account-Synced, No Certificates) */}
      {activeTab === 'ilerlemem' && (
        <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 space-y-8">
          <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold inline-flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5" />
                <span>{customerName} · Hesabım ile Senkronize</span>
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[var(--theme-text)] mt-1">
                Kişisel Zanaat Öğrenme Takibim
              </h2>
              <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1 max-w-2xl leading-relaxed">
                Başladığınız rehberler, kaldığınız bölümler ve daha sonra okumak üzere kaydettiğiniz teknikler tarayıcı hesabınızda saklanır ve Hesabım ekranınızla eşitlenir.
              </p>
            </div>
            {onOpenAccount && (
              <button
                type="button"
                onClick={onOpenAccount}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)] shrink-0 self-start md:self-auto"
              >
                <span>Hesabım Merkezine Git</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Summary Numbers */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Başladığım Rehberler', val: startedItems.length },
              { label: 'Tamamladığım Rehberler', val: completedItems.length },
              { label: 'Kaydettiğim Teknikler', val: savedItems.length },
              {
                label: 'Takip Listemdeki Etkinlikler',
                val: interestedEvents.length,
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5"
              >
                <span className="font-editorial text-3xl font-semibold text-[var(--theme-text)] tabular-nums block leading-none">
                  {stat.val}
                </span>
                <span className="text-xs text-[var(--theme-text-muted)] block mt-2">
                  {stat.label}
                </span>
              </div>
            ))}
          </div>

          {/* Started & Last Visited Sections */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-4">
              <h3 className="text-lg font-bold text-[var(--theme-text)] border-b border-[var(--theme-border)] pb-3">
                Başladıklarım ve Son Kaldığım Bölümler
              </h3>
              {startedItems.length === 0 ? (
                <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] py-4">
                  Henüz başladığınız bir rehber yok. Rehberler sekmesinden ilginizi çeken tekniği açabilirsiniz.
                </p>
              ) : (
                <div className="space-y-3">
                  {startedItems.map((item) => {
                    const bookmark =
                      learningProgress.lastVisitedSections[item.id];
                    const doneSteps = item.steps.filter((_, idx) =>
                      learningProgress.completedStepKeys.includes(
                        `${item.id}-step-${idx}`
                      )
                    ).length;
                    const isDone = learningProgress.completedIds.includes(
                      item.id
                    );
                    return (
                      <div
                        key={item.id}
                        className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <p className="text-xs font-semibold text-[var(--theme-accent)]">
                            {item.craftArea} · {doneSteps}/{item.steps.length} adım
                            {isDone ? ' · Tamamlandı' : ''}
                          </p>
                          <h4 className="text-sm font-bold text-[var(--theme-text)] truncate">
                            {item.title}
                          </h4>
                          {bookmark && (
                            <p className="text-xs text-[var(--theme-text-muted)]">
                              Son bölüm: Adım {bookmark.stepNumber} —{' '}
                              {bookmark.stepTitle}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectItem(item.slug)}
                          className="px-3.5 py-2 min-h-[38px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold shrink-0"
                        >
                          Devam Et →
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-4">
              <h3 className="text-lg font-bold text-[var(--theme-text)] border-b border-[var(--theme-border)] pb-3">
                Kaydettiğim Rehberler ({savedItems.length})
              </h3>
              {savedItems.length === 0 ? (
                <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] py-4">
                  Henüz kaydettiğiniz bir teknik yok. Rehber kartlarındaki yer imi simgesiyle okuma listenizi oluşturabilirsiniz.
                </p>
              ) : (
                <div className="space-y-3">
                  {savedItems.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-xs font-semibold text-[var(--theme-accent)]">
                          {item.level} · {item.masterName}
                        </p>
                        <h4 className="text-sm font-bold text-[var(--theme-text)] truncate">
                          {item.title}
                        </h4>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onSelectItem(item.slug)}
                          className="px-3.5 py-2 min-h-[38px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)]"
                        >
                          Aç
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSave(item.id)}
                          aria-label={`${item.title} kaydını çıkar`}
                          className="p-2 min-h-[38px] rounded-[8px] border border-[var(--theme-border)] text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)]"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {interestedEvents.length > 0 && (
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-3">
              <h3 className="text-lg font-bold text-[var(--theme-text)]">
                Takip Listemdeki Atölye Buluşmaları (Demo)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {interestedEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--theme-accent)]">
                        {ev.date} · {ev.time}
                      </p>
                      <p className="text-sm font-bold text-[var(--theme-text)] truncate mt-0.5">
                        {ev.title}
                      </p>
                      <p className="text-xs text-[var(--theme-text-muted)] truncate">
                        {ev.location}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleEvent(ev.id)}
                      className="px-3 py-1.5 rounded-[8px] border border-[var(--theme-border)] text-xs font-semibold text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] shrink-0"
                    >
                      Listeden Çıkar
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex justify-end lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="ARASTA Atölyeler Filtreleri"
          onClick={() => setMobileFilterOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-[var(--theme-surface)] h-full border-l border-[var(--theme-border)] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[var(--theme-border)] flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-[var(--theme-text)]">
                  Rehber Filtreleri
                </h3>
                <p className="text-xs text-[var(--theme-text-muted)] tabular-nums">
                  {filteredItems.length} eşleşen rehber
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
                Sonuçları Gör ({filteredItems.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
