import {
  BulkQuoteStatus,
  MasterOrder,
  OrderStatus,
  ProductionTask,
  SubOrder,
  VendorOrderFilterKey,
} from '../../types/mall';

export const PROTOTYPE_TODAY_ISO = '2026-12-21';
const PROTOTYPE_TODAY_MS = new Date(2026, 11, 21, 0, 0, 0, 0).getTime();

const TR_MONTH_INDEX: Record<string, number> = {
  ocak: 0,
  şubat: 1,
  subat: 1,
  mart: 2,
  nisan: 3,
  mayıs: 4,
  mayis: 4,
  haziran: 5,
  temmuz: 6,
  ağustos: 7,
  agustos: 7,
  eylül: 8,
  eylul: 8,
  ekim: 9,
  kasım: 10,
  kasim: 10,
  aralık: 11,
  aralik: 11,
};

export interface VendorSubOrderRecord {
  masterOrder: MasterOrder;
  subOrder: SubOrder;
}

export interface SubOrderDelayInfo {
  isDelayed: boolean;
  overdueDays: number;
  reason?: string;
  dueDateIso?: string;
  linkedTask?: ProductionTask;
}

export function extractVendorSubOrders(
  orders: MasterOrder[],
  storeId: string
): VendorSubOrderRecord[] {
  const result: VendorSubOrderRecord[] = [];
  for (const masterOrder of orders) {
    for (const subOrder of masterOrder.subOrders) {
      if (subOrder.storeId === storeId) {
        result.push({ masterOrder, subOrder });
      }
    }
  }
  return result;
}

export function isLiveOrderRecord(masterOrder: MasterOrder): boolean {
  return !masterOrder.isDemoSample;
}

/**
 * Parses ISO dates ("2026-12-20"), Turkish dates ("21 Aralık 2026 · 09:15"),
 * and date ranges ("24–26 Aralık 2026") into a comparable timestamp (ms).
 * For ranges, uses the end date (target deadline).
 */
export function parseOrderDateToMs(raw?: string): number {
  if (!raw) return 0;
  const trimmed = raw.trim();

  // ISO format: YYYY-MM-DD
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    return new Date(year, month, day, 12, 0, 0, 0).getTime();
  }

  // Optional time portion: "· 09:15" or "· Az önce"
  let hour = 12;
  let minute = 0;
  if (/az önce/i.test(trimmed)) {
    hour = 23;
    minute = 59;
  } else {
    const timeMatch = trimmed.match(/(\d{1,2}):(\d{2})/);
    if (timeMatch) {
      hour = Number(timeMatch[1]);
      minute = Number(timeMatch[2]);
    }
  }

  // Cross-month range: "29 Aralık – 2 Ocak 2027" -> parse end side
  const rangeParts = trimmed.split(/[–—]/);
  const dateSegment =
    rangeParts.length > 1 && /[a-zçğıöşü]+/i.test(rangeParts[1])
      ? rangeParts[1].trim()
      : trimmed;

  // Same-month range or single date: "24–26 Aralık 2026" or "21 Aralık 2026"
  const trMatch = dateSegment.match(
    /(?:\d{1,2}\s*[–—-]\s*)?(\d{1,2})\s+([A-Za-zÇĞİÖŞÜçğıöşü]+)\s+(\d{4})/
  );
  if (trMatch) {
    const day = Number(trMatch[1]);
    const monthKey = trMatch[2].toLocaleLowerCase('tr-TR');
    const year = Number(trMatch[3]);
    const month = TR_MONTH_INDEX[monthKey];
    if (month !== undefined) {
      return new Date(year, month, day, hour, minute, 0, 0).getTime();
    }
  }

  return 0;
}

export function getProductionDurationDays(sub: SubOrder): number {
  const maxItemDays = sub.items.reduce(
    (max, item) => Math.max(max, item.deliveryDays || 0),
    0
  );
  if (maxItemDays > 0) return maxItemDays;
  const nums = sub.craftPrepLabel.match(/\d+/g);
  if (nums && nums.length > 0) {
    return Math.max(...nums.map(Number));
  }
  return 1;
}

const NON_DELAYABLE_STATUSES: OrderStatus[] = [
  'Kargoya verildi',
  'Dağıtımda',
  'Teslim edildi',
  'İptal talebi oluşturuldu',
  'İptal edildi',
  'İade talebi oluşturuldu',
  'İade sürecinde',
  'İade tamamlandı',
];

export function getSubOrderDelayInfo(
  masterOrder: MasterOrder,
  subOrder: SubOrder,
  tasks: ProductionTask[]
): SubOrderDelayInfo {
  const linkedTask = tasks.find(
    (t) =>
      t.storeId === subOrder.storeId &&
      (t.subOrderId === subOrder.id || t.orderNumber === masterOrder.orderNumber)
  );

  if (NON_DELAYABLE_STATUSES.includes(subOrder.status)) {
    return {
      isDelayed: false,
      overdueDays: 0,
      linkedTask,
    };
  }

  // Check linked production task delay flag or overdue dueDate
  if (linkedTask && linkedTask.stage !== 'Tamamlandı') {
    const taskDueMs = parseOrderDateToMs(linkedTask.dueDate);
    const diffDays =
      taskDueMs > 0
        ? Math.max(1, Math.ceil((PROTOTYPE_TODAY_MS - taskDueMs) / 86400000))
        : 1;
    if (linkedTask.isDelayed || (taskDueMs > 0 && taskDueMs < PROTOTYPE_TODAY_MS)) {
      return {
        isDelayed: true,
        overdueDays: diffDays,
        reason:
          linkedTask.note ||
          `Üretim takvimi hedef tarihi (${linkedTask.dueDate}) aşıldı.`,
        dueDateIso: linkedTask.dueDate,
        linkedTask,
      };
    }
  }

  // Fallback check against subOrder.estimatedDeliveryDate
  const deliveryMs = parseOrderDateToMs(subOrder.estimatedDeliveryDate);
  if (deliveryMs > 0 && deliveryMs < PROTOTYPE_TODAY_MS) {
    const overdueDays = Math.max(
      1,
      Math.ceil((PROTOTYPE_TODAY_MS - deliveryMs) / 86400000)
    );
    return {
      isDelayed: true,
      overdueDays,
      reason: `Tahmini teslimat tarihi (${subOrder.estimatedDeliveryDate}) geçti; öncelikli sevk önerilir.`,
      linkedTask,
    };
  }

  return {
    isDelayed: false,
    overdueDays: 0,
    linkedTask,
  };
}

export function matchesVendorOrderFilter(
  sub: SubOrder,
  filter: VendorOrderFilterKey
): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'yeni':
      return sub.status === 'Sipariş alındı';
    case 'onay-bekliyor':
      return (
        sub.status === 'Sipariş alındı' ||
        sub.status === 'Üretici onayı bekleniyor' ||
        sub.status === 'Ödeme doğrulandı' ||
        sub.status === 'Sipariş onaylandı'
      );
    case 'uretim-bekliyor':
      return sub.status === 'Üretim bekliyor';
    case 'uretimde':
      return sub.status === 'Üretimde';
    case 'hazirlaniyor':
      return sub.status === 'Hazırlandı' && sub.shippingStatus === 'Paketleme aşamasında';
    case 'kargoya-hazir':
      return sub.status === 'Hazırlandı';
    case 'kargoya-verildi':
      return sub.status === 'Kargoya verildi' || sub.status === 'Dağıtımda';
    case 'teslim-edildi':
      return sub.status === 'Teslim edildi';
    case 'iptal-iade':
      return (
        sub.status === 'İptal talebi oluşturuldu' ||
        sub.status === 'İptal edildi' ||
        sub.status === 'İade talebi oluşturuldu' ||
        sub.status === 'İade sürecinde' ||
        sub.status === 'İade tamamlandı' ||
        sub.items.some(
          (i) =>
            i.itemStatus !== 'Aktif' ||
            (i.cancelledQuantity ?? 0) > 0 ||
            (i.returnedQuantity ?? 0) > 0
        )
      );
  }
}

export function getOrderStatusBadgeClasses(status: OrderStatus): string {
  switch (status) {
    case 'Teslim edildi':
      return 'bg-[#16A34A]/10 text-[#15803D] border-[#16A34A]/30';
    case 'Kargoya verildi':
    case 'Dağıtımda':
      return 'bg-[#0284C7]/10 text-[#0369A1] border-[#0284C7]/30';
    case 'Hazırlandı':
      return 'bg-[#A58B68]/15 text-[#6E593D] border-[#A58B68]/40';
    case 'Üretimde':
      return 'bg-[#D97706]/12 text-[#B45309] border-[#D97706]/35';
    case 'Ödeme bekleniyor':
    case 'Ödeme doğrulandı':
    case 'Üretici onayı bekleniyor':
    case 'Üretim bekliyor':
    case 'Sipariş onaylandı':
    case 'Sipariş alındı':
      return 'bg-[#34312C]/8 text-[#34312C] border-[#D5C6AE]';
    case 'İptal talebi oluşturuldu':
    case 'İptal edildi':
    case 'İade talebi oluşturuldu':
    case 'İade sürecinde':
    case 'İade tamamlandı':
      return 'bg-[#DC2626]/10 text-[#B91C1C] border-[#DC2626]/30';
  }
}

export function getQuoteStatusBadgeClasses(status: BulkQuoteStatus): string {
  switch (status) {
    case 'Siparişe dönüştürüldü':
    case 'Kabul edildi':
      return 'bg-[#16A34A]/10 text-[#15803D] border-[#16A34A]/30';
    case 'Fiyat teklifi gönderildi':
    case 'Örnek fiyat teklifi hazırlandı':
      return 'bg-[#A58B68]/15 text-[#6E593D] border-[#A58B68]/40';
    case 'Üretici inceliyor':
      return 'bg-[#D97706]/12 text-[#B45309] border-[#D97706]/35';
    case 'Reddedildi':
      return 'bg-[#DC2626]/10 text-[#B91C1C] border-[#DC2626]/30';
    default:
      return 'bg-[#34312C]/8 text-[#34312C] border-[#D5C6AE]';
  }
}
