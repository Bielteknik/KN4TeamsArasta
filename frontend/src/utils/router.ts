import { CategorySlug } from '../types/mall';
import { AdminModuleId } from '../types/admin';
import { isValidAdminModuleId } from './adminRbac';

export type CustomerAccountTab =
  | 'ozet'
  | 'profil'
  | 'adresler'
  | 'siparisler'
  | 'iadeler'
  | 'destek'
  | 'ustalar'
  | 'favoriler'
  | 'mesajlar'
  | 'bildirimler'
  | 'ayarlar';

export type FavoritesTab = 'urunler' | 'ureticiler' | 'koleksiyonlar';

export type SearchScopeTab =
  | 'all'
  | 'products'
  | 'categories'
  | 'artisans'
  | 'stores'
  | 'collections'
  | 'stories'
  | 'workshops';

export type LearningHubTab =
  | 'rehberler'
  | 'ustalar'
  | 'etkinlikler'
  | 'ilerlemem';

export type AppRoute =
  | { page: 'home' }
  | { page: 'catalog'; category: CategorySlug | 'all' }
  | { page: 'product'; productId: string }
  | { page: 'store'; storeSlugOrId: string }
  | { page: 'stories' }
  | { page: 'story'; slug: string }
  | {
      page: 'learning';
      slug?: string;
      tab?: LearningHubTab;
      masterId?: string;
    }
  | { page: 'favorites'; tab: FavoritesTab }
  | { page: 'search'; query: string; scope?: SearchScopeTab }
  | { page: 'cart' }
  | { page: 'checkout' }
  | { page: 'orders'; tab: 'orders' | 'quotes'; orderId?: string }
  | { page: 'account'; tab: CustomerAccountTab }
  | { page: 'vendor-panel' }
  | { page: 'admin'; module: AdminModuleId; subView?: string };

const VALID_FAVORITES_TABS: FavoritesTab[] = [
  'urunler',
  'ureticiler',
  'koleksiyonlar',
];

const VALID_LEARNING_TABS: LearningHubTab[] = [
  'rehberler',
  'ustalar',
  'etkinlikler',
  'ilerlemem',
];

const VALID_SEARCH_SCOPES: SearchScopeTab[] = [
  'all',
  'products',
  'categories',
  'artisans',
  'stores',
  'collections',
  'stories',
  'workshops',
];

const VALID_ACCOUNT_TABS: CustomerAccountTab[] = [
  'ozet',
  'profil',
  'adresler',
  'siparisler',
  'iadeler',
  'destek',
  'ustalar',
  'favoriler',
  'mesajlar',
  'bildirimler',
  'ayarlar',
];

const VALID_CATEGORY_SLUGS: CategorySlug[] = [
  'kadin-emegi-ve-el-isleri',
  'dugun-nisan-ve-ozel-gunler',
  'bebek-ve-cocuk',
  'ev-ve-yasam',
  'moda-ve-aksesuar',
  'ahsap-seramik-ve-cam',
  'geleneksel-ve-yoresel-urunler',
  'ozel-tasarim-ve-hediyeler',
];

export function parseRouteFromPath(pathname: string, search = ''): AppRoute {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const segments = cleanPath.split('/').filter(Boolean);

  if (segments.length === 0) {
    return { page: 'home' };
  }

  const [first, second] = segments;

  if (first === 'arama') {
    const params = new URLSearchParams(search);
    const query = (params.get('q') ?? '').trim();
    const rawScope = params.get('tur') ?? 'all';
    const scope = VALID_SEARCH_SCOPES.includes(rawScope as SearchScopeTab)
      ? (rawScope as SearchScopeTab)
      : 'all';
    return { page: 'search', query, scope };
  }

  if (first === 'hikayeler') {
    if (second) {
      return { page: 'story', slug: decodeURIComponent(second) };
    }
    return { page: 'stories' };
  }

  if (first === 'ogrenme') {
    const params = new URLSearchParams(search);
    const rawTab = params.get('sekme');
    const tab =
      rawTab && VALID_LEARNING_TABS.includes(rawTab as LearningHubTab)
        ? (rawTab as LearningHubTab)
        : undefined;
    const masterId = params.get('usta')?.trim() || undefined;
    return {
      page: 'learning',
      slug: second ? decodeURIComponent(second) : undefined,
      tab,
      masterId,
    };
  }

  if (first === 'favorilerim') {
    const tab =
      second && VALID_FAVORITES_TABS.includes(second as FavoritesTab)
        ? (second as FavoritesTab)
        : 'urunler';
    return { page: 'favorites', tab };
  }

  if (first === 'carsi') {
    return { page: 'catalog', category: 'all' };
  }

  if (first === 'kategori') {
    const candidate = second ? decodeURIComponent(second) : 'all';
    if (VALID_CATEGORY_SLUGS.includes(candidate as CategorySlug)) {
      return { page: 'catalog', category: candidate as CategorySlug };
    }
    return { page: 'catalog', category: 'all' };
  }

  if (first === 'urun' && second) {
    return { page: 'product', productId: decodeURIComponent(second) };
  }

  if (first === 'magaza' && second) {
    return { page: 'store', storeSlugOrId: decodeURIComponent(second) };
  }

  if (first === 'sepet') {
    return { page: 'cart' };
  }

  if (first === 'odeme') {
    return { page: 'checkout' };
  }

  if (first === 'siparislerim' || first === 'siparisler') {
    if (second) {
      return {
        page: 'orders',
        tab: 'orders',
        orderId: decodeURIComponent(second),
      };
    }
    const params = new URLSearchParams(search);
    const tab = params.get('sekme') === 'teklifler' ? 'quotes' : 'orders';
    return { page: 'orders', tab };
  }

  if (first === 'hesabim') {
    const tab =
      second && VALID_ACCOUNT_TABS.includes(second as CustomerAccountTab)
        ? (second as CustomerAccountTab)
        : 'ozet';
    return { page: 'account', tab };
  }

  if (first === 'uretici-paneli') {
    return { page: 'vendor-panel' };
  }

  if (first === 'yonetim') {
    const third = segments[2];
    const moduleCandidate = second ? decodeURIComponent(second) : 'genel-bakis';
    const moduleId: AdminModuleId = isValidAdminModuleId(moduleCandidate)
      ? moduleCandidate
      : 'genel-bakis';
    return {
      page: 'admin',
      module: moduleId,
      subView: third ? decodeURIComponent(third) : undefined,
    };
  }

  return { page: 'home' };
}

export function buildPathFromRoute(route: AppRoute): string {
  switch (route.page) {
    case 'home':
      return '/';
    case 'search': {
      const params = new URLSearchParams();
      const trimmed = route.query.trim();
      if (trimmed) {
        params.set('q', trimmed);
      }
      if (route.scope && route.scope !== 'all') {
        params.set('tur', route.scope);
      }
      const qs = params.toString();
      return qs ? `/arama?${qs}` : '/arama';
    }
    case 'catalog':
      return route.category === 'all'
        ? '/carsi'
        : `/kategori/${encodeURIComponent(route.category)}`;
    case 'product':
      return `/urun/${encodeURIComponent(route.productId)}`;
    case 'store':
      return `/magaza/${encodeURIComponent(route.storeSlugOrId)}`;
    case 'stories':
      return '/hikayeler';
    case 'story':
      return `/hikayeler/${encodeURIComponent(route.slug)}`;
    case 'learning': {
      if (route.slug) {
        return `/ogrenme/${encodeURIComponent(route.slug)}`;
      }
      const params = new URLSearchParams();
      if (route.tab && route.tab !== 'rehberler') {
        params.set('sekme', route.tab);
      }
      if (route.masterId) {
        params.set('usta', route.masterId);
      }
      const qs = params.toString();
      return qs ? `/ogrenme?${qs}` : '/ogrenme';
    }
    case 'favorites':
      return route.tab === 'urunler'
        ? '/favorilerim'
        : `/favorilerim/${route.tab}`;
    case 'cart':
      return '/sepet';
    case 'checkout':
      return '/odeme';
    case 'orders':
      if (route.orderId) {
        return `/siparislerim/${encodeURIComponent(route.orderId)}`;
      }
      return route.tab === 'quotes'
        ? '/siparislerim?sekme=teklifler'
        : '/siparislerim';
    case 'account':
      return route.tab === 'ozet' ? '/hesabim' : `/hesabim/${route.tab}`;
    case 'vendor-panel':
      return '/uretici-paneli';
    case 'admin': {
      if (route.module === 'genel-bakis' && !route.subView) {
        return '/yonetim';
      }
      if (route.subView) {
        return `/yonetim/${encodeURIComponent(route.module)}/${encodeURIComponent(route.subView)}`;
      }
      return `/yonetim/${encodeURIComponent(route.module)}`;
    }
  }
}

