import {
  CRAFT_LEARNING_ITEMS,
  EDITORIAL_STORIES,
  INITIAL_CUSTOMER_MESSAGE_THREADS,
  INITIAL_CUSTOMER_PROFILE,
} from './editorialData';
import {
  CATEGORIES,
  FEATURED_COLLECTIONS,
  IMAGES,
  PRODUCTS,
} from './mallData';
import {
  AdminCampaignCoupon,
  AdminCampaignUsageRecord,
  AdminCategoryConfig,
  AdminCmsContentItem,
  AdminCollectionRecord,
  AdminCommissionConfig,
  AdminCustomerRecord,
  AdminPayoutPeriod,
  AdminSupportTicket,
} from '../types/admin';
import { MasterOrder } from '../types/mall';
import { toKurus } from '../utils/commerce';

// ============================================================
// PHASE 08.2 — INITIAL SEED DATA (LINKED TO EXISTING CANONICAL DATA)
// ============================================================

export function buildInitialCommissionConfig(): AdminCommissionConfig {
  return {
    defaultRatePercent: 12,
    categoryOverrides: {
      'kadin-emegi-ve-el-isleri': 10,
      'ahsap-seramik-ve-cam': 12,
    },
    updatedAt: '01 Mayıs 2026 · 09:00',
    updatedBy: 'Selim Karahan',
    lastChangeReason: 'Standart 2026 pazaryeri hizmet bedeli tarifesi (Demo).',
  };
}

export function buildInitialPayoutPeriods(
  orders: MasterOrder[]
): AdminPayoutPeriod[] {
  let activeGross = 0;
  let activeCommission = 0;
  let activeDeduction = 0;
  let activeNet = 0;
  const vendorSet = new Set<string>();

  for (const order of orders) {
    if (order.paymentGateway.status === 'demo_failed') continue;
    for (const sub of order.subOrders) {
      vendorSet.add(sub.storeId);
      activeGross += sub.financials.subtotalKurus;
      activeCommission += sub.financials.adjustedPlatformCommissionKurus;
      activeDeduction +=
        sub.financials.cancelledAmountKurus + sub.financials.refundedAmountKurus;
      activeNet += sub.financials.adjustedVendorNetPayoutKurus;
    }
  }

  return [
    {
      id: 'per-2026-05-b',
      periodCode: 'HKD-2026-05B',
      label: 'Mayıs 2026 · 2. Dönem (Aktif)',
      dateRange: '16 Mayıs 2026 – 31 Mayıs 2026',
      vendorCount: vendorSet.size,
      grossTotalKurus: activeGross,
      commissionTotalKurus: activeCommission,
      deductionTotalKurus: activeDeduction,
      netPayoutTotalKurus: activeNet,
      status: 'Açık Dönem',
      simulationNote:
        'Canlı siparişlerden hesaplanan açık demo hakediş dönemidir. Gerçek banka aktarımı yapılmaz.',
      isDemoSimulation: true,
    },
    {
      id: 'per-2026-05-a',
      periodCode: 'HKD-2026-05A',
      label: 'Mayıs 2026 · 1. Dönem',
      dateRange: '01 Mayıs 2026 – 15 Mayıs 2026',
      vendorCount: 4,
      grossTotalKurus: toKurus(18450),
      commissionTotalKurus: toKurus(2214),
      deductionTotalKurus: toKurus(640),
      netPayoutTotalKurus: toKurus(15596),
      status: 'Beklemede',
      simulationNote:
        'Örnek önceki dönem mutabakat taslağı (Simülasyon — banka transferi gerçekleştirilmedi).',
      isDemoSimulation: true,
    },
  ];
}

export function buildInitialAdminCustomers(
  favoriteProductIds: string[],
  followedStoreIds: string[]
): AdminCustomerRecord[] {
  return [
    {
      id: 'cust-live-01',
      fullName: INITIAL_CUSTOMER_PROFILE.fullName,
      email: INITIAL_CUSTOMER_PROFILE.email,
      phone: INITIAL_CUSTOMER_PROFILE.phone,
      city: INITIAL_CUSTOMER_PROFILE.city,
      joinedAt: INITIAL_CUSTOMER_PROFILE.memberSince,
      emailVerified: true,
      smsEnabled: false,
      accountStatus: 'active',
      isLiveActiveCustomer: true,
      favoriteProductIds,
      followedStoreIds,
      adminNotes: [
        {
          id: 'cn-101',
          createdAt: '20 Mayıs 2026 · 11:20',
          authorName: 'Büşra Çelik',
          authorRole: 'Müşteri Destek Yetkilisi',
          text: 'Çoklu atölye siparişlerinde hediye notu hassasiyeti yüksek müşteri (Demo not).',
        },
      ],
      actionHistory: [
        {
          id: 'ch-101',
          timestamp: '10 Ocak 2025 · 14:10',
          actorName: 'Sistem (Demo)',
          actionLabel: 'E-posta doğrulaması tamamlandı (SMS kapalı)',
        },
      ],
      isDemoRecord: true,
    },
    {
      id: 'cust-demo-02',
      fullName: 'Kerem Albayrak',
      email: 'kerem.albayrak@ornek-musteri.arasta.org.tr',
      phone: '+90 532 410 88 12',
      city: 'İzmir',
      joinedAt: 'Şubat 2026',
      emailVerified: true,
      smsEnabled: false,
      accountStatus: 'active',
      isLiveActiveCustomer: false,
      favoriteProductIds: ['prod-ahsap-1', 'prod-kadin-1'],
      followedStoreIds: ['store-milas-ahsap'],
      adminNotes: [],
      actionHistory: [
        {
          id: 'ch-201',
          timestamp: '14 Şubat 2026 · 16:40',
          actorName: 'Sistem (Demo)',
          actionLabel: 'Müşteri hesabı oluşturuldu ve e-posta doğrulandı',
        },
      ],
      isDemoRecord: true,
    },
    {
      id: 'cust-demo-03',
      fullName: 'Seda Korkmaz',
      email: 'seda.korkmaz@ornek-musteri.arasta.org.tr',
      phone: '+90 544 219 04 75',
      city: 'Ankara',
      joinedAt: 'Kasım 2025',
      emailVerified: true,
      smsEnabled: false,
      accountStatus: 'suspended',
      suspensionReason:
        'Aynı kuponu çoklu test hesaplarıyla tekrarlı suistimal şüphesi nedeniyle geçici inceleme (Demo kayıt).',
      isLiveActiveCustomer: false,
      favoriteProductIds: ['prod-bebek-1'],
      followedStoreIds: ['store-bozcaada'],
      adminNotes: [
        {
          id: 'cn-301',
          createdAt: '18 Mayıs 2026 · 13:05',
          authorName: 'Merve Aydın',
          authorRole: 'Operasyon Yöneticisi',
          text: 'İnceleme tamamlandıktan sonra gerekçeli olarak yeniden etkinleştirilebilir.',
        },
      ],
      actionHistory: [
        {
          id: 'ch-301',
          timestamp: '18 Mayıs 2026 · 13:05',
          actorName: 'Merve Aydın',
          actionLabel: 'Hesap askıya alındı',
          reason:
            'Aynı kuponu çoklu test hesaplarıyla tekrarlı suistimal şüphesi nedeniyle geçici inceleme (Demo kayıt).',
        },
      ],
      isDemoRecord: true,
    },
  ];
}

export function buildInitialCmsContentItems(): AdminCmsContentItem[] {
  const storyItems: AdminCmsContentItem[] = EDITORIAL_STORIES.map((story) => ({
    id: `cms-story-${story.id}`,
    slug: story.slug,
    contentType:
      story.category === 'Ustaların Hikâyesi' ? 'artisan_editorial' : 'story',
    linkedSourceId: story.id,
    title: story.title,
    shortDescription: story.excerpt,
    bodyContent: story.bodyParagraphs.join('\n\n'),
    coverImage: story.image,
    category: story.category,
    tags: [story.location, story.category, 'ARASTA Dergi'],
    relatedStoreId: story.featuredStoreId,
    relatedProductIds: story.relatedProductIds ?? [],
    status: 'Yayında',
    publishDate: '2026-05-10',
    authorName: story.author,
    updatedAt: '18 Mayıs 2026 · 10:30',
    updatedBy: 'Ceren Ulusoy',
    isDemoRecord: true,
  }));

  const learningItems: AdminCmsContentItem[] = CRAFT_LEARNING_ITEMS.map(
    (item) => ({
      id: `cms-learn-${item.id}`,
      slug: item.slug,
      contentType:
        item.format === 'Teknik Gösterim'
          ? 'craft_technique'
          : item.format === 'Kısa Atölye Videosu'
            ? 'workshop'
            : 'learning_guide',
      linkedSourceId: item.id,
      title: item.title,
      shortDescription: item.summary,
      bodyContent: item.introParagraphs.join('\n\n'),
      coverImage: item.coverImage,
      category: item.craftArea,
      tags: [item.level, item.format, item.craftArea],
      relatedStoreId: item.storeId,
      relatedProductIds: item.relatedProductIds ?? [],
      status: 'Yayında',
      publishDate: '2026-05-12',
      authorName: item.masterName,
      updatedAt: '19 Mayıs 2026 · 14:15',
      updatedBy: 'Ceren Ulusoy',
      isDemoRecord: true,
    })
  );

  const editorialExtras: AdminCmsContentItem[] = [
    {
      id: 'cms-showcase-01',
      slug: 'yaz-sofralari-ozel-vitrin',
      contentType: 'home_showcase',
      title: 'Yaz Sofraları: Ham Keten & Zeytin Ağacı Özel Vitrini',
      shortDescription:
        'Nallıhan ipek oyaları ve Milas masif ahşap sunumlarını bir araya getiren ana sayfa kürasyonu.',
      bodyContent:
        'Doğal lifli ham keten runnerlar ve soğuk sıkım zeytinyağı ile beslenmiş servis tahtaları yaz sofralarının dingin ruhunu yansıtır.',
      coverImage: IMAGES.oliveWoodServing,
      category: 'Ana Sayfa Özel Vitrini',
      tags: ['Yaz Seçkisi', 'Sofra', 'Vitrin'],
      relatedStoreId: 'store-milas-ahsap',
      relatedProductIds: ['prod-kadin-1', 'prod-ahsap-1'],
      status: 'İncelemede',
      publishDate: '2026-06-01',
      authorName: 'Ceren Ulusoy',
      updatedAt: '23 Mayıs 2026 · 16:00',
      updatedBy: 'Ceren Ulusoy',
      isDemoRecord: true,
    },
    {
      id: 'cms-pick-01',
      slug: 'anadolu-ceyiz-seckisi-2026',
      contentType: 'editorial_pick',
      title: 'Editörün Seçimi: Nesilden Nesile Aktarılan Çeyiz Parçaları',
      shortDescription:
        'El tığı danteller, kanaviçe işlemeli keten havlular ve ipek oyalı bohça seçkisi.',
      bodyContent:
        'Geleneksel el işçiliğini modern yalınlıkla buluşturan çeyiz parçaları, atölyelerin imzalı bakım kartlarıyla hazırlanır.',
      coverImage: IMAGES.nigarCeyizBohcasi,
      category: 'Editoryal Seçki',
      tags: ['Çeyiz', 'Kadın Emeği', 'Editör Seçkisi'],
      relatedStoreId: 'store-nallihan',
      relatedProductIds: ['prod-kadin-4', 'prod-kadin-8'],
      status: 'Taslak',
      publishDate: '2026-06-10',
      authorName: 'Ceren Ulusoy',
      updatedAt: '24 Mayıs 2026 · 09:20',
      updatedBy: 'Ceren Ulusoy',
      isDemoRecord: true,
    },
  ];

  return [...editorialExtras, ...storyItems, ...learningItems];
}

export function buildInitialAdminCategories(): AdminCategoryConfig[] {
  return CATEGORIES.map((cat, idx) => ({
    id: cat.id,
    slug: cat.slug,
    name: cat.name,
    subtitle: cat.subtitle,
    subCategories: [...cat.featuredCrafts],
    displayOrder: idx + 1,
    isActive: true,
    image: cat.image,
  }));
}

export function buildInitialAdminCollections(): AdminCollectionRecord[] {
  return FEATURED_COLLECTIONS.map((col, idx) => {
    const linkedProducts = PRODUCTS.filter(
      (p) => p.categorySlug === col.categorySlug || p.storeId === col.storeId
    )
      .slice(0, 6)
      .map((p) => p.id);

    return {
      ...col,
      productIds: linkedProducts,
      isFeatured: col.editorPick || idx < 3,
      showcaseOrder: idx + 1,
      seasonalTag: col.season,
      isActive: true,
    };
  });
}

export function buildInitialAdminCampaigns(): AdminCampaignCoupon[] {
  return [
    {
      id: 'cmp-arasta10',
      code: 'ARASTA10',
      title: '%10 Hoş Geldin İndirimi (Demo)',
      description:
        'Tüm çarşı ürünlerinde geçerli %10 oranında demo hoş geldin kampanyası.',
      isActive: true,
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      discountType: 'percentage',
      discountValue: 10,
      minCartKurus: 0,
      maxDiscountKurus: toKurus(1500),
      usageLimit: 500,
      usedCount: 24,
      perUserLimit: 3,
      scopeType: 'all',
      scopeIds: [],
      createdBy: 'Selim Karahan',
      updatedAt: '01 Mayıs 2026 · 09:00',
      isDemoCampaign: true,
    },
    {
      id: 'cmp-atolye250',
      code: 'ATOLYE250',
      title: '250,00 ₺ El Emeği İndirimi (Demo)',
      description:
        '1.500,00 ₺ ve üzeri sepetlerde geçerli sabit 250,00 ₺ indirim kuponu.',
      isActive: true,
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      discountType: 'fixed_kurus',
      discountValue: toKurus(250),
      minCartKurus: toKurus(1500),
      usageLimit: 250,
      usedCount: 11,
      perUserLimit: 2,
      scopeType: 'all',
      scopeIds: [],
      createdBy: 'Merve Aydın',
      updatedAt: '05 Mayıs 2026 · 14:10',
      isDemoCampaign: true,
    },
    {
      id: 'cmp-kadin15',
      code: 'EMEK15',
      title: 'Kadın Emeği %15 Seçki İndirimi (Demo)',
      description:
        'El Emeği & Göz Nuru kategorisindeki ürünlerde geçerli, en fazla 600,00 ₺ tavanlı indirim.',
      isActive: false,
      startDate: '2026-05-01',
      endDate: '2026-09-30',
      discountType: 'percentage',
      discountValue: 15,
      minCartKurus: toKurus(1000),
      maxDiscountKurus: toKurus(600),
      usageLimit: 100,
      usedCount: 4,
      perUserLimit: 1,
      scopeType: 'category',
      scopeIds: ['kadin-emegi-ve-el-isleri'],
      createdBy: 'Emre Yalçın',
      updatedAt: '21 Mayıs 2026 · 11:30',
      isDemoCampaign: true,
    },
  ];
}

export function buildInitialCampaignUsages(
  orders: MasterOrder[]
): AdminCampaignUsageRecord[] {
  const fromOrders: AdminCampaignUsageRecord[] = orders
    .filter((o) => Boolean(o.discountCode) && o.financials.originalDiscountTotalKurus > 0)
    .map((o) => ({
      id: `use-ord-${o.id}`,
      campaignId:
        o.discountCode === 'ARASTA10'
          ? 'cmp-arasta10'
          : o.discountCode === 'ATOLYE250'
            ? 'cmp-atolye250'
            : `cmp-${(o.discountCode ?? 'auto').toLowerCase()}`,
      campaignCode: o.discountCode || 'CARSI3',
      orderNumber: o.orderNumber,
      customerName: o.shippingAddress.fullName,
      discountAppliedKurus: o.financials.originalDiscountTotalKurus,
      usedAt: o.createdAt,
      source: 'order_history',
    }));

  const demoSeed: AdminCampaignUsageRecord[] = [
    {
      id: 'use-seed-01',
      campaignId: 'cmp-arasta10',
      campaignCode: 'ARASTA10',
      orderNumber: 'ARS-2026-00912',
      customerName: 'Kerem Albayrak',
      discountAppliedKurus: toKurus(320),
      usedAt: '19 Mayıs 2026 · 16:40',
      source: 'demo_seed',
    },
    {
      id: 'use-seed-02',
      campaignId: 'cmp-atolye250',
      campaignCode: 'ATOLYE250',
      orderNumber: 'ARS-2026-00904',
      customerName: 'Elif Demir',
      discountAppliedKurus: toKurus(250),
      usedAt: '17 Mayıs 2026 · 12:15',
      source: 'demo_seed',
    },
  ];

  return [...fromOrders, ...demoSeed];
}

export function buildInitialSupportTickets(): AdminSupportTicket[] {
  const fromThreads: AdminSupportTicket[] = INITIAL_CUSTOMER_MESSAGE_THREADS.map(
    (t, idx) => ({
      id: `tkt-thread-${t.id}`,
      ticketNumber: `DST-2026-${String(410 + idx).padStart(4, '0')}`,
      subject: `${t.orderNumber} · ${t.productTitle} Hakkında Talep`,
      category: idx === 0 ? 'Sipariş' : 'İade & Anlaşmazlık',
      priority: idx === 0 ? 'Normal' : 'Yüksek',
      status: idx === 0 ? 'İşlemde' : 'Açık',
      isDispute: idx > 0,
      customerId: 'cust-live-01',
      customerName: INITIAL_CUSTOMER_PROFILE.fullName,
      customerEmail: INITIAL_CUSTOMER_PROFILE.email,
      linkedOrderNumber: t.orderNumber,
      linkedStoreId: t.storeId,
      linkedStoreName: t.storeName,
      linkedThreadId: t.id,
      assignedAdminId: 'adm-sup-07',
      assignedAdminName: 'Büşra Çelik',
      createdAt: t.lastMessageAt,
      updatedAt: t.lastMessageAt,
      messages: t.messages.map((m) => ({
        id: m.id,
        senderRole: m.sender === 'customer' ? 'customer' : 'vendor',
        senderName:
          m.sender === 'customer'
            ? INITIAL_CUSTOMER_PROFILE.fullName
            : t.artisanName,
        timestamp: m.timestamp,
        text: m.text,
        channelNote: 'Mevcut mesajlaşma dizisinden aktarıldı (Demo)',
      })),
      internalNotes: [
        {
          id: `in-${t.id}`,
          authorName: 'Büşra Çelik',
          authorRole: 'Müşteri Destek Yetkilisi',
          timestamp: '24 Mayıs 2026 · 09:50',
          text: 'Atölye ile sevkiyat takvimi teyit edildi, müşteri yanıtı bekleniyor.',
        },
      ],
      isDemoRecord: true,
    })
  );

  const extraDispute: AdminSupportTicket = {
    id: 'tkt-dispute-01',
    ticketNumber: 'DST-2026-0419',
    subject: 'Kısmi İade Kargo Paketleme Anlaşmazlığı',
    category: 'Üretici Şikâyeti',
    priority: 'Acil',
    status: 'Yanıt Bekliyor',
    isDispute: true,
    customerId: 'cust-demo-02',
    customerName: 'Kerem Albayrak',
    customerEmail: 'kerem.albayrak@ornek-musteri.arasta.org.tr',
    linkedOrderNumber: 'ARS-2026-00912',
    linkedStoreId: 'store-milas-ahsap',
    linkedStoreName: 'Milas Zeytin Ağacı & Ahşap Atölyesi',
    assignedAdminId: 'adm-ops-03',
    assignedAdminName: 'Merve Aydın',
    createdAt: '22 Mayıs 2026 · 15:10',
    updatedAt: '23 Mayıs 2026 · 11:45',
    messages: [
      {
        id: 'dm-1',
        senderRole: 'customer',
        senderName: 'Kerem Albayrak',
        timestamp: '22 Mayıs 2026 · 15:10',
        text: 'İkili setin bir parçası kargoda köşesinden çizilmiş, yalnızca hasarlı parçanın iadesini talep ediyorum.',
      },
      {
        id: 'dm-2',
        senderRole: 'admin',
        senderName: 'Merve Aydın',
        timestamp: '23 Mayıs 2026 · 11:45',
        text: 'Hasar fotoğrafı üreticiye iletildi; kısmi iade tutarı hesaplandı. Onayınız sonrası kayıt tamamlanacaktır (Demo yanıt — e-posta gönderimi yapılmaz).',
        channelNote: 'Demo Yönetim Yanıtı (E-posta gönderilmedi)',
      },
    ],
    internalNotes: [
      {
        id: 'in-disp-1',
        authorName: 'Merve Aydın',
        authorRole: 'Operasyon Yöneticisi',
        timestamp: '23 Mayıs 2026 · 11:50',
        text: 'Kısmi iade finansal etkisi yalnızca 1 adet üzerinden mahsup edilecek.',
      },
    ],
    isDemoRecord: true,
  };

  return [extraDispute, ...fromThreads];
}
