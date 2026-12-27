import { PRODUCTS } from './mallData';
import {
  BulkQuoteRequest,
  CartItem,
  CustomerAddress,
  MasterOrder,
  OrderItem,
} from '../types/mall';
import {
  allocateProportionalKurus,
  buildCustomNoteSummary,
  computeSubOrderFinancials,
  fromKurus,
  PLATFORM_COMMISSION_RATE,
  recalculateMasterOrderFinancials,
  toKurus,
} from '../utils/commerce';

export const INITIAL_DEMO_ADDRESSES: CustomerAddress[] = [
  {
    id: 'addr-kadikoy',
    title: 'Ev Adresi (Kadıköy)',
    fullName: 'Selin Arslan',
    phone: '0532 418 72 90',
    city: 'İstanbul',
    district: 'Kadıköy',
    addressLine: 'Caferağa Mah. Moda Cad. No: 48 Daire: 6',
    postalCode: '34710',
    isDefault: true,
    isDefaultBilling: true,
    addressType: 'individual',
  },
  {
    id: 'addr-urla',
    title: 'Atölye / Ofis (Urla)',
    fullName: 'Selin Arslan',
    phone: '0532 418 72 90',
    city: 'İzmir',
    district: 'Urla',
    addressLine: 'Yeni Mah. Sanat Sokağı No: 14',
    postalCode: '35430',
    isDefault: false,
    isDefaultBilling: false,
    addressType: 'individual',
  },
];

export function createInitialThreeVendorCart(): CartItem[] {
  const nigarRunner = PRODUCTS.find((p) => p.id === 'prod-kadin-1') || PRODUCTS[0];
  const aylinAmigurumi = PRODUCTS.find((p) => p.id === 'prod-bebek-1') || PRODUCTS[4];
  const mehmetOlive = PRODUCTS.find((p) => p.id === 'prod-ahsap-3') || PRODUCTS[11];

  const nigarDetails = {
    selectedColor: 'Doğal Keten',
    selectedSize: '45 × 160 cm',
    customName: 'S & K',
    specialNote: 'Kenar kır çiçekleri krem ve adaçayı tonlarında işlensin.',
  };

  return [
    {
      id: 'ci-init-nigar-1',
      product: nigarRunner,
      quantity: 1,
      customNote: buildCustomNoteSummary(nigarDetails),
      orderDetails: nigarDetails,
    },
    {
      id: 'ci-init-aylin-1',
      product: aylinAmigurumi,
      quantity: 1,
      orderDetails: {
        selectedColor: 'Adaçayı Yeşili',
        selectedSize: 'Standart Oyun Seti (Ayıcık + Tilki)',
      },
    },
    {
      id: 'ci-init-mehmet-1',
      product: mehmetOlive,
      quantity: 1,
      orderDetails: {
        selectedColor: 'Doğal Keten',
        selectedSize: 'Tam Sofra Seti (6 Parça)',
      },
    },
  ];
}

function buildSampleDemoOrder(): MasterOrder {
  const prodMehmet = PRODUCTS.find((p) => p.id === 'prod-ahsap-4') || PRODUCTS[12];
  const prodNigar1 = PRODUCTS.find((p) => p.id === 'prod-kadin-4') || PRODUCTS[3];
  const prodNigar2 = PRODUCTS.find((p) => p.id === 'prod-kadin-2') || PRODUCTS[1];

  const mehmetLineKurus = toKurus(prodMehmet.price);
  const nigarLine1Kurus = toKurus(prodNigar1.price);
  const nigarLine2Kurus = toKurus(prodNigar2.price);
  const nigarSubtotalKurus = nigarLine1Kurus + nigarLine2Kurus;

  const totalDiscountKurus = toKurus(250); // ATOLYE250
  const [mehmetDiscKurus, nigarDiscKurus] = allocateProportionalKurus(
    totalDiscountKurus,
    [mehmetLineKurus, nigarSubtotalKurus]
  );
  const [nigarItem1DiscKurus, nigarItem2DiscKurus] = allocateProportionalKurus(
    nigarDiscKurus,
    [nigarLine1Kurus, nigarLine2Kurus]
  );

  const makeItem = (
    id: string,
    product: typeof prodMehmet,
    discountShareKurus: number,
    selectedColor: string,
    selectedSize: string,
    customNote?: string
  ): OrderItem => {
    const unitPriceKurus = toKurus(product.price);
    const lineTotalKurus = unitPriceKurus;
    const netRevenueKurus = Math.max(0, lineTotalKurus - discountShareKurus);
    const platformCommissionKurus = Math.round(
      netRevenueKurus * PLATFORM_COMMISSION_RATE
    );
    const vendorNetPayoutKurus = Math.max(
      0,
      netRevenueKurus - platformCommissionKurus
    );
    return {
      id,
      productId: product.id,
      productTitle: product.title,
      productImage: product.image,
      categoryLabel: product.categoryLabel,
      subCraft: product.subCraft,
      unitPrice: fromKurus(unitPriceKurus),
      unitPriceKurus,
      quantity: 1,
      lineTotal: fromKurus(lineTotalKurus),
      lineTotalKurus,
      discountShareKurus,
      netRevenueKurus,
      platformCommissionKurus,
      vendorNetPayoutKurus,
      itemStatus: 'Aktif',
      productionType: product.productionType,
      craftPrepTime: product.craftPrepTime,
      shippingTime: product.shippingTime,
      deliveryDays: product.deliveryDays,
      selectedColor,
      selectedSize,
      customNote,
    };
  };

  const mehmetItems = [
    makeItem(
      'oi-demo-1',
      prodMehmet,
      mehmetDiscKurus,
      'Doğal Keten',
      '4 Parçalı Tam Dekor Seti',
      'İsim: Arslan Ailesi · Alt yüzeye 2026 tarih kazıması'
    ),
  ];

  const nigarItems = [
    makeItem(
      'oi-demo-2',
      prodNigar1,
      nigarItem1DiscKurus,
      'Krem İpek',
      '95 × 95 cm Mevlid Boy'
    ),
    makeItem(
      'oi-demo-3',
      prodNigar2,
      nigarItem2DiscKurus,
      'Doğal Keten',
      prodNigar2.dimensions
    ),
  ];

  const mehmetShippingKurus =
    mehmetLineKurus >= toKurus(3500) ? 0 : toKurus(145);
  const nigarShippingKurus =
    nigarSubtotalKurus >= toKurus(3500) ? 0 : toKurus(145);

  const mehmetFin = computeSubOrderFinancials(mehmetItems, mehmetShippingKurus);
  const nigarFin = computeSubOrderFinancials(nigarItems, nigarShippingKurus);

  const totalPayableKurus =
    mehmetFin.payableTotalKurus + nigarFin.payableTotalKurus;

  const baseOrder: MasterOrder = {
    id: 'ord-demo-4812',
    orderNumber: 'ARS-2026-4812',
    createdAt: '14 Aralık 2026 · 14:22',
    isDemoSample: true,
    demoSourceLabel: 'Örnek Demo Sipariş',
    shippingAddress: INITIAL_DEMO_ADDRESSES[0],
    invoiceInfo: {
      sameAsShipping: true,
      invoiceType: 'individual',
      fullNameOrTitle: 'Selin Arslan',
      taxOrIdNumber: '11111111110',
      city: 'İstanbul',
      district: 'Kadıköy',
      addressLine: 'Caferağa Mah. Moda Cad. No: 48 Daire: 6',
    },
    paymentMethod: 'credit-card',
    paymentGateway: {
      adapterId: 'demo-adapter',
      provider: 'demo-placeholder',
      status: 'demo_simulated',
      scenario: 'success',
      methodLabel: 'Kredi / Banka Kartı (Demo Adaptör)',
      transactionRef: 'DEMO-PAY-481290',
      currency: 'TRY',
      authorizedAmountKurus: totalPayableKurus,
      integrationNote:
        'Örnek demo kaydıdır; gerçek kart bilgisi alınmamış ve tahsilat yapılmamıştır.',
      installmentCount: 1,
    },
    subtotal: 0,
    shippingTotal: 0,
    discountTotal: 0,
    discountCode: 'ATOLYE250',
    discountLabel: 'ATOLYE250 (250,00 ₺ El Emeği İndirimi)',
    grandTotal: 0,
    financials: {
      originalSubtotalKurus: 0,
      originalShippingTotalKurus: 0,
      originalDiscountTotalKurus: 0,
      originalGrandTotalKurus: 0,
      platformCommissionRate: PLATFORM_COMMISSION_RATE,
      originalPlatformCommissionKurus: 0,
      originalVendorNetPayoutKurus: 0,
      cancelledTotalKurus: 0,
      refundedTotalKurus: 0,
      adjustedSubtotalKurus: 0,
      adjustedShippingTotalKurus: 0,
      adjustedDiscountTotalKurus: 0,
      adjustedPlatformCommissionKurus: 0,
      adjustedVendorNetPayoutKurus: 0,
      adjustedGrandTotalKurus: 0,
    },
    subOrders: [
      {
        id: 'sub-demo-4812-1',
        subOrderNumber: 'ARS-2026-4812-01',
        masterOrderId: 'ord-demo-4812',
        storeId: 'store-milas-ahsap',
        storeName: 'Mehmet Usta Ahşap Atölyesi',
        artisanName: 'Mehmet Demirci',
        artisanCity: 'Milas, Muğla',
        artisanPortrait: prodMehmet.artisanPortrait,
        items: mehmetItems,
        subtotal: fromKurus(mehmetFin.subtotalKurus),
        shippingFee: fromKurus(mehmetFin.shippingFeeKurus),
        discountShare: fromKurus(mehmetFin.discountShareKurus),
        total: fromKurus(mehmetFin.payableTotalKurus),
        financials: mehmetFin,
        status: 'Kargoya verildi',
        productionStatus: 'Tamamlandı',
        shippingStatus: 'Kargoya verildi',
        isConsolidatedShipment: false,
        craftPrepLabel: '4–5 iş günü',
        shippingTimeLabel: '1–2 iş günü kargo',
        estimatedDeliveryDate: '22–23 Aralık 2026',
        carrierName: 'Horoz / Yurtiçi Ahşap Korumalı Kargo',
        trackingCode: 'YK-DEMO-904812TR',
        afterSalesRequests: [],
        statusHistory: [
          {
            status: 'Sipariş alındı',
            timestamp: '14 Aralık 2026 · 14:22',
            note: 'Ana sipariş altında Mehmet Usta Ahşap Atölyesi alt siparişi açıldı.',
            actorLabel: 'ARASTA Sistem',
          },
          {
            status: 'Sipariş onaylandı',
            timestamp: '14 Aralık 2026 · 15:05',
            note: 'İsim kazıma metni onaylandı ve ceviz tezgâhına alındı.',
            actorLabel: 'Mehmet Usta Ahşap Atölyesi',
          },
          {
            status: 'Üretimde',
            timestamp: '16 Aralık 2026 · 09:30',
            note: 'Kırlangıç geçme tepsi ve balmumu cila uygulaması tamamlanıyor.',
            actorLabel: 'Mehmet Usta Ahşap Atölyesi',
          },
          {
            status: 'Hazırlandı',
            timestamp: '19 Aralık 2026 · 16:40',
            note: 'Darbe emici kraft kutuda paketlendi, bakım yağı eklendi.',
            actorLabel: 'Mehmet Usta Ahşap Atölyesi',
          },
          {
            status: 'Kargoya verildi',
            timestamp: '20 Aralık 2026 · 11:15',
            note: 'Milas şubesinden İstanbul Kadıköy yönüne teslim edildi (Örnek takip).',
            actorLabel: 'Mehmet Usta Ahşap Atölyesi',
          },
        ],
      },
      {
        id: 'sub-demo-4812-2',
        subOrderNumber: 'ARS-2026-4812-02',
        masterOrderId: 'ord-demo-4812',
        storeId: 'store-nallihan',
        storeName: "Nigar'ın El İşleri",
        artisanName: 'Nigar Çetin',
        artisanCity: 'Nallıhan, Ankara',
        artisanPortrait: prodNigar1.artisanPortrait,
        items: nigarItems,
        subtotal: fromKurus(nigarFin.subtotalKurus),
        shippingFee: fromKurus(nigarFin.shippingFeeKurus),
        discountShare: fromKurus(nigarFin.discountShareKurus),
        total: fromKurus(nigarFin.payableTotalKurus),
        financials: nigarFin,
        status: 'Teslim edildi',
        productionStatus: 'Tamamlandı',
        shippingStatus: 'Teslim edildi',
        isConsolidatedShipment: true,
        craftPrepLabel: 'Stoktan hazır',
        shippingTimeLabel: '24 saatte kargo',
        estimatedDeliveryDate: '16 Aralık 2026',
        carrierName: 'Yurtiçi Kargo (Sigortalı Tekstil Paketi)',
        trackingCode: 'YK-DEMO-771024TR',
        afterSalesRequests: [],
        statusHistory: [
          {
            status: 'Sipariş alındı',
            timestamp: '14 Aralık 2026 · 14:22',
            note: 'Nigar’ın El İşleri için 2 ürün tek pakette alt sipariş oluşturuldu.',
            actorLabel: 'ARASTA Sistem',
          },
          {
            status: 'Hazırlandı',
            timestamp: '14 Aralık 2026 · 17:10',
            note: 'Ham bez kese ve bakım kartı ile özenle paketlendi.',
            actorLabel: "Nigar'ın El İşleri",
          },
          {
            status: 'Kargoya verildi',
            timestamp: '15 Aralık 2026 · 10:00',
            note: 'Nallıhan çıkış şubesinden kargoya teslim edildi.',
            actorLabel: "Nigar'ın El İşleri",
          },
          {
            status: 'Teslim edildi',
            timestamp: '16 Aralık 2026 · 13:45',
            note: 'Alıcıya teslim edildi (Örnek demo kaydı).',
            actorLabel: 'Kargo Entegrasyonu (Demo)',
          },
        ],
      },
    ],
  };

  return recalculateMasterOrderFinancials(baseOrder);
}

export const INITIAL_DEMO_ORDERS: MasterOrder[] = [buildSampleDemoOrder()];

export const INITIAL_DEMO_BULK_QUOTES: BulkQuoteRequest[] = [
  {
    id: 'bq-demo-104',
    requestNumber: 'TKL-2026-104',
    createdAt: '18 Aralık 2026 · 11:10',
    isDemoSample: true,
    productId: 'prod-dugun-3',
    productTitle: 'Lavantalı İpek Kurdeleli Nikâh Hediyeliği',
    productImage: PRODUCTS.find((p) => p.id === 'prod-dugun-3')?.image || '',
    storeId: 'store-alacati',
    storeName: "Zeynep'in Hatıra Atölyesi",
    artisanName: 'Zeynep Karaca',
    artisanCity: 'Çeşme, İzmir',
    packQty: 100,
    estimatedUnitPrice: 110,
    estimatedTotal: 11000,
    selectedColor: 'Altın Kurdele',
    selectedSize: '100 Adetlik Davet Seti',
    customName: 'Selin & Emre',
    eventDate: '12.06.2027',
    requestedDeliveryDate: '2027-06-04',
    specialNote: 'Şampanya şifon kurdele ve ıhlamur etiketli örnek teklif talebi.',
    customerName: 'Selin Arslan',
    customerContact: '0532 418 72 90',
    status: 'Üretici inceliyor',
  },
];
