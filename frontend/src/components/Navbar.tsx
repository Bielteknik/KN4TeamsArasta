import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  Heart,
  ShoppingBag,
  User,
  ChevronDown,
  Menu,
  X,
  ArrowUpRight,
  Package,
  Store,
  BookOpen,
  Compass,
  MapPin,
  MessageSquare,
  Settings,
  Bell,
  LayoutDashboard,
} from 'lucide-react';
import { CATEGORIES, FEATURED_COLLECTIONS, ARTISAN_STORES, PRODUCTS } from '../data/mallData';
import { USE_BACKEND_CATALOG } from '../services/catalogApi';
import { ArtisanStore, CategoryItem, CategorySlug, Collection, Product } from '../types/mall';
import { CustomerAccountTab } from '../utils/router';
import { MediaFrame } from './MediaFrame';

interface NavbarProps {
  favoriteCount: number;
  cartCount: number;
  orderCount: number;
  unreadMessageCount?: number;
  unreadNotificationCount?: number;
  products?: Product[];
  stores?: ArtisanStore[];
  categories?: CategoryItem[];
  collections?: Collection[];
  transparentOverHero?: boolean;
  onOpenSearch: () => void;
  onOpenFavorites: () => void;
  onOpenCart: () => void;
  onOpenOrders: () => void;
  onOpenAccount: (tab?: CustomerAccountTab) => void;
  onOpenVendorPanel: () => void;
  onOpenAuthModal?: () => void;
  onOpenStoriesHub: () => void;
  onOpenLearningHub: () => void;
  onSelectCategory: (slug: CategorySlug) => void;
  onOpenStore: (storeId: string) => void;
  onNavigateSection: (sectionId: string) => void;
}

const PRIMARY_NAV_ITEMS = [
  { label: 'Kategoriler', target: 'catalog', href: '/carsi', hasMegaMenu: true },
  { label: 'Çarşı', target: 'catalog', href: '/carsi', hasMegaMenu: false },
  { label: 'Mağazalar', target: 'magazalar', href: '/#magazalar', hasMegaMenu: false },
  { label: 'Koleksiyonlar', target: 'koleksiyonlar', href: '/#koleksiyonlar', hasMegaMenu: false },
  { label: 'Özel Vitrinler', target: 'vitrinler', href: '/#vitrinler', hasMegaMenu: false },
];

const SECONDARY_NAV_ITEMS = [
  { label: 'ARASTA Dergi', target: 'route:stories', href: '/hikayeler' },
  { label: 'Atölyeler', target: 'route:learning', href: '/ogrenme' },
];

export const Navbar: React.FC<NavbarProps> = ({
  favoriteCount,
  cartCount,
  orderCount,
  unreadMessageCount = 0,
  unreadNotificationCount = 0,
  products = PRODUCTS,
  stores = ARTISAN_STORES,
  categories,
  collections,
  transparentOverHero = false,
  onOpenSearch,
  onOpenFavorites,
  onOpenCart,
  onOpenOrders,
  onOpenAccount,
  onOpenVendorPanel,
  onOpenAuthModal,
  onOpenStoriesHub,
  onOpenLearningHub,
  onSelectCategory,
  onOpenStore,
  onNavigateSection,
}) => {
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!transparentOverHero) {
      setIsScrolled(false);
      return;
    }
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 24);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [transparentOverHero]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMegaOpen(false);
        setMobileMenuOpen(false);
        setAccountMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(e.target as Node)
      ) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [accountMenuOpen]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const handleMegaEnter = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setAccountMenuOpen(false);
    setMegaOpen(true);
  };

  const handleMegaLeave = () => {
    closeTimerRef.current = window.setTimeout(() => {
      setMegaOpen(false);
    }, 150);
  };

  const handleCategoryClick = (slug: CategorySlug) => {
    setMegaOpen(false);
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
    onSelectCategory(slug);
  };

  const handleNavClick = (target: string) => {
    setMegaOpen(false);
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
    if (target === 'route:stories') {
      onOpenStoriesHub();
      return;
    }
    if (target === 'route:learning') {
      onOpenLearningHub();
      return;
    }
    onNavigateSection(target);
  };

  const handleAccountAction = (action: () => void) => {
    setAccountMenuOpen(false);
    setMobileMenuOpen(false);
    setMegaOpen(false);
    action();
  };

  const activeCategories = categories ?? (USE_BACKEND_CATALOG ? [] : CATEGORIES);
  const activeCollections = collections ?? (USE_BACKEND_CATALOG ? [] : FEATURED_COLLECTIONS);
  const spotlightCollection = activeCollections[0];
  const publishedProducts = products.filter((p) => p.listingStatus !== 'Taslak');
  const liveCategories = activeCategories.map((cat) => ({
    ...cat,
    count: publishedProducts.filter((p) => p.categorySlug === cat.slug).length || cat.count,
  }));
  const flagshipStores = (stores.filter((s) => s.isDemoFlagship).length > 0
    ? stores.filter((s) => s.isDemoFlagship)
    : stores
  ).slice(0, 4);

  const isOverlayTransparent = Boolean(
    transparentOverHero && !isScrolled && !megaOpen && !mobileMenuOpen
  );
  const isHeroSolidBar = Boolean(transparentOverHero && !isOverlayTransparent);

  const positionClass = transparentOverHero
    ? 'fixed top-0 left-0 right-0 z-40'
    : 'sticky top-0 z-40';

  const headerSurfaceClass = isOverlayTransparent
    ? 'bg-black/15 border-b border-white/15 text-white'
    : isHeroSolidBar
      ? 'bg-[var(--theme-primary)]/96 backdrop-blur-sm border-b border-[var(--theme-on-primary-border)] text-[var(--theme-on-primary)] shadow-md'
      : 'bg-[var(--theme-background)]/96 backdrop-blur-sm border-b border-[var(--theme-border)] text-[var(--theme-text)]';

  return (
    <header
      ref={headerRef}
      onMouseLeave={handleMegaLeave}
      className={`${positionClass} ${headerSurfaceClass} transition-colors duration-300`}
    >
      <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 h-16 lg:h-[72px] flex items-center justify-between gap-3 lg:gap-6">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigateSection('hero');
            setMegaOpen(false);
            setMobileMenuOpen(false);
            setAccountMenuOpen(false);
          }}
          className={`inline-flex items-baseline gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 rounded-[8px] ${
            isOverlayTransparent
              ? 'focus-visible:ring-white'
              : isHeroSolidBar
                ? 'focus-visible:ring-[var(--theme-on-primary-accent)]'
                : 'focus-visible:ring-[var(--theme-accent)]'
          }`}
        >
          <span
            className={`font-logo text-2xl lg:text-[28px] font-semibold tracking-[0.14em] transition-colors duration-300 ${
              isOverlayTransparent
                ? 'text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.5)]'
                : isHeroSolidBar
                  ? 'text-[var(--theme-on-primary)]'
                  : 'text-[var(--theme-text)]'
            }`}
          >
            ARASTA
          </span>
          <span
            className={`hidden 2xl:inline text-[10px] uppercase tracking-[0.16em] font-semibold transition-colors duration-300 ${
              isOverlayTransparent
                ? 'text-[#F0E3BF] drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]'
                : isHeroSolidBar
                  ? 'text-[var(--theme-on-primary-accent)]'
                  : 'text-[var(--theme-accent)]'
            }`}
          >
            El Emeği &amp; Göz Nuru
          </span>
        </a>

        {/* Zone 2: Marketplace Primary + Secondary Editorial Navigation */}
        <nav
          aria-label="Ana gezinme"
          className="hidden xl:flex items-center gap-4 2xl:gap-5 text-[13px] font-semibold"
        >
          {PRIMARY_NAV_ITEMS.map((item) =>
            item.hasMegaMenu ? (
              <button
                key={item.label}
                type="button"
                onMouseEnter={handleMegaEnter}
                onFocus={handleMegaEnter}
                onClick={() => setMegaOpen((prev) => !prev)}
                aria-expanded={megaOpen}
                aria-haspopup="true"
                className={`inline-flex items-center gap-1 py-2 whitespace-nowrap shrink-0 transition-colors duration-150 border-b-2 focus-visible:outline-none focus-visible:ring-2 ${
                  isOverlayTransparent
                    ? 'text-white border-transparent hover:text-[#F0E3BF] hover:border-white/75 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] focus-visible:ring-white'
                    : isHeroSolidBar
                      ? megaOpen
                        ? 'text-[var(--theme-on-primary)] border-[var(--theme-on-primary-accent)] focus-visible:ring-[var(--theme-on-primary-accent)]'
                        : 'text-[var(--theme-on-primary)] border-transparent hover:text-[var(--theme-on-primary-accent)] hover:border-[var(--theme-on-primary-accent)] focus-visible:ring-[var(--theme-on-primary-accent)]'
                      : megaOpen
                        ? 'text-[var(--theme-text)] border-[var(--theme-accent)] focus-visible:ring-[var(--theme-accent)]'
                        : 'text-[var(--theme-text)] border-transparent hover:text-[var(--theme-accent)] hover:border-[var(--theme-border)] focus-visible:ring-[var(--theme-accent)]'
                }`}
              >
                <span>{item.label}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-150 ${
                    megaOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            ) : (
              <a
                key={item.label}
                href={item.href}
                onMouseEnter={() => setMegaOpen(false)}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(item.target);
                }}
                className={`py-2 whitespace-nowrap shrink-0 transition-colors duration-150 border-b-2 border-transparent focus-visible:outline-none focus-visible:ring-2 ${
                  isOverlayTransparent
                    ? 'text-white hover:text-[#F0E3BF] hover:border-white/75 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] focus-visible:ring-white'
                    : isHeroSolidBar
                      ? 'text-[var(--theme-on-primary)] hover:text-[var(--theme-on-primary-accent)] hover:border-[var(--theme-on-primary-accent)] focus-visible:ring-[var(--theme-on-primary-accent)]'
                      : 'text-[var(--theme-text)] hover:text-[var(--theme-accent)] hover:border-[var(--theme-accent)] focus-visible:ring-[var(--theme-accent)]'
                }`}
              >
                {item.label}
              </a>
            )
          )}

          {/* Subtle Divider between Commerce & Editorial Discovery */}
          <span
            aria-hidden="true"
            className={`h-4 w-px mx-0.5 shrink-0 transition-colors duration-300 ${
              isOverlayTransparent
                ? 'bg-white/35'
                : isHeroSolidBar
                  ? 'bg-[var(--theme-on-primary-border)]'
                  : 'bg-[var(--theme-border)]'
            }`}
          />

          {SECONDARY_NAV_ITEMS.map((item) => (
            <a
              key={item.label}
              href={item.href}
              onMouseEnter={() => setMegaOpen(false)}
              onClick={(e) => {
                e.preventDefault();
                handleNavClick(item.target);
              }}
              className={`py-2 whitespace-nowrap shrink-0 text-[12.5px] font-medium transition-colors duration-150 border-b-2 border-transparent focus-visible:outline-none focus-visible:ring-2 ${
                isOverlayTransparent
                  ? 'text-white/90 hover:text-white hover:border-white/65 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] focus-visible:ring-white'
                  : isHeroSolidBar
                    ? 'text-[var(--theme-on-primary-muted)] hover:text-[var(--theme-on-primary)] hover:border-[var(--theme-on-primary-border)] focus-visible:ring-[var(--theme-on-primary-accent)]'
                    : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:border-[var(--theme-border)] focus-visible:ring-[var(--theme-accent)]'
              }`}
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Search, Vendor Panel, Account Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setAccountMenuOpen(false);
              setMegaOpen(false);
              setMobileMenuOpen(false);
              onOpenSearch();
            }}
            aria-label="Ara"
            className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-[8px] text-[13px] font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${
              isOverlayTransparent
                ? 'text-white/95 hover:text-white hover:bg-white/15 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] focus-visible:ring-white'
                : isHeroSolidBar
                  ? 'text-[var(--theme-on-primary-muted)] hover:text-[var(--theme-on-primary)] hover:bg-white/10 focus-visible:ring-[var(--theme-on-primary-accent)]'
                  : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] focus-visible:ring-[var(--theme-accent)]'
            }`}
          >
            <Search className="w-4 h-4" strokeWidth={1.7} />
            <span className="hidden sm:inline">Ara</span>
          </button>

          <button
            type="button"
            onClick={() => handleAccountAction(onOpenVendorPanel)}
            aria-label="Üretici Paneli"
            className={`hidden lg:inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-[8px] border text-[12.5px] font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${
              isOverlayTransparent
                ? 'border-white/40 bg-black/25 backdrop-blur-[2px] text-white hover:bg-black/40 hover:border-white/75 focus-visible:ring-white'
                : isHeroSolidBar
                  ? 'border-[var(--theme-on-primary-border)] bg-white/10 text-[var(--theme-on-primary)] hover:bg-white/20 hover:border-white/60 focus-visible:ring-[var(--theme-on-primary-accent)]'
                  : 'border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)] hover:border-[var(--theme-accent)] hover:bg-[var(--theme-surface-muted)] focus-visible:ring-[var(--theme-accent)]'
            }`}
          >
            <Store
              className={`w-3.5 h-3.5 ${
                isOverlayTransparent
                  ? 'text-[#F0E3BF]'
                  : isHeroSolidBar
                    ? 'text-[var(--theme-on-primary-accent)]'
                    : 'text-[var(--theme-accent)]'
              }`}
              strokeWidth={1.7}
            />
            <span>Üretici Paneli</span>
          </button>

          {/* Account Menu Trigger + Dropdown */}
          <div ref={accountMenuRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setMegaOpen(false);
                setMobileMenuOpen(false);
                setAccountMenuOpen((prev) => !prev);
              }}
              aria-label="Hesabım menüsünü aç"
              aria-expanded={accountMenuOpen}
              aria-haspopup="menu"
              className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-[8px] text-[12.5px] font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 ${
                isOverlayTransparent || isHeroSolidBar
                  ? 'border border-white/45 bg-[var(--theme-surface)] text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] shadow-sm focus-visible:ring-white'
                  : 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)] hover:bg-[var(--theme-primary-hover)] focus-visible:ring-[var(--theme-accent)]'
              }`}
            >
              <User className="w-4 h-4" strokeWidth={1.7} />
              <span>Hesabım</span>
              {unreadMessageCount + unreadNotificationCount > 0 && (
                <span
                  aria-label={`${unreadMessageCount + unreadNotificationCount} okunmamış bildirim`}
                  className={`tabular-nums text-[11px] font-bold ${
                    isOverlayTransparent || isHeroSolidBar
                      ? 'text-[var(--theme-accent)]'
                      : 'text-[var(--theme-on-primary-accent)]'
                  }`}
                >
                  ({unreadMessageCount + unreadNotificationCount})
                </span>
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                  accountMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {accountMenuOpen && (
              <div
                role="menu"
                aria-label="Hesabım menüsü"
                className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[68px] sm:top-full sm:mt-2 sm:w-[272px] max-h-[calc(100dvh-84px)] overflow-y-auto rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)] shadow-xl z-50"
              >
                {/* Section 1: Alışverişim */}
                <div className="p-2">
                  <p className="px-2.5 pt-1.5 pb-1 text-[11px] uppercase tracking-[0.14em] font-semibold text-[var(--theme-accent)]">
                    Alışverişim
                  </p>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleAccountAction(onOpenFavorites)}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2.5 min-h-[40px] rounded-[8px] text-[13px] font-semibold text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] transition-colors text-left"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Heart className="w-4 h-4 text-[var(--theme-accent)] shrink-0" strokeWidth={1.75} />
                      <span>Favorilerim</span>
                    </span>
                    <span className="tabular-nums text-xs font-semibold text-[var(--theme-text-muted)]">
                      {favoriteCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleAccountAction(onOpenOrders)}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2.5 min-h-[40px] rounded-[8px] text-[13px] font-semibold text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] transition-colors text-left"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Package className="w-4 h-4 text-[var(--theme-accent)] shrink-0" strokeWidth={1.75} />
                      <span>Siparişlerim</span>
                    </span>
                    <span className="tabular-nums text-xs font-semibold text-[var(--theme-text-muted)]">
                      {orderCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleAccountAction(onOpenCart)}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2.5 min-h-[40px] rounded-[8px] text-[13px] font-semibold text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] transition-colors text-left"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <ShoppingBag className="w-4 h-4 text-[var(--theme-primary)] shrink-0" strokeWidth={1.75} />
                      <span>Sepet</span>
                    </span>
                    <span className="tabular-nums text-xs font-bold text-[var(--theme-primary)]">
                      {cartCount}
                    </span>
                  </button>
                </div>

                {/* Hairline Divider */}
                <div className="border-t border-[var(--theme-border)]" />

                {/* Section 2: Hesabım */}
                <div className="p-2">
                  <p className="px-2.5 pt-1.5 pb-1 text-[11px] uppercase tracking-[0.14em] font-semibold text-[var(--theme-text-muted)]">
                    Hesabım
                  </p>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleAccountAction(() => onOpenAccount('ozet'))}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 min-h-[38px] rounded-[8px] text-[13px] font-semibold text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] transition-colors text-left"
                  >
                    <LayoutDashboard className="w-4 h-4 text-[var(--theme-accent)] shrink-0" strokeWidth={1.7} />
                    <span>Hesabım Kontrol Merkezi</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleAccountAction(() => onOpenAccount('profil'))}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 min-h-[38px] rounded-[8px] text-[13px] font-medium text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] transition-colors text-left"
                  >
                    <User className="w-4 h-4 text-[var(--theme-text-muted)] shrink-0" strokeWidth={1.7} />
                    <span>Profil Bilgilerim</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleAccountAction(() => onOpenAccount('adresler'))}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 min-h-[38px] rounded-[8px] text-[13px] font-medium text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] transition-colors text-left"
                  >
                    <MapPin className="w-4 h-4 text-[var(--theme-text-muted)] shrink-0" strokeWidth={1.7} />
                    <span>Adreslerim</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleAccountAction(() => onOpenAccount('mesajlar'))}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 min-h-[38px] rounded-[8px] text-[13px] font-medium text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] transition-colors text-left"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <MessageSquare className="w-4 h-4 text-[var(--theme-text-muted)] shrink-0" strokeWidth={1.7} />
                      <span>Mesajlarım</span>
                    </span>
                    {unreadMessageCount > 0 && (
                      <span className="tabular-nums text-xs font-semibold text-[var(--theme-accent)]">
                        {unreadMessageCount}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleAccountAction(() => onOpenAccount('bildirimler'))}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 min-h-[38px] rounded-[8px] text-[13px] font-medium text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] transition-colors text-left"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Bell className="w-4 h-4 text-[var(--theme-text-muted)] shrink-0" strokeWidth={1.7} />
                      <span>Bildirim Merkezi</span>
                    </span>
                    {unreadNotificationCount > 0 && (
                      <span className="tabular-nums text-xs font-semibold text-[var(--theme-accent)]">
                        {unreadNotificationCount}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleAccountAction(() => onOpenAccount('ayarlar'))}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 min-h-[38px] rounded-[8px] text-[13px] font-medium text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] transition-colors text-left"
                  >
                    <Settings className="w-4 h-4 text-[var(--theme-text-muted)] shrink-0" strokeWidth={1.7} />
                    <span>Hesap Ayarlarım</span>
                  </button>
                  {onOpenAuthModal && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleAccountAction(onOpenAuthModal)}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 min-h-[38px] rounded-[8px] text-[13px] font-semibold text-[var(--theme-primary)] hover:bg-[var(--theme-surface-muted)] transition-colors text-left"
                    >
                      <User className="w-4 h-4 shrink-0" strokeWidth={1.7} />
                      <span>Oturum / Giriş Yap</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setAccountMenuOpen(false);
              setMobileMenuOpen((prev) => !prev);
            }}
            aria-label="Menüyü aç veya kapat"
            aria-expanded={mobileMenuOpen}
            className={`xl:hidden inline-flex items-center justify-center w-10 h-10 rounded-[8px] transition-colors ${
              isOverlayTransparent
                ? 'text-white hover:bg-white/15'
                : isHeroSolidBar
                  ? 'text-[var(--theme-on-primary)] hover:bg-white/10'
                  : 'text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)]'
            }`}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Desktop Categories Mega Menu */}
      {megaOpen && (
        <div
          onMouseEnter={handleMegaEnter}
          onMouseLeave={handleMegaLeave}
          className="hidden xl:block absolute left-0 right-0 top-full max-h-[calc(100dvh-80px)] overflow-y-auto bg-[var(--theme-surface)] text-[var(--theme-text)] border-b border-[var(--theme-border)] shadow-xl"
        >
          <div className="w-full max-w-[1800px] mx-auto px-6 py-9 grid grid-cols-12 gap-9">
            {/* Left: 8 Craft Categories */}
            <div className="col-span-6 border-r border-[var(--theme-border)] pr-8">
              <div className="flex items-center justify-between mb-5 pb-3 border-b border-[var(--theme-border)]">
                <p className="text-xs uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
                  Çarşı Kategorileri ({liveCategories.length})
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMegaOpen(false);
                    onNavigateSection('catalog');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] underline underline-offset-4"
                >
                  <span>Tüm Çarşıyı Gör ({publishedProducts.length} Ürün)</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-3.5">
                {liveCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryClick(cat.slug)}
                    className="group text-left p-2.5 -m-2.5 rounded-[8px] hover:bg-[var(--theme-surface-muted)] transition-colors"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[15px] font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors">
                        {cat.name}
                      </span>
                      <span className="tabular-nums text-xs font-semibold text-[var(--theme-accent)]">
                        {cat.count}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--theme-text-muted)] mt-0.5 line-clamp-1">
                      {cat.featuredCrafts.join(' · ')}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Middle: Flagship Artisan Stores + Secondary Editorial Links */}
            <div className="col-span-3 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-[var(--theme-border)]">
                  <p className="text-xs uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
                    Usta Mağazaları
                  </p>
                  <button
                    type="button"
                    onClick={() => handleNavClick('magazalar')}
                    className="text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] underline underline-offset-4"
                  >
                    Tümü ({stores.length})
                  </button>
                </div>
                <ul className="space-y-2.5">
                  {flagshipStores.map((store) => (
                    <li key={store.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setMegaOpen(false);
                          onOpenStore(store.id);
                        }}
                        className="group w-full text-left flex items-center justify-between py-1"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[var(--theme-text)] group-hover:text-[var(--theme-accent)] transition-colors truncate">
                            {store.storeName}
                          </div>
                          <div className="text-xs text-[var(--theme-text-muted)] truncate">
                            {store.artisanName} · {store.city}
                          </div>
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-[var(--theme-accent)] shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-4 border-t border-[var(--theme-border)] space-y-2">
                <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[var(--theme-text-muted)]">
                  Keşif &amp; Kültür
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                  <button
                    type="button"
                    onClick={() => handleNavClick('route:stories')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] underline underline-offset-4"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>ARASTA Dergi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavClick('route:learning')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] underline underline-offset-4"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>Atölyeler &amp; Usta-Çırak</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Featured Collection Spotlight */}
            <div className="col-span-3">
              {spotlightCollection ? (
                <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] overflow-hidden h-full flex flex-col justify-between">
                  <div>
                    <MediaFrame
                      src={spotlightCollection.image}
                      alt={spotlightCollection.title}
                      className="aspect-[4/3]"
                    />
                    <div className="p-4">
                      <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                        {spotlightCollection.curatorNote}
                      </p>
                      <h4 className="text-base font-bold text-[var(--theme-text)] mt-1 leading-snug">
                        {spotlightCollection.title}
                      </h4>
                    </div>
                  </div>
                  <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleCategoryClick(spotlightCollection.categorySlug)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--theme-text)] underline underline-offset-4 hover:text-[var(--theme-accent)]"
                    >
                      <span>Koleksiyonu İncele</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-5 h-full flex flex-col justify-center text-center">
                  <p className="text-xs font-semibold text-[var(--theme-text)]">
                    Öne çıkan koleksiyon henüz yok
                  </p>
                  <p className="text-[11px] text-[var(--theme-text-muted)] mt-1">
                    Yayınlanan koleksiyonlar burada görünecektir.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile & Tablet Drawer Menu */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)] max-h-[82vh] overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {/* Primary Commerce Navigation */}
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold mb-2 px-1">
              Alışveriş &amp; Çarşı
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {PRIMARY_NAV_ITEMS.filter((item) => !item.hasMegaMenu).map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleNavClick(item.target)}
                  className="w-full text-left py-2.5 px-3 min-h-[44px] rounded-[8px] text-sm font-semibold text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] transition-colors flex items-center justify-between"
                >
                  <span>{item.label}</span>
                  <ArrowUpRight className="w-4 h-4 text-[var(--theme-accent)]" />
                </button>
              ))}
            </div>
          </div>

          {/* 8 Craft Categories */}
          <div className="pt-4 border-t border-[var(--theme-border)]">
            <div className="flex items-center justify-between mb-2.5 px-1">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                El Emeği Kategorileri
              </p>
              <button
                type="button"
                onClick={() => handleNavClick('catalog')}
                className="text-xs font-semibold text-[var(--theme-text)] underline underline-offset-4"
              >
                Tümü ({publishedProducts.length})
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {liveCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryClick(cat.slug)}
                  className="flex items-center justify-between text-left px-3 py-2.5 min-h-[44px] rounded-[8px] bg-[var(--theme-surface-muted)] hover:bg-[var(--theme-accent-soft)] text-sm font-medium text-[var(--theme-text)] transition-colors"
                >
                  <span className="truncate">{cat.name}</span>
                  <span className="tabular-nums text-xs font-semibold text-[var(--theme-accent)] shrink-0 ml-2">
                    {cat.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Secondary Editorial & Workshops */}
          <div className="pt-4 border-t border-[var(--theme-border)]">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--theme-text-muted)] font-semibold mb-2 px-1">
              Dergi &amp; Zanaat Kültürü
            </p>
            <div className="grid grid-cols-2 gap-2">
              {SECONDARY_NAV_ITEMS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleNavClick(item.target)}
                  className="text-left px-3 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-sm font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)] transition-colors"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Alışverişim & Üretici Paneli */}
          <div className="pt-4 border-t border-[var(--theme-border)] space-y-2.5">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold px-1">
              Alışverişim
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleAccountAction(onOpenFavorites)}
                className="text-left px-3 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-sm font-semibold text-[var(--theme-text)] flex items-center justify-between"
              >
                <span className="inline-flex items-center gap-2">
                  <Heart className="w-4 h-4 text-[var(--theme-accent)]" />
                  <span>Favorilerim</span>
                </span>
                <span className="tabular-nums text-xs text-[var(--theme-accent)]">{favoriteCount}</span>
              </button>
              <button
                type="button"
                onClick={() => handleAccountAction(onOpenOrders)}
                className="text-left px-3 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-sm font-semibold text-[var(--theme-text)] flex items-center justify-between"
              >
                <span className="inline-flex items-center gap-2">
                  <Package className="w-4 h-4 text-[var(--theme-accent)]" />
                  <span>Siparişlerim</span>
                </span>
                <span className="tabular-nums text-xs text-[var(--theme-accent)]">{orderCount}</span>
              </button>
              <button
                type="button"
                onClick={() => handleAccountAction(onOpenCart)}
                className="text-left px-3 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-sm font-semibold text-[var(--theme-text)] flex items-center justify-between"
              >
                <span className="inline-flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-[var(--theme-primary)]" />
                  <span>Sepet</span>
                </span>
                <span className="tabular-nums text-xs font-bold text-[var(--theme-primary)]">{cartCount}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleAccountAction(() => onOpenAccount('ozet'))}
                className="w-full text-left px-3 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-sm font-semibold text-[var(--theme-text)] flex items-center justify-between"
              >
                <span className="inline-flex items-center gap-2">
                  <LayoutDashboard className="w-4 h-4 text-[var(--theme-accent)]" />
                  <span>Hesabım Merkezi</span>
                </span>
                <ArrowUpRight className="w-4 h-4 text-[var(--theme-accent)]" />
              </button>
              <button
                type="button"
                onClick={() => handleAccountAction(onOpenVendorPanel)}
                className="w-full text-left px-3 py-2.5 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-sm font-semibold flex items-center justify-between"
              >
                <span className="inline-flex items-center gap-2">
                  <Store className="w-4 h-4" />
                  <span>Üretici Paneli</span>
                </span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
