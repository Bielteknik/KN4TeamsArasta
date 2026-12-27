import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Calendar,
  Clock,
  MapPin,
  Check,
  Store,
} from 'lucide-react';
import { SOCIAL_EVENTS } from '../data/mallData';
import { CRAFT_LEARNING_ITEMS, EDITORIAL_STORIES } from '../data/editorialData';
import {
  ArtisanStore,
  CraftLearningItem,
  EditorialStory,
  Product,
  SocialEventType,
} from '../types/mall';
import { MediaFrame } from './MediaFrame';

interface StoriesAndSocialSectionProps {
  stores: ArtisanStore[];
  products: Product[];
  stories?: EditorialStory[];
  learningItems?: CraftLearningItem[];
  interestedEventIds?: string[];
  onToggleEventInterest?: (eventId: string) => void;
  onOpenStory: (slug: string) => void;
  onOpenStoriesHub: (category?: string) => void;
  onOpenLearningHub: (slug?: string, tab?: 'rehberler' | 'ustalar' | 'etkinlikler' | 'ilerlemem') => void;
  onOpenStore: (storeId: string) => void;
  onSelectProduct: (product: Product) => void;
  onNavigateSection: (sectionId: string) => void;
  onOpenVendorPanel?: () => void;
  onOpenAdminCenter?: () => void;
}

export const StoriesAndSocialSection: React.FC<StoriesAndSocialSectionProps> = ({
  stores,
  products,
  stories,
  learningItems,
  interestedEventIds: controlledInterestedIds,
  onToggleEventInterest,
  onOpenStory,
  onOpenStoriesHub,
  onOpenLearningHub,
  onNavigateSection,
  onOpenVendorPanel,
  onOpenAdminCenter,
}) => {
  const [socialFilter, setSocialFilter] = useState<SocialEventType | 'all'>('all');
  const [localInterestedEventIds, setLocalInterestedEventIds] = useState<string[]>([]);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterDone, setNewsletterDone] = useState(false);

  const activeInterestedIds = controlledInterestedIds ?? localInterestedEventIds;

  const activeStories = stories && stories.length > 0 ? stories : EDITORIAL_STORIES;
  const activeLearningItems =
    learningItems && learningItems.length > 0 ? learningItems : CRAFT_LEARNING_ITEMS;

  const [leadStory, ...restStories] = activeStories;
  const secondaryStories = restStories.slice(0, 3);
  const previewLearningItems = activeLearningItems.slice(0, 3);

  const filteredEvents =
    socialFilter === 'all'
      ? SOCIAL_EVENTS
      : SOCIAL_EVENTS.filter((e) => e.type === socialFilter);

  const toggleEventFollow = (eventId: string) => {
    if (onToggleEventInterest) {
      onToggleEventInterest(eventId);
      return;
    }
    setLocalInterestedEventIds((prev) =>
      prev.includes(eventId)
        ? prev.filter((id) => id !== eventId)
        : [...prev, eventId]
    );
  };

  const handleNewsletter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterDone(true);
    setNewsletterEmail('');
  };

  return (
    <>
      {/* 8. ARASTA DERGİ — İKİNCİL EDİTORYAL KEŞİF */}
      <section
        id="hikayeler"
        className="py-10 lg:py-14 border-b border-[var(--theme-border)]"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 pb-5 border-b border-[var(--theme-border)]">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
                ARASTA Dergi · Atölye Hikâyeleri
              </p>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[var(--theme-text)] mt-1.5">
                Ürünlerin Arkasındaki Hikâyeler
              </h2>
              <p className="text-sm text-[var(--theme-text-muted)] max-w-xl leading-relaxed mt-1.5">
                Satın aldığınız her el emeği parçanın doğduğu tezgâhı, ustasının emeğini ve Anadolu zanaat kültürünü tam sayfa dosyalarla keşfedin.
              </p>
            </div>
            <a
              href="/hikayeler"
              onClick={(e) => {
                e.preventDefault();
                onOpenStoriesHub();
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs sm:text-sm font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)] transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
            >
              <span>ARASTA Dergi&apos;yi Keşfet ({EDITORIAL_STORIES.length})</span>
              <ArrowUpRight className="w-4 h-4" />
            </a>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
            {/* Lead Magazine Story */}
            <article className="lg:col-span-6 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between group">
              <div>
                <a
                  href={`/hikayeler/${leadStory.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenStory(leadStory.slug);
                  }}
                  className="block aspect-[16/10] overflow-hidden bg-[var(--theme-surface-muted)]"
                >
                  <MediaFrame
                    src={leadStory.image}
                    alt={leadStory.title}
                    className="w-full h-full"
                    imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                  />
                </a>
                <div className="p-6 sm:p-7">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--theme-accent)] font-semibold">
                    <span>{leadStory.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{leadStory.readTime}</span>
                    <span aria-hidden="true">·</span>
                    <span>{leadStory.date}</span>
                  </div>
                  <a
                    href={`/hikayeler/${leadStory.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenStory(leadStory.slug);
                    }}
                    className="block mt-2"
                  >
                    <h3 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors leading-snug">
                      {leadStory.title}
                    </h3>
                  </a>
                  <p className="text-sm sm:text-base text-[var(--theme-text-muted)] mt-2.5 leading-relaxed line-clamp-3">
                    {leadStory.spot}
                  </p>
                </div>
              </div>
              <div className="px-6 sm:px-7 pb-5 pt-4 border-t border-[var(--theme-border)] flex items-center justify-between gap-3">
                <span className="text-xs text-[var(--theme-text-muted)] truncate">
                  {leadStory.author} · {leadStory.location}
                </span>
                <a
                  href={`/hikayeler/${leadStory.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenStory(leadStory.slug);
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--theme-text)] hover:text-[var(--theme-accent)] min-h-[40px] shrink-0"
                >
                  <span>Oku</span>
                  <ArrowUpRight className="w-4 h-4" />
                </a>
              </div>
            </article>

            {/* 3 Secondary Editorial Stories */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-5">
              {secondaryStories.map((story) => (
                <article
                  key={story.id}
                  className="flex-1 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:gap-5 items-stretch group"
                >
                  <a
                    href={`/hikayeler/${story.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenStory(story.slug);
                    }}
                    className="sm:w-44 aspect-[16/10] sm:aspect-auto rounded-[8px] overflow-hidden shrink-0 block bg-[var(--theme-surface-muted)]"
                  >
                    <MediaFrame
                      src={story.image}
                      alt={story.title}
                      className="w-full h-full"
                      imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </a>
                  <div className="flex-1 flex flex-col justify-between min-w-0">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--theme-accent)] font-semibold">
                        <span>{story.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{story.readTime}</span>
                      </div>
                      <a
                        href={`/hikayeler/${story.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onOpenStory(story.slug);
                        }}
                        className="block mt-1"
                      >
                        <h4 className="text-base sm:text-lg font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors leading-snug">
                          {story.title}
                        </h4>
                      </a>
                      <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1.5 line-clamp-2">
                        {story.excerpt}
                      </p>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-[var(--theme-border)] flex items-center justify-between gap-2">
                      <span className="text-xs text-[var(--theme-text-muted)] truncate">
                        {story.author} · {story.location}
                      </span>
                      <a
                        href={`/hikayeler/${story.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onOpenStory(story.slug);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[var(--theme-text)] hover:text-[var(--theme-accent)] min-h-[36px] shrink-0"
                      >
                        <span>Oku</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 9. ATÖLYELER VE ÖĞRENME — ZANAAT TEKNİKLERİ & ÇARŞI TAKVİMİ */}
      <section
        id="sosyal-yasam"
        className="py-10 lg:py-14 bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]"
      >
        <span id="atolyeler" className="sr-only" aria-hidden="true" />
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 space-y-10">
          {/* Craft Learning & Master Knowledge */}
          <div>
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[var(--theme-border)]">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold inline-flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Atölyeler ve Öğrenme · Usta-Çırak</span>
                </p>
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[var(--theme-text)] mt-1.5">
                  Zanaat Teknikleri ve Usta Bilgisi
                </h2>
                <p className="text-sm text-[var(--theme-text-muted)] mt-1.5 max-w-2xl leading-relaxed">
                  İpek iğne oyasından organik amigurumi tekniğine, masif ahşap yağlamadan balmumu mühür işçiliğine atölye rehberleri.
                </p>
              </div>
              <a
                href="/ogrenme"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenLearningHub();
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors whitespace-nowrap shrink-0 self-start lg:self-end"
              >
                <span>Tüm Rehberleri İncele ({CRAFT_LEARNING_ITEMS.length})</span>
                <ArrowUpRight className="w-4 h-4" />
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
              {previewLearningItems.map((item) => (
                <a
                  key={item.id}
                  href={`/ogrenme/${item.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenLearningHub(item.slug);
                  }}
                  className="group rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden hover:border-[var(--theme-accent)] transition-colors flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[16/10] relative overflow-hidden bg-[var(--theme-surface-muted)]">
                      <MediaFrame
                        src={item.coverImage}
                        alt={item.title}
                        className="w-full h-full"
                        imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="p-5">
                      <p className="text-[11px] font-semibold text-[var(--theme-accent)]">
                        {item.level} · {item.format}
                      </p>
                      <h3 className="text-base sm:text-lg font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] mt-1 leading-snug transition-colors">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1.5 line-clamp-2">
                        {item.summary}
                      </p>
                    </div>
                  </div>
                  <div className="px-5 pb-4 pt-3 border-t border-[var(--theme-border)] flex items-center justify-between text-xs text-[var(--theme-text-muted)]">
                    <span className="truncate">{item.masterName}</span>
                    <span className="font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] shrink-0 ml-2 inline-flex items-center gap-1">
                      <span>Rehberi Aç</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </a>
              ))}
            </div>
          </div>

          {/* Compact Workshops & Community Calendar */}
          <div className="pt-8 border-t border-[var(--theme-border)]">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                  Çarşı Buluşmaları &amp; Atölye Takvimi (Demo)
                </p>
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 mt-0.5">
                  <h3 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)]">
                    Yaklaşan Atölyeler ve Söyleşiler
                  </h3>
                  <a
                    href="/ogrenme?sekme=etkinlikler"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenLearningHub(undefined, 'etkinlikler');
                    }}
                    className="text-xs font-semibold text-[var(--theme-accent)] hover:underline"
                  >
                    Takvim Detayı →
                  </a>
                </div>
                <p className="text-[11px] text-[var(--theme-text-muted)] mt-1">
                  Demo takvim önizlemesidir; gerçek kontenjan rezervasyonu yapılmaz.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {[
                  { key: 'all', label: 'Tümü' },
                  { key: 'atolye', label: 'Atölyeler' },
                  { key: 'soylesi', label: 'Söyleşiler' },
                  { key: 'etkinlik', label: 'Etkinlikler' },
                  { key: 'topluluk', label: 'Topluluk' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setSocialFilter(tab.key as SocialEventType | 'all')}
                    className={`px-3 py-1.5 min-h-[36px] rounded-[8px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      socialFilter === tab.key
                        ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                        : 'bg-[var(--theme-surface)] text-[var(--theme-text-muted)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredEvents.map((ev) => {
                const isInterested = activeInterestedIds.includes(ev.id);
                return (
                  <article
                    key={ev.id}
                    className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-[var(--theme-accent)] font-semibold">
                        <span>{ev.typeLabel}</span>
                        <span>{ev.priceLabel}</span>
                      </div>
                      <h4 className="text-lg font-bold text-[var(--theme-text)] mt-1.5 leading-snug">
                        {ev.title}
                      </h4>
                      <p className="text-xs text-[var(--theme-text-muted)] mt-1 font-medium">
                        {ev.host}
                      </p>
                      <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-2 leading-relaxed line-clamp-2">
                        {ev.summary}
                      </p>
                    </div>

                    <div className="mt-4 pt-3.5 border-t border-[var(--theme-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
                        onClick={() => toggleEventFollow(ev.id)}
                        aria-pressed={isInterested}
                        className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded-[8px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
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
          </div>
        </div>
      </section>

      {/* 10. MARKA KAPANIŞ ALANI */}
      <section
        aria-label="ARASTA Marka Kapanış Alanı"
        className="py-12 lg:py-16 border-b border-[var(--theme-border)] bg-[var(--theme-background)]"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-7 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8">
              <p className="text-xs uppercase tracking-[0.18em] text-[var(--theme-accent)] font-bold">
                ARASTA · EL EMEĞİ &amp; GÖZ NURU
              </p>
              <h2 className="text-2xl sm:text-3xl lg:text-[36px] font-bold text-[var(--theme-text)] mt-2.5 leading-[1.18]">
                Seri Üretim Değil, Gerçek Usta Emeğiyle Kurulan Bir Çarşı
              </h2>
              <p className="font-editorial-italic text-xl sm:text-2xl text-[var(--theme-text-muted)] mt-3 leading-snug">
                “Her ilmekte bir yörenin hafızası, her siparişte bağımsız bir atölyenin emeği yaşar.”
              </p>
              <p className="text-sm text-[var(--theme-text-muted)] mt-3 max-w-2xl leading-relaxed">
                {stores.length} bağımsız usta mağazası ve {products.length} doğrulanmış el emeği ürünle; Nallıhan&apos;dan Bozcaada&apos;ya, Alaçatı&apos;dan Milas&apos;a uzanan zanaat köprüsünde doğrudan üreticiden alışveriş yapın.
              </p>
            </div>

            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3">
              <button
                type="button"
                onClick={() => onNavigateSection('catalog')}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-sm font-bold hover:bg-[var(--theme-primary-hover)] transition-colors"
              >
                <span>Çarşıda Alışverişe Başla</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              {onOpenVendorPanel && (
                <button
                  type="button"
                  onClick={onOpenVendorPanel}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-[var(--theme-text)] text-sm font-semibold hover:border-[var(--theme-accent)] transition-colors"
                >
                  <Store className="w-4 h-4 text-[var(--theme-accent)]" />
                  <span>Üretici Panelini Aç</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* PROFESYONEL FOOTER */}
      <footer className="bg-[var(--theme-primary)] text-[var(--theme-on-primary)]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-12 lg:py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-[var(--theme-on-primary-border)]">
            <div className="md:col-span-4">
              <p className="font-logo text-3xl font-semibold tracking-[0.14em] text-[var(--theme-on-primary)]">
                ARASTA
              </p>
              <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--theme-on-primary-accent)] font-bold mt-1">
                EL EMEĞİ &amp; GÖZ NURU
              </p>
              <p className="text-sm text-[var(--theme-on-primary-muted)] mt-4 leading-relaxed max-w-sm">
                Türkiye&apos;deki bağımsız zanaatkârları, kadın kooperatiflerini ve yerel atölyeleri doğrudan alıcılarla buluşturan çok satıcılı dijital el emeği pazaryeri.
              </p>
              <p className="text-xs text-[var(--theme-on-primary-accent)] mt-4">
                Nallıhan · Bozcaada · Alaçatı · Milas · Ula · Avanos · İstanbul
              </p>
            </div>

            <div className="md:col-span-2">
              <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-on-primary-accent)] font-semibold mb-4">
                Çarşı &amp; Alışveriş
              </p>
              <ul className="space-y-2.5 text-sm text-[var(--theme-on-primary-muted)]">
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateSection('catalog')}
                    className="hover:text-[var(--theme-on-primary)] transition-colors"
                  >
                    Tüm Ürünler
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateSection('carsi')}
                    className="hover:text-[var(--theme-on-primary)] transition-colors"
                  >
                    Kategoriler
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateSection('koleksiyonlar')}
                    className="hover:text-[var(--theme-on-primary)] transition-colors"
                  >
                    Özel Koleksiyonlar
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateSection('yeniler')}
                    className="hover:text-[var(--theme-on-primary)] transition-colors"
                  >
                    Yeni Gelenler
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateSection('vitrinler')}
                    className="hover:text-[var(--theme-on-primary)] transition-colors"
                  >
                    Özel Vitrinler
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2">
              <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-on-primary-accent)] font-semibold mb-4">
                Mağazalar &amp; Kültür
              </p>
              <ul className="space-y-2.5 text-sm text-[var(--theme-on-primary-muted)]">
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateSection('magazalar')}
                    className="hover:text-[var(--theme-on-primary)] transition-colors"
                  >
                    Usta Mağazaları
                  </button>
                </li>
                <li>
                  <a
                    href="/hikayeler"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenStoriesHub();
                    }}
                    className="hover:text-[var(--theme-on-primary)] transition-colors"
                  >
                    ARASTA Dergi
                  </a>
                </li>
                <li>
                  <a
                    href="/ogrenme"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenLearningHub();
                    }}
                    className="hover:text-[var(--theme-on-primary)] transition-colors"
                  >
                    Usta-Çırak &amp; Rehberler
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateSection('sosyal-yasam')}
                    className="hover:text-[var(--theme-on-primary)] transition-colors"
                  >
                    Atölyeler &amp; Takvim
                  </button>
                </li>
                {onOpenVendorPanel && (
                  <li>
                    <button
                      type="button"
                      onClick={onOpenVendorPanel}
                      className="text-[var(--theme-on-primary-accent)] font-semibold hover:text-[var(--theme-on-primary)] transition-colors"
                    >
                      Üretici Yönetim Paneli
                    </button>
                  </li>
                )}
              </ul>
            </div>

            <div className="md:col-span-4">
              <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-on-primary-accent)] font-semibold mb-4">
                Pazaryeri Bülteni
              </p>
              <p className="text-sm text-[var(--theme-on-primary-muted)] leading-relaxed mb-4">
                Yeni katılan kadın kooperatifleri, el emeği atölyeler ve dönemsel koleksiyonlardan ilk siz haberdar olun.
              </p>
              {newsletterDone ? (
                <div className="p-3.5 rounded-[8px] border border-[var(--theme-on-primary-border)] text-xs text-[var(--theme-on-primary)]">
                  Bülten kaydınız alındı. Yeni atölye ve ürün duyurularında görüşmek üzere.
                </div>
              ) : (
                <form onSubmit={handleNewsletter} className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder="E-posta adresiniz"
                    aria-label="E-posta adresiniz"
                    className="flex-1 px-3.5 py-2.5 min-h-[44px] rounded-[8px] bg-[var(--theme-primary-hover)] border border-[var(--theme-on-primary-border)] text-sm text-[var(--theme-on-primary)] placeholder-[var(--theme-on-primary-muted)] focus:outline-none focus:border-[var(--theme-on-primary-accent)]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 min-h-[44px] rounded-[8px] bg-[var(--theme-surface)] text-[var(--theme-text)] text-sm font-semibold hover:bg-[var(--theme-surface-muted)] transition-colors whitespace-nowrap shrink-0"
                  >
                    Katıl
                  </button>
                </form>
              )}
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--theme-on-primary-muted)]">
            <p>© 2026 ARASTA — El Emeği &amp; Göz Nuru Pazaryeri. Tüm hakları saklıdır.</p>
            <div className="flex flex-wrap items-center gap-4">
              <span>Doğrudan Üreticiden · Çok Satıcılı Güvenli Alışveriş</span>
              {onOpenAdminCenter && (
                <a
                  href="/yonetim"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenAdminCenter();
                  }}
                  className="text-[var(--theme-on-primary-muted)] hover:text-[var(--theme-on-primary)] underline underline-offset-4 transition-colors"
                >
                  Platform Yönetim Merkezi
                </a>
              )}
            </div>
          </div>
        </div>
      </footer>
    </>
  );
};
