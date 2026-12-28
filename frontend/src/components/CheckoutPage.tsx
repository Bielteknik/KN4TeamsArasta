import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Edit3,
  FileText,
  Landmark,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  Store,
  Trash2,
  Truck,
} from 'lucide-react';
import {
  CartItem,
  CustomerAddress,
  DemoPaymentScenario,
  InvoiceInfo,
  InvoiceType,
  MasterOrder,
  PaymentGatewaySlot,
  PaymentMethod,
} from '../types/mall';
import {
  calculateCartPricing,
  formatKurusTRY,
  getCartItemLineTotalKurus,
  validateCorporateTaxNumber,
  validateCustomerAddressDraft,
} from '../utils/commerce';
import {
  DEMO_PAYMENT_SCENARIOS,
  getPaymentAdapter,
} from '../services/paymentAdapter';

interface CheckoutPageProps {
  items: CartItem[];
  addresses: CustomerAddress[];
  discountCode: string;
  onSaveAddress: (address: CustomerAddress) => void;
  onDeleteAddress: (addressId: string) => void;
  onPlaceDemoOrder: (params: {
    shippingAddress: CustomerAddress;
    invoiceInfo: InvoiceInfo;
    paymentMethod: PaymentMethod;
    paymentGateway: PaymentGatewaySlot;
    orderNote?: string;
    idempotencyKey?: string;
  }) => Promise<MasterOrder> | MasterOrder;
  onBackToCart: () => void;
  onOpenOrders: (initialTab?: 'orders' | 'quotes', orderId?: string) => void;
  onOpenStore: (storeId: string) => void;
  onContinueShopping: () => void;
}

const EMPTY_ADDRESS: Omit<CustomerAddress, 'id'> = {
  title: '',
  fullName: '',
  phone: '',
  city: 'İstanbul',
  district: '',
  addressLine: '',
  postalCode: '',
  isDefault: false,
};

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  items,
  addresses,
  discountCode,
  onSaveAddress,
  onDeleteAddress,
  onPlaceDemoOrder,
  onBackToCart,
  onOpenOrders,
  onOpenStore,
  onContinueShopping,
}) => {
  const pricing = calculateCartPricing(items, discountCode);
  const { standardItems, bulkQuoteItems, vendorGroups } = pricing;

  const defaultShippingAddress =
    addresses.find((a) => a.isDefault) || addresses[0];
  const defaultBillingAddress =
    addresses.find((a) => a.isDefaultBilling) || defaultShippingAddress;

  // 3 Clean Stages covering:
  // 1) Teslimat Bilgileri & Adres  2) Çok Üreticili Kargo & Gönderim Özeti  3) Ödeme Yöntemi, Sipariş Özeti & Onay
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    defaultShippingAddress?.id || ''
  );

  // Address editor + per-field validation
  const [addressFormOpen, setAddressFormOpen] = useState(addresses.length === 0);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addressDraft, setAddressDraft] = useState<Omit<CustomerAddress, 'id'>>(
    EMPTY_ADDRESS
  );
  const [addressFieldErrors, setAddressFieldErrors] = useState<
    Partial<Record<keyof CustomerAddress, string>>
  >({});
  const [addressError, setAddressError] = useState<string | null>(null);

  // Delivery contact/note
  const [orderNote, setOrderNote] = useState('');

  // Billing info (synced from default billing address if defined in Hesabım -> Adreslerim)
  const [sameAsShipping, setSameAsShipping] = useState<boolean>(
    !defaultBillingAddress || defaultBillingAddress.id === defaultShippingAddress?.id
  );
  const [invoiceType, setInvoiceType] = useState<InvoiceType>(
    defaultBillingAddress?.addressType === 'corporate'
      ? 'corporate'
      : 'individual'
  );
  const [invoiceTitle, setInvoiceTitle] = useState(
    defaultBillingAddress?.companyName || ''
  );
  const [taxOrIdNumber, setTaxOrIdNumber] = useState(
    defaultBillingAddress?.taxOrIdNumber || ''
  );
  const [taxOffice, setTaxOffice] = useState(
    defaultBillingAddress?.taxOffice || ''
  );
  const [invoiceCity, setInvoiceCity] = useState(
    defaultBillingAddress?.city || 'İstanbul'
  );
  const [invoiceDistrict, setInvoiceDistrict] = useState(
    defaultBillingAddress?.district || ''
  );
  const [invoiceAddressLine, setInvoiceAddressLine] = useState(
    defaultBillingAddress?.addressLine || ''
  );

  // Payment Adapter State (ZERO raw card/CVV fields)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('credit-card');
  const [installmentCount, setInstallmentCount] = useState<number>(3);
  const [demoScenario, setDemoScenario] = useState<DemoPaymentScenario>('success');
  const [paymentStatus, setPaymentStatus] = useState<
    'idle' | 'processing' | 'pending' | 'failed' | 'succeeded'
  >('idle');
  const [pendingPayment, setPendingPayment] = useState<{
    pendingRef: string;
    pendingTitle: string;
    pendingMessage: string;
    method: PaymentMethod;
  } | null>(null);
  const [paymentFailure, setPaymentFailure] = useState<{
    errorCode: string;
    errorTitle: string;
    errorMessage: string;
  } | null>(null);

  // Contracts & duplicate protection
  const [acceptedPreInfo, setAcceptedPreInfo] = useState(false);
  const [acceptedContract, setAcceptedContract] = useState(false);
  const [showContractDetails, setShowContractDetails] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const idempotencyKeyRef = useRef<string>(
    `chk-${Date.now()}-${Math.floor(1000 + Math.random() * 8999)}`
  );

  // Confirmed order result
  const [createdOrder, setCreatedOrder] = useState<MasterOrder | null>(null);

  const activeAddress =
    addresses.find((a) => a.id === selectedAddressId) || addresses[0];
  const paymentAdapter = getPaymentAdapter();

  const openNewAddressForm = () => {
    setEditingAddressId(null);
    setAddressDraft(EMPTY_ADDRESS);
    setAddressFieldErrors({});
    setAddressError(null);
    setAddressFormOpen(true);
  };

  const openEditAddressForm = (address: CustomerAddress) => {
    setEditingAddressId(address.id);
    setAddressDraft({
      title: address.title,
      fullName: address.fullName,
      phone: address.phone,
      city: address.city,
      district: address.district,
      addressLine: address.addressLine,
      postalCode: address.postalCode,
      isDefault: address.isDefault,
      isDefaultBilling: address.isDefaultBilling,
      addressType: address.addressType,
      companyName: address.companyName,
      taxOrIdNumber: address.taxOrIdNumber,
      taxOffice: address.taxOffice,
    });
    setAddressFieldErrors({});
    setAddressError(null);
    setAddressFormOpen(true);
  };

  const handleSaveAddressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateCustomerAddressDraft(addressDraft);
    if (!validation.valid) {
      setAddressFieldErrors(validation.errors);
      setAddressError(
        validation.summaryMessage || 'Lütfen işaretli adres alanlarını kontrol edin.'
      );
      return;
    }

    const saved: CustomerAddress = {
      id: editingAddressId || `addr-${Date.now()}`,
      ...addressDraft,
      title: addressDraft.title.trim(),
      fullName: addressDraft.fullName.trim(),
      phone: addressDraft.phone.trim(),
      city: addressDraft.city.trim(),
      district: addressDraft.district.trim(),
      addressLine: addressDraft.addressLine.trim(),
      postalCode: addressDraft.postalCode.trim() || '34000',
    };
    onSaveAddress(saved);
    setSelectedAddressId(saved.id);
    setAddressFormOpen(false);
    setEditingAddressId(null);
    setAddressFieldErrors({});
    setAddressError(null);
  };

  const executeAuthorization = async (scenarioOverride?: DemoPaymentScenario) => {
    if (submittingRef.current || createdOrder) return;
    setSubmitError(null);
    setPaymentFailure(null);

    if (!activeAddress) {
      setSubmitError('Lütfen bir teslimat adresi seçin veya ekleyin.');
      setStep(1);
      return;
    }

    if (invoiceType === 'corporate') {
      if (!invoiceTitle.trim()) {
        setSubmitError('Kurumsal fatura için firma ünvanı alanını doldurun.');
        return;
      }
      if (!validateCorporateTaxNumber(taxOrIdNumber)) {
        setSubmitError(
          'Kurumsal fatura için geçerli 10 haneli Vergi Numarası veya 11 haneli TCKN girin.'
        );
        return;
      }
    }

    if (!sameAsShipping && (!invoiceAddressLine.trim() || !invoiceCity.trim())) {
      setSubmitError(
        'Farklı fatura adresi seçtiyseniz fatura şehri ve açık adresini doldurun.'
      );
      return;
    }

    if (!acceptedPreInfo || !acceptedContract) {
      setSubmitError(
        'Sipariş oluşturmak için Ön Bilgilendirme Formu ve Mesafeli Satış Sözleşmesi onaylarını işaretleyin.'
      );
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setPaymentStatus('processing');

    try {
      const targetScenario = scenarioOverride ?? demoScenario;
      const authResult = paymentAdapter.authorize({
        amountKurus: pricing.grandTotalKurus,
        currency: 'TRY',
        method: paymentMethod,
        installmentCount: paymentMethod === 'installment-card' ? installmentCount : 1,
        scenario: targetScenario,
        customerReference: activeAddress.fullName,
        idempotencyKey: idempotencyKeyRef.current,
      });

      if (!authResult.ok && authResult.state === 'pending') {
        setPaymentStatus('pending');
        setPendingPayment({
          pendingRef: authResult.pendingRef,
          pendingTitle: authResult.pendingTitle,
          pendingMessage: authResult.pendingMessage,
          method: paymentMethod,
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (!authResult.ok && authResult.state === 'failed') {
        setPaymentStatus('failed');
        setPendingPayment(null);
        setPaymentFailure({
          errorCode: authResult.errorCode,
          errorTitle: authResult.errorTitle,
          errorMessage: authResult.errorMessage,
        });
        return;
      }

      const invoiceInfo: InvoiceInfo = {
        sameAsShipping,
        invoiceType,
        fullNameOrTitle:
          invoiceType === 'corporate'
            ? invoiceTitle.trim()
            : invoiceTitle.trim() || activeAddress.fullName,
        taxOrIdNumber: taxOrIdNumber.trim() || '11111111110',
        taxOffice:
          invoiceType === 'corporate'
            ? taxOffice.trim() || 'Kadıköy V.D.'
            : undefined,
        city: sameAsShipping ? activeAddress.city : invoiceCity.trim(),
        district: sameAsShipping ? activeAddress.district : invoiceDistrict.trim(),
        addressLine: sameAsShipping
          ? activeAddress.addressLine
          : invoiceAddressLine.trim(),
      };

      const order = await onPlaceDemoOrder({
        shippingAddress: activeAddress,
        invoiceInfo,
        paymentMethod,
        paymentGateway: authResult.gatewaySlot,
        orderNote,
        idempotencyKey: idempotencyKeyRef.current,
      });

      setPaymentStatus('succeeded');
      setPendingPayment(null);
      setCreatedOrder(order);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleConfirmDemoOrder = (e: React.FormEvent) => {
    e.preventDefault();
    executeAuthorization();
  };

  // ============================================================
  // RESULT SCREEN 1: SUCCESSFUL ORDER CONFIRMATION
  // ============================================================
  if (createdOrder) {
    return (
      <div className="min-h-screen bg-[var(--theme-background)] py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="rounded-[8px] border border-[var(--theme-accent)] bg-[var(--theme-surface)] p-6 sm:p-10">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[var(--theme-border)]">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-[8px] border border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6 text-[var(--theme-accent)]" strokeWidth={1.6} />
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
                    Test / Sandbox Ödeme Onaylandı · Gerçek Tahsilat Yapılmadı
                  </p>
                  <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[var(--theme-text)] mt-1">
                    Siparişiniz Alındı: {createdOrder.orderNumber}
                  </h1>
                  <p className="text-xs text-[var(--theme-text-muted)] mt-1">
                    Sipariş Tarihi: <strong className="text-[var(--theme-text)]">{createdOrder.createdAt}</strong> · Ödeme Durumu:{' '}
                    <strong className="text-[var(--theme-success)]">Sandbox Test Onayı</strong>
                  </p>
                  <p className="text-sm text-[var(--theme-text-muted)] mt-2 leading-relaxed">
                    Siparişiniz{' '}
                    <strong className="text-[var(--theme-text)]">
                      {createdOrder.subOrders.length} farklı üretici alt siparişine
                    </strong>{' '}
                    ayrıldı. Her atölyenin hazırlık ve kargo süreci Siparişlerim ekranından bağımsız takip edilir.
                  </p>
                </div>
              </div>

              <div className="text-left sm:text-right">
                <p className="text-xs text-[var(--theme-text-muted)]">Sipariş Toplamı</p>
                <p className="tabular-nums font-editorial text-3xl font-semibold text-[var(--theme-text)]">
                  {formatKurusTRY(createdOrder.financials.originalGrandTotalKurus)}
                </p>
                <p className="tabular-nums text-[11px] text-[var(--theme-text-muted)] mt-0.5">
                  Ürün: {formatKurusTRY(createdOrder.financials.originalSubtotalKurus)} · Kargo:{' '}
                  {createdOrder.financials.originalShippingTotalKurus === 0
                    ? 'Ücretsiz'
                    : formatKurusTRY(createdOrder.financials.originalShippingTotalKurus)}
                  {createdOrder.financials.originalDiscountTotalKurus > 0
                    ? ` · İndirim: -${formatKurusTRY(
                        createdOrder.financials.originalDiscountTotalKurus
                      )}`
                    : ''}
                </p>
              </div>
            </div>

            {/* Sub-order & per-vendor product breakdown */}
            <div className="mt-6">
              <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold mb-3">
                Üretici Bazında Alt Siparişler ve Ürünler ({createdOrder.subOrders.length})
              </p>
              <div className="space-y-4">
                {createdOrder.subOrders.map((sub) => (
                  <div
                    key={sub.id}
                    className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] overflow-hidden"
                  >
                    <div className="p-4 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--theme-border)]">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={sub.artisanPortrait}
                          alt={sub.artisanName}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          decoding="async"
                          className="w-11 h-11 rounded-[8px] object-cover border border-[var(--theme-border)] shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="tabular-nums text-xs font-semibold text-[var(--theme-accent)]">
                            Alt Sipariş: {sub.subOrderNumber}
                          </p>
                          <button
                            type="button"
                            onClick={() => onOpenStore(sub.storeId)}
                            className="font-editorial text-lg font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] text-left"
                          >
                            {sub.storeName} ({sub.artisanCity})
                          </button>
                          <p className="text-xs text-[var(--theme-text-muted)]">
                            Durum: <strong className="text-[var(--theme-text)]">{sub.status}</strong> · Tahmini
                            Teslim: {sub.estimatedDeliveryDate}
                          </p>
                        </div>
                      </div>

                      <div className="text-right">
                        <p className="tabular-nums text-sm font-semibold text-[var(--theme-text)]">
                          {formatKurusTRY(sub.financials.payableTotalKurus)}
                        </p>
                        <p className="tabular-nums text-[11px] text-[var(--theme-text-muted)]">
                          Ürün: {formatKurusTRY(sub.financials.subtotalKurus)}
                          {sub.financials.discountShareKurus > 0
                            ? ` · İndirim: -${formatKurusTRY(sub.financials.discountShareKurus)}`
                            : ''}{' '}
                          · Kargo:{' '}
                          {sub.financials.shippingFeeKurus === 0
                            ? 'Ücretsiz'
                            : formatKurusTRY(sub.financials.shippingFeeKurus)}
                        </p>
                      </div>
                    </div>

                    <div className="divide-y divide-[var(--theme-border)] bg-[var(--theme-surface)]">
                      {sub.items.map((item) => (
                        <div
                          key={item.id}
                          className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={item.productImage}
                              alt={item.productTitle}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              decoding="async"
                              className="w-11 h-11 rounded-[6px] object-cover border border-[var(--theme-border)] shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-semibold text-[var(--theme-text)] truncate">
                                {item.quantity} × {item.productTitle}
                              </p>
                              <p className="text-[11px] text-[var(--theme-text-muted)] truncate">
                                {[
                                  item.selectedColor ? `Renk: ${item.selectedColor}` : null,
                                  item.selectedSize ? `Ölçü: ${item.selectedSize}` : null,
                                  `Hazırlık: ${item.craftPrepTime}`,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            </div>
                          </div>
                          <span className="tabular-nums font-semibold text-[var(--theme-text)] shrink-0">
                            {formatKurusTRY(item.lineTotalKurus)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Payment & Delivery metadata */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-[var(--theme-text-muted)]">
              <div className="p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                <p className="font-semibold text-[var(--theme-text)] mb-1">Teslimat Adresi</p>
                <p>
                  {createdOrder.shippingAddress.title} ·{' '}
                  {createdOrder.shippingAddress.fullName} ({createdOrder.shippingAddress.phone})
                </p>
                <p className="mt-0.5 text-[var(--theme-text-muted)]">
                  {createdOrder.shippingAddress.addressLine},{' '}
                  {createdOrder.shippingAddress.district} /{' '}
                  {createdOrder.shippingAddress.city} ({createdOrder.shippingAddress.postalCode})
                </p>
              </div>
              <div className="p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                <p className="font-semibold text-[var(--theme-text)] mb-1">
                  Ödeme Kaydı (Test / Sandbox Ortamı)
                </p>
                <p>{createdOrder.paymentGateway.methodLabel}</p>
                <p className="mt-0.5 text-[var(--theme-text-muted)] tabular-nums">
                  Ref: {createdOrder.paymentGateway.transactionRef} · Tutar:{' '}
                  {formatKurusTRY(createdOrder.paymentGateway.authorizedAmountKurus)}
                </p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenOrders('orders', createdOrder.orderNumber)}
                className="px-6 py-3 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors inline-flex items-center gap-2"
              >
                Sipariş Detayına Git
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onContinueShopping}
                className="px-6 py-3 rounded-[8px] border border-[var(--theme-border)] text-sm font-medium text-[var(--theme-text)] hover:border-[var(--theme-accent)] transition-colors"
              >
                Alışverişe Devam Et
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================
  // RESULT SCREEN 2: PENDING PAYMENT ALTERNATIVE VIEW
  // ============================================================
  if (pendingPayment) {
    return (
      <div className="min-h-screen bg-[var(--theme-background)] py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto">
          <div className="rounded-[8px] border border-[var(--theme-warning)] bg-[var(--theme-surface)] p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-[8px] border border-[var(--theme-warning)] bg-[var(--theme-surface-muted)] flex items-center justify-center shrink-0">
                <Clock className="w-6 h-6 text-[var(--theme-warning)]" />
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--theme-warning)] font-semibold">
                  Bekleyen İşlem · Test / Sandbox Durumu
                </p>
                <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--theme-text)] mt-1">
                  {pendingPayment.pendingTitle}
                </h1>
                <p className="text-xs text-[var(--theme-text-muted)] mt-1 tabular-nums">
                  Geçici Referans: <strong className="text-[var(--theme-text)]">{pendingPayment.pendingRef}</strong> · Tutar:{' '}
                  <strong className="text-[var(--theme-text)]">{formatKurusTRY(pricing.grandTotalKurus)}</strong>
                </p>
              </div>
            </div>

            <p className="text-sm text-[var(--theme-text-muted)] leading-relaxed">
              {pendingPayment.pendingMessage}
            </p>

            <div className="p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] text-xs text-[var(--theme-text-muted)] space-y-1">
              <p className="font-semibold text-[var(--theme-text)]">
                Sepetiniz ve Teslimat Bilgileriniz Korundu
              </p>
              <p>
                Ödeme kesinleşmeden sipariş kaydı oluşturulmadı ve sepetiniz boşaltılmadı. İşlemi başarıyla tamamlamayı test edebilir veya ödeme adımına dönebilirsiniz.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => executeAuthorization('success')}
                className="px-5 py-3 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] disabled:opacity-50 inline-flex items-center gap-2"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Ödeme Onayını Test Olarak Tamamla
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingPayment(null);
                  setPaymentStatus('idle');
                  setDemoScenario('success');
                  setStep(3);
                }}
                className="px-5 py-3 rounded-[8px] border border-[var(--theme-border)] text-xs font-medium text-[var(--theme-text)] hover:border-[var(--theme-accent)]"
              >
                Ödeme Yöntemini Değiştir
              </button>
              <button
                type="button"
                onClick={onBackToCart}
                className="px-4 py-3 text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]"
              >
                Sepete Dön
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // EMPTY STANDARD CHECKOUT GUARD
  if (standardItems.length === 0) {
    return (
      <div className="min-h-screen bg-[var(--theme-background)] py-16 px-4">
        <div className="max-w-xl mx-auto text-center p-8 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
          <h1 className="font-editorial text-3xl font-semibold text-[var(--theme-text)]">
            Ödemeye uygun standart ürün bulunmuyor
          </h1>
          <p className="text-sm text-[var(--theme-text-muted)] mt-2 leading-relaxed">
            {bulkQuoteItems.length > 0
              ? 'Sepetinizdeki toplu sipariş ürünleri standart ödeme yerine ayrı Teklif Talebi akışı ile ilerler.'
              : 'Ödeme adımına geçmek için önce sepetinize en az bir ürün ekleyin.'}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <button
              type="button"
              onClick={onBackToCart}
              className="px-5 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-sm font-medium hover:bg-[var(--theme-primary-hover)]"
            >
              Sepete Dön
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--theme-background)] pb-20">
      {/* Header & Step Progress */}
      <div className="border-b border-[var(--theme-border)] bg-[var(--theme-surface)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <button
                type="button"
                onClick={onBackToCart}
                className="inline-flex items-center gap-1.5 text-xs text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Sepete Dön
              </button>
              <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[var(--theme-text)]">
                Teslimat ve Ödeme
              </h1>
            </div>

            {/* 3-Step Checkout Stepper */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setStep(1)}
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-[8px] border transition-colors ${
                  step === 1
                    ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                    : 'border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]'
                }`}
              >
                <span className="tabular-nums font-semibold">1</span>
                <span>Teslimat &amp; Adres</span>
              </button>
              <span className="text-[var(--theme-border)]">/</span>
              <button
                type="button"
                disabled={!activeAddress}
                onClick={() => activeAddress && setStep(2)}
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-[8px] border transition-colors disabled:opacity-45 ${
                  step === 2
                    ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                    : 'border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]'
                }`}
              >
                <span className="tabular-nums font-semibold">2</span>
                <span>Kargo &amp; Gönderim Özeti</span>
              </button>
              <span className="text-[var(--theme-border)]">/</span>
              <button
                type="button"
                disabled={!activeAddress}
                onClick={() => activeAddress && setStep(3)}
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-[8px] border transition-colors disabled:opacity-45 ${
                  step === 3
                    ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                    : 'border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]'
                }`}
              >
                <span className="tabular-nums font-semibold">3</span>
                <span>Ödeme &amp; Onay</span>
              </button>
            </div>
          </div>

          {/* Mobile compact total strip */}
          <div className="mt-4 lg:hidden p-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] flex items-center justify-between text-xs">
            <span className="text-[var(--theme-text-muted)]">
              {vendorGroups.length} Üretici · {pricing.standardItemCount} Ürün
            </span>
            <span className="tabular-nums font-semibold text-sm text-[var(--theme-text)]">
              Toplam: {formatKurusTRY(pricing.grandTotalKurus)}
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT MAIN COLUMN */}
          <div className="lg:col-span-8 space-y-6">
            {step === 1 && (
              /* STEP 1: DELIVERY DETAILS & ADDRESS SELECTION */
              <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                      Adım 1 · Teslimat Bilgileri ve Adres
                    </p>
                    <h2 className="font-editorial text-2xl font-semibold text-[var(--theme-text)]">
                      Teslimat Adresi Seçimi
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={openNewAddressForm}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-[var(--theme-primary)] text-xs font-medium text-[var(--theme-text)] hover:bg-[var(--theme-primary)] hover:text-[var(--theme-on-primary)] transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Yeni Adres Ekle
                  </button>
                </div>

                {addresses.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {addresses.map((addr) => {
                      const isSelected = activeAddress?.id === addr.id;
                      return (
                        <div
                          key={addr.id}
                          onClick={() => setSelectedAddressId(addr.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedAddressId(addr.id);
                            }
                          }}
                          className={`p-4 rounded-[8px] border text-left cursor-pointer transition-colors ${
                            isSelected
                              ? 'border-[var(--theme-primary)] bg-[var(--theme-surface-muted)]'
                              : 'border-[var(--theme-border)] hover:border-[var(--theme-accent)]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <MapPin className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
                              <span className="font-semibold text-sm text-[var(--theme-text)]">
                                {addr.title}
                              </span>
                              {addr.isDefault && (
                                <span className="text-[11px] text-[var(--theme-accent)] font-medium">
                                  · Varsayılan
                                </span>
                              )}
                            </div>
                            <span
                              className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                                  : 'border-[var(--theme-accent)]'
                              }`}
                            >
                              {isSelected && <Check className="w-2.5 h-2.5" />}
                            </span>
                          </div>

                          <p className="text-xs font-medium text-[var(--theme-text)] mt-2">
                            {addr.fullName} · {addr.phone}
                          </p>
                          <p className="text-xs text-[var(--theme-text-muted)] mt-1 leading-relaxed">
                            {addr.addressLine}
                            <br />
                            {addr.district} / {addr.city} ({addr.postalCode})
                          </p>

                          <div
                            className="mt-3 pt-2.5 border-t border-[var(--theme-border)] flex items-center gap-3 text-xs"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => openEditAddressForm(addr)}
                              className="inline-flex items-center gap-1 text-[var(--theme-text)] hover:text-[var(--theme-accent)] font-medium"
                            >
                              <Edit3 className="w-3 h-3" />
                              Düzenle
                            </button>
                            {addresses.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteAddress(addr.id);
                                  if (selectedAddressId === addr.id) {
                                    const fallback = addresses.find((a) => a.id !== addr.id);
                                    if (fallback) setSelectedAddressId(fallback.id);
                                  }
                                }}
                                className="inline-flex items-center gap-1 text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)]"
                              >
                                <Trash2 className="w-3 h-3" />
                                Sil
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* ADD / EDIT ADDRESS FORM WITH FIELD VALIDATION */}
                {addressFormOpen && (
                  <form
                    onSubmit={handleSaveAddressSubmit}
                    noValidate
                    className="p-5 rounded-[8px] border border-[var(--theme-accent)] bg-[var(--theme-surface-muted)] space-y-4"
                  >
                    <h3 className="font-editorial text-xl font-semibold text-[var(--theme-text)]">
                      {editingAddressId ? 'Adresi Düzenle' : 'Yeni Teslimat Adresi'}
                    </h3>

                    {addressError && (
                      <div
                        role="alert"
                        className="p-3 rounded-[8px] border border-[var(--theme-danger)] bg-[var(--theme-surface)] text-xs text-[var(--theme-danger)] font-medium"
                      >
                        {addressError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <label className="block">
                        <span className="font-medium text-[var(--theme-text-muted)] block mb-1">
                          Adres Başlığı *
                        </span>
                        <input
                          type="text"
                          value={addressDraft.title}
                          onChange={(e) =>
                            setAddressDraft((p) => ({ ...p, title: e.target.value }))
                          }
                          placeholder="Örn. Ev Adresi / Ofis"
                          className={`w-full px-3 py-2 rounded-[8px] border bg-[var(--theme-surface)] text-[var(--theme-text)] ${
                            addressFieldErrors.title
                              ? 'border-[var(--theme-danger)]'
                              : 'border-[var(--theme-border)]'
                          }`}
                        />
                        {addressFieldErrors.title && (
                          <span className="text-[11px] text-[var(--theme-danger)] mt-1 block">
                            {addressFieldErrors.title}
                          </span>
                        )}
                      </label>

                      <label className="block">
                        <span className="font-medium text-[var(--theme-text-muted)] block mb-1">
                          Alıcı Ad Soyad *
                        </span>
                        <input
                          type="text"
                          value={addressDraft.fullName}
                          onChange={(e) =>
                            setAddressDraft((p) => ({ ...p, fullName: e.target.value }))
                          }
                          placeholder="Ad Soyad"
                          className={`w-full px-3 py-2 rounded-[8px] border bg-[var(--theme-surface)] text-[var(--theme-text)] ${
                            addressFieldErrors.fullName
                              ? 'border-[var(--theme-danger)]'
                              : 'border-[var(--theme-border)]'
                          }`}
                        />
                        {addressFieldErrors.fullName && (
                          <span className="text-[11px] text-[var(--theme-danger)] mt-1 block">
                            {addressFieldErrors.fullName}
                          </span>
                        )}
                      </label>

                      <label className="block">
                        <span className="font-medium text-[var(--theme-text-muted)] block mb-1">
                          Telefon *
                        </span>
                        <input
                          type="tel"
                          value={addressDraft.phone}
                          onChange={(e) =>
                            setAddressDraft((p) => ({ ...p, phone: e.target.value }))
                          }
                          placeholder="0532 418 72 90"
                          className={`w-full px-3 py-2 rounded-[8px] border bg-[var(--theme-surface)] text-[var(--theme-text)] ${
                            addressFieldErrors.phone
                              ? 'border-[var(--theme-danger)]'
                              : 'border-[var(--theme-border)]'
                          }`}
                        />
                        {addressFieldErrors.phone && (
                          <span className="text-[11px] text-[var(--theme-danger)] mt-1 block">
                            {addressFieldErrors.phone}
                          </span>
                        )}
                      </label>

                      <label className="block">
                        <span className="font-medium text-[var(--theme-text-muted)] block mb-1">
                          Posta Kodu (5 Hane)
                        </span>
                        <input
                          type="text"
                          maxLength={5}
                          value={addressDraft.postalCode}
                          onChange={(e) =>
                            setAddressDraft((p) => ({ ...p, postalCode: e.target.value }))
                          }
                          placeholder="34710"
                          className={`w-full px-3 py-2 rounded-[8px] border bg-[var(--theme-surface)] text-[var(--theme-text)] ${
                            addressFieldErrors.postalCode
                              ? 'border-[var(--theme-danger)]'
                              : 'border-[var(--theme-border)]'
                          }`}
                        />
                        {addressFieldErrors.postalCode && (
                          <span className="text-[11px] text-[var(--theme-danger)] mt-1 block">
                            {addressFieldErrors.postalCode}
                          </span>
                        )}
                      </label>

                      <label className="block">
                        <span className="font-medium text-[var(--theme-text-muted)] block mb-1">
                          Şehir *
                        </span>
                        <input
                          type="text"
                          value={addressDraft.city}
                          onChange={(e) =>
                            setAddressDraft((p) => ({ ...p, city: e.target.value }))
                          }
                          className={`w-full px-3 py-2 rounded-[8px] border bg-[var(--theme-surface)] text-[var(--theme-text)] ${
                            addressFieldErrors.city
                              ? 'border-[var(--theme-danger)]'
                              : 'border-[var(--theme-border)]'
                          }`}
                        />
                        {addressFieldErrors.city && (
                          <span className="text-[11px] text-[var(--theme-danger)] mt-1 block">
                            {addressFieldErrors.city}
                          </span>
                        )}
                      </label>

                      <label className="block">
                        <span className="font-medium text-[var(--theme-text-muted)] block mb-1">
                          İlçe *
                        </span>
                        <input
                          type="text"
                          value={addressDraft.district}
                          onChange={(e) =>
                            setAddressDraft((p) => ({ ...p, district: e.target.value }))
                          }
                          placeholder="Örn. Kadıköy"
                          className={`w-full px-3 py-2 rounded-[8px] border bg-[var(--theme-surface)] text-[var(--theme-text)] ${
                            addressFieldErrors.district
                              ? 'border-[var(--theme-danger)]'
                              : 'border-[var(--theme-border)]'
                          }`}
                        />
                        {addressFieldErrors.district && (
                          <span className="text-[11px] text-[var(--theme-danger)] mt-1 block">
                            {addressFieldErrors.district}
                          </span>
                        )}
                      </label>
                    </div>

                    <label className="block text-xs">
                      <span className="font-medium text-[var(--theme-text-muted)] block mb-1">
                        Açık Adres *
                      </span>
                      <textarea
                        rows={2}
                        value={addressDraft.addressLine}
                        onChange={(e) =>
                          setAddressDraft((p) => ({
                            ...p,
                            addressLine: e.target.value,
                          }))
                        }
                        placeholder="Mahalle, sokak, bina no, daire no..."
                        className={`w-full px-3 py-2 rounded-[8px] border bg-[var(--theme-surface)] text-[var(--theme-text)] ${
                          addressFieldErrors.addressLine
                            ? 'border-[var(--theme-danger)]'
                            : 'border-[var(--theme-border)]'
                        }`}
                      />
                      {addressFieldErrors.addressLine && (
                        <span className="text-[11px] text-[var(--theme-danger)] mt-1 block">
                          {addressFieldErrors.addressLine}
                        </span>
                      )}
                    </label>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 text-xs text-[var(--theme-text-muted)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(addressDraft.isDefault)}
                          onChange={(e) =>
                            setAddressDraft((p) => ({
                              ...p,
                              isDefault: e.target.checked,
                            }))
                          }
                        />
                        Varsayılan teslimat adresi olarak kaydet
                      </label>

                      <div className="flex items-center gap-2">
                        {addresses.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setAddressFormOpen(false)}
                            className="px-4 py-2 rounded-[8px] border border-[var(--theme-border)] text-xs font-medium text-[var(--theme-text-muted)]"
                          >
                            İptal
                          </button>
                        )}
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)]"
                        >
                          Adresi Kaydet
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {/* Delivery Note */}
                <div className="pt-2 border-t border-[var(--theme-border)]">
                  <label className="block text-xs">
                    <span className="font-medium text-[var(--theme-text-muted)] block mb-1.5">
                      Teslimat / Kurye Notu (Opsiyonel)
                    </span>
                    <input
                      type="text"
                      value={orderNote}
                      onChange={(e) => setOrderNote(e.target.value)}
                      placeholder="Örn. Hafta içi 18:00 sonrası teslim veya bina görevlisine bırakılabilir"
                      className="w-full px-3.5 py-2.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)]"
                    />
                  </label>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!activeAddress}
                    onClick={() => {
                      setStep(2);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="px-6 py-3 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-sm font-semibold hover:bg-[var(--theme-primary-hover)] disabled:opacity-45 inline-flex items-center gap-2 transition-colors"
                  >
                    Kargo ve Gönderim Özetine Geç
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </section>
            )}

            {step === 2 && (
              /* STEP 2: MULTI-VENDOR DELIVERY & SHIPPING SUMMARY */
              <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                      Adım 2 · Çok Üreticili Gönderim Özeti
                    </p>
                    <h2 className="font-editorial text-2xl font-semibold text-[var(--theme-text)] mt-0.5">
                      {vendorGroups.length} Ayrı Atölye Gönderisi
                    </h2>
                    <p className="text-xs text-[var(--theme-text-muted)] mt-1">
                      Hangi ürünün hangi üreticiden geldiğini, ürün bazlı tahmini hazırlık sürelerini ve atölye kargo bedellerini kontrol edin.
                    </p>
                  </div>
                </div>

                {/* Selected Delivery Address Confirmation Box */}
                {activeAddress && (
                  <div className="p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] flex flex-wrap items-start justify-between gap-3 text-xs">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.12em] text-[var(--theme-accent)] font-semibold">
                        Teslimat Adresi
                      </p>
                      <p className="font-semibold text-[var(--theme-text)] mt-1">
                        {activeAddress.title} · {activeAddress.fullName} ({activeAddress.phone})
                      </p>
                      <p className="text-[var(--theme-text-muted)] mt-0.5">
                        {activeAddress.addressLine}, {activeAddress.district} / {activeAddress.city} ({activeAddress.postalCode})
                      </p>
                      {orderNote.trim() && (
                        <p className="text-[var(--theme-text-muted)] mt-1">
                          Not: {orderNote.trim()}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="text-xs font-semibold text-[var(--theme-accent)] underline hover:text-[var(--theme-text)]"
                    >
                      Adresi Değiştir
                    </button>
                  </div>
                )}

                {/* Vendor-by-Vendor Packages with Product List */}
                <div className="space-y-4">
                  {vendorGroups.map((group, idx) => (
                    <div
                      key={group.storeId}
                      className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden"
                    >
                      <div className="px-4 py-3 bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <Store className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
                          <div>
                            <p className="font-semibold text-sm text-[var(--theme-text)]">
                              Gönderi {idx + 1} / {vendorGroups.length}: {group.storeName}
                            </p>
                            <p className="text-[11px] text-[var(--theme-text-muted)]">
                              Usta: {group.artisanName} · Çıkış: {group.artisanCity} · Taşıyıcı:{' '}
                              {group.carrierName}
                            </p>
                          </div>
                        </div>
                        <span className="tabular-nums text-xs font-semibold text-[var(--theme-text)]">
                          {group.shippingFeeKurus === 0
                            ? 'Ücretsiz Kargo'
                            : `${formatKurusTRY(group.shippingFeeKurus)} Kargo`}
                        </span>
                      </div>

                      {/* Items belonging to this vendor */}
                      <div className="divide-y divide-[var(--theme-border)]">
                        {group.items.map((item) => (
                          <div
                            key={item.id}
                            className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={item.product.image}
                                alt={item.product.title}
                                referrerPolicy="no-referrer"
                                loading="lazy"
                                decoding="async"
                                className="w-12 h-12 rounded-[6px] object-cover border border-[var(--theme-border)] shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="font-semibold text-[var(--theme-text)] truncate">
                                  {item.quantity} × {item.product.title}
                                </p>
                                <p className="text-[11px] text-[var(--theme-text-muted)] mt-0.5">
                                  {item.product.productionType} · Tahmini hazırlık:{' '}
                                  <strong className="text-[var(--theme-text)]">
                                    {item.product.craftPrepTime}
                                  </strong>{' '}
                                  · Tahmini kargo: {item.product.shippingTime}
                                </p>
                                {item.customNote && (
                                  <p className="text-[11px] text-[var(--theme-text-muted)] truncate mt-0.5">
                                    {item.customNote}
                                  </p>
                                )}
                              </div>
                            </div>
                            <span className="tabular-nums font-semibold text-[var(--theme-text)] shrink-0">
                              {formatKurusTRY(getCartItemLineTotalKurus(item))}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="px-4 py-2.5 bg-[var(--theme-surface-muted)] border-t border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--theme-text-muted)]">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                          <span className="inline-flex items-center gap-1">
                            <Package className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                            Tahmini hazırlık: {group.craftPrepLabel}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Truck className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                            Tahmini teslimat aralığı: {group.estimatedDeliveryRange}
                          </span>
                        </div>
                        <span className="tabular-nums font-semibold text-[var(--theme-text)]">
                          Gönderi Toplamı: {formatKurusTRY(group.payableTotalKurus)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <p className="text-[11px] text-[var(--theme-text-muted)] leading-relaxed">
                  Not: Teslimat tarihleri ve hazırlık süreleri ürün kartlarındaki atölye beyanlarına dayalı tahmini aralıklardır; canlı kargo takip entegrasyonu sipariş oluşturulduktan sonra üretici paneli üzerinden girilir.
                </p>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] border border-[var(--theme-border)] text-xs font-medium text-[var(--theme-text)] hover:border-[var(--theme-accent)]"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Adrese Dön
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStep(3);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="px-6 py-3 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-sm font-semibold hover:bg-[var(--theme-primary-hover)] inline-flex items-center gap-2 transition-colors"
                  >
                    Ödeme ve Onay Adımına Geç
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </section>
            )}

            {step === 3 && (
              /* STEP 3: BILLING, SANDBOX PAYMENT ADAPTER & ORDER CONFIRMATION */
              <form onSubmit={handleConfirmDemoOrder} className="space-y-6">
                {/* INVOICE / BILLING SECTION */}
                <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                      Adım 3 · Fatura ve Ödeme
                    </p>
                    <h2 className="font-editorial text-2xl font-semibold text-[var(--theme-text)]">
                      Fatura Türü ve Adresi
                    </h2>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => setInvoiceType('individual')}
                      className={`px-4 py-2.5 rounded-[8px] border text-xs font-medium transition-colors ${
                        invoiceType === 'individual'
                          ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                          : 'border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]'
                      }`}
                    >
                      Bireysel Fatura
                    </button>
                    <button
                      type="button"
                      onClick={() => setInvoiceType('corporate')}
                      className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] border text-xs font-medium transition-colors ${
                        invoiceType === 'corporate'
                          ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                          : 'border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]'
                      }`}
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      Kurumsal Fatura
                    </button>
                  </div>

                  {invoiceType === 'corporate' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
                      <label className="block">
                        <span className="font-medium text-[var(--theme-text-muted)] block mb-1">
                          Firma Ünvanı *
                        </span>
                        <input
                          type="text"
                          value={invoiceTitle}
                          onChange={(e) => setInvoiceTitle(e.target.value)}
                          placeholder="Örn. Karahan Tasarım Ltd. Şti."
                          className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)]"
                        />
                      </label>
                      <label className="block">
                        <span className="font-medium text-[var(--theme-text-muted)] block mb-1">
                          Vergi Numarası (10/11 Hane) *
                        </span>
                        <input
                          type="text"
                          value={taxOrIdNumber}
                          onChange={(e) => setTaxOrIdNumber(e.target.value)}
                          placeholder="10 haneli vergi no"
                          className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)]"
                        />
                      </label>
                      <label className="block">
                        <span className="font-medium text-[var(--theme-text-muted)] block mb-1">
                          Vergi Dairesi
                        </span>
                        <input
                          type="text"
                          value={taxOffice}
                          onChange={(e) => setTaxOffice(e.target.value)}
                          placeholder="Örn. Kadıköy V.D."
                          className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)]"
                        />
                      </label>
                    </div>
                  )}

                  <label className="inline-flex items-center gap-2 text-xs text-[var(--theme-text)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sameAsShipping}
                      onChange={(e) => setSameAsShipping(e.target.checked)}
                    />
                    Fatura adresim seçili teslimat adresimle aynı ({activeAddress?.title})
                  </label>

                  {!sameAsShipping && (
                    <div className="space-y-3 pt-1">
                      {addresses.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="text-[var(--theme-text-muted)]">
                            Kayıtlı adresten doldur:
                          </span>
                          {addresses.map((addr) => (
                            <button
                              key={addr.id}
                              type="button"
                              onClick={() => {
                                setInvoiceCity(addr.city);
                                setInvoiceDistrict(addr.district);
                                setInvoiceAddressLine(addr.addressLine);
                                if (addr.addressType === 'corporate') {
                                  setInvoiceType('corporate');
                                  setInvoiceTitle(addr.companyName || '');
                                  setTaxOrIdNumber(addr.taxOrIdNumber || '');
                                  setTaxOffice(addr.taxOffice || '');
                                }
                              }}
                              className="px-2.5 py-1 rounded-[6px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] text-[var(--theme-text)] hover:border-[var(--theme-accent)] font-medium"
                            >
                              {addr.title}
                              {addr.isDefaultBilling ? ' (Fatura)' : ''}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <label className="block">
                          <span className="font-medium text-[var(--theme-text-muted)] block mb-1">
                            Fatura Şehri *
                          </span>
                          <input
                            type="text"
                            value={invoiceCity}
                            onChange={(e) => setInvoiceCity(e.target.value)}
                            className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)]"
                          />
                        </label>
                        <label className="block">
                          <span className="font-medium text-[var(--theme-text-muted)] block mb-1">
                            Fatura İlçesi
                          </span>
                          <input
                            type="text"
                            value={invoiceDistrict}
                            onChange={(e) => setInvoiceDistrict(e.target.value)}
                            className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)]"
                          />
                        </label>
                        <label className="block sm:col-span-2">
                          <span className="font-medium text-[var(--theme-text-muted)] block mb-1">
                            Fatura Açık Adresi *
                          </span>
                          <textarea
                            rows={2}
                            value={invoiceAddressLine}
                            onChange={(e) => setInvoiceAddressLine(e.target.value)}
                            className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)]"
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </section>

                {/* SANDBOX PAYMENT ADAPTER SECTION (NO RAW CARD INPUTS) */}
                <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                        Ödeme Ortamı: {paymentAdapter.environment === 'live' ? 'Canlı POS' : 'Test / Sandbox'} · Kart Verisi Saklanmaz
                      </p>
                      <h2 className="font-editorial text-2xl font-semibold text-[var(--theme-text)]">
                        Ödeme Yöntemi Seçimi
                      </h2>
                    </div>
                    <span className="text-xs font-medium text-[var(--theme-text-muted)]">
                      Durum:{' '}
                      <strong className="text-[var(--theme-text)]">
                        {paymentStatus === 'idle'
                          ? 'Seçim Bekleniyor'
                          : paymentStatus === 'processing'
                            ? 'İşleniyor'
                            : paymentStatus === 'failed'
                              ? 'Başarısız'
                              : paymentStatus === 'pending'
                                ? 'Onay Bekleniyor'
                                : 'Onaylandı'}
                      </strong>
                    </span>
                  </div>

                  {/* Sandbox vs Live Environment Clarity */}
                  <div className="p-4 rounded-[8px] border border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] flex items-start gap-3 text-xs text-[var(--theme-text-muted)]">
                    <ShieldCheck className="w-4 h-4 text-[var(--theme-accent)] shrink-0 mt-0.5" />
                    <div className="space-y-1 leading-relaxed">
                      <p>
                        <strong className="text-[var(--theme-text)]">Test / Sandbox Ayrımı:</strong> Aktif adaptör{' '}
                        <strong className="text-[var(--theme-text)]">{paymentAdapter.displayName}</strong> üzerinden çalışır. Canlı sanal POS sağlayıcısı ({' '}
                        iyzico / PayTR / Stripe) bağlı olmadığı için gerçek kart numarası/CVV istenmez ve gerçek banka tahsilatı yapılmaz.
                      </p>
                    </div>
                  </div>

                  {/* Supported Payment Methods */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {paymentAdapter.supportedMethods.includes('credit-card') && (
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('credit-card');
                          setPaymentFailure(null);
                          setPaymentStatus('idle');
                        }}
                        className={`p-3.5 rounded-[8px] border text-left transition-colors ${
                          paymentMethod === 'credit-card'
                            ? 'border-[var(--theme-primary)] bg-[var(--theme-surface-muted)]'
                            : 'border-[var(--theme-border)] hover:border-[var(--theme-accent)]'
                        }`}
                      >
                        <CreditCard className="w-4 h-4 text-[var(--theme-accent)] mb-1.5" />
                        <p className="text-xs font-semibold text-[var(--theme-text)]">
                          Kredi / Banka Kartı
                        </p>
                        <p className="text-[11px] text-[var(--theme-text-muted)] mt-0.5">
                          Tek çekim · Sandbox
                        </p>
                      </button>
                    )}

                    {paymentAdapter.supportedMethods.includes('installment-card') && (
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('installment-card');
                          setPaymentFailure(null);
                          setPaymentStatus('idle');
                        }}
                        className={`p-3.5 rounded-[8px] border text-left transition-colors ${
                          paymentMethod === 'installment-card'
                            ? 'border-[var(--theme-primary)] bg-[var(--theme-surface-muted)]'
                            : 'border-[var(--theme-border)] hover:border-[var(--theme-accent)]'
                        }`}
                      >
                        <CreditCard className="w-4 h-4 text-[var(--theme-accent)] mb-1.5" />
                        <p className="text-xs font-semibold text-[var(--theme-text)]">
                          Taksitli Kart
                        </p>
                        <p className="text-[11px] text-[var(--theme-text-muted)] mt-0.5">
                          3 veya 6 taksit · Sandbox
                        </p>
                      </button>
                    )}

                    {paymentAdapter.supportedMethods.includes('bank-transfer') && (
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('bank-transfer');
                          setPaymentFailure(null);
                          setPaymentStatus('idle');
                        }}
                        className={`p-3.5 rounded-[8px] border text-left transition-colors ${
                          paymentMethod === 'bank-transfer'
                            ? 'border-[var(--theme-primary)] bg-[var(--theme-surface-muted)]'
                            : 'border-[var(--theme-border)] hover:border-[var(--theme-accent)]'
                        }`}
                      >
                        <Landmark className="w-4 h-4 text-[var(--theme-accent)] mb-1.5" />
                        <p className="text-xs font-semibold text-[var(--theme-text)]">
                          Havale / EFT
                        </p>
                        <p className="text-[11px] text-[var(--theme-text-muted)] mt-0.5">
                          Test havale bildirimi
                        </p>
                      </button>
                    )}
                  </div>

                  {paymentMethod === 'installment-card' && (
                    <div className="p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] space-y-2">
                      <p className="text-xs font-semibold text-[var(--theme-text)]">
                        Örnek Taksit Planı (Kuruş Hassasiyetli)
                      </p>
                      {[3, 6].map((cnt) => {
                        const monthlyKurus = Math.round(pricing.grandTotalKurus / cnt);
                        return (
                          <label
                            key={cnt}
                            className="flex items-center justify-between p-2.5 rounded-[6px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-2">
                              <input
                                type="radio"
                                name="installmentCount"
                                checked={installmentCount === cnt}
                                onChange={() => setInstallmentCount(cnt)}
                              />
                              <strong className="text-[var(--theme-text)]">{cnt} Taksit</strong>
                              <span className="text-[var(--theme-text-muted)]">(Örnek plan)</span>
                            </span>
                            <span className="tabular-nums font-semibold text-[var(--theme-text)]">
                              {formatKurusTRY(monthlyKurus)} / ay
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {paymentMethod === 'bank-transfer' && (
                    <div className="p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] text-xs text-[var(--theme-text-muted)] space-y-1">
                      <p className="font-semibold text-[var(--theme-text)]">
                        Sandbox Havale / EFT Bilgilendirmesi
                      </p>
                      <p>
                        Havale/EFT işleminde banka onayı bekleniyorsa “Onay Bekliyor” senaryosuyla bekleme durumunu test edebilirsiniz. Gerçek IBAN transferi yapılmaz.
                      </p>
                    </div>
                  )}

                  {/* Scenario Simulator */}
                  <div className="pt-2 border-t border-[var(--theme-border)] space-y-2.5">
                    <p className="text-xs font-semibold text-[var(--theme-text)]">
                      Test Edilecek Ödeme Sonuç Senaryosu (Sandbox)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {DEMO_PAYMENT_SCENARIOS.map((sc) => {
                        const selected = demoScenario === sc.id;
                        return (
                          <label
                            key={sc.id}
                            className={`p-3 rounded-[8px] border text-xs cursor-pointer transition-colors ${
                              selected
                                ? 'border-[var(--theme-primary)] bg-[var(--theme-surface-muted)]'
                                : 'border-[var(--theme-border)] hover:border-[var(--theme-accent)]'
                            }`}
                          >
                            <div className="flex items-start gap-2">
                              <input
                                type="radio"
                                name="demoPaymentScenario"
                                checked={selected}
                                onChange={() => {
                                  setDemoScenario(sc.id);
                                  setPaymentFailure(null);
                                  setPaymentStatus('idle');
                                }}
                                className="mt-0.5"
                              />
                              <div>
                                <p className="font-semibold text-[var(--theme-text)]">
                                  {sc.label}
                                </p>
                                <p className="text-[11px] text-[var(--theme-text-muted)] mt-0.5 leading-snug">
                                  {sc.description}
                                </p>
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Failed Payment Feedback */}
                  {paymentFailure && (
                    <div
                      role="alert"
                      className="p-4 rounded-[8px] border border-[var(--theme-danger)] bg-[var(--theme-surface-muted)] text-xs space-y-2"
                    >
                      <div className="flex items-center gap-2 font-semibold text-[var(--theme-danger)]">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{paymentFailure.errorTitle}</span>
                      </div>
                      <p className="text-[var(--theme-text-muted)] leading-relaxed">
                        {paymentFailure.errorMessage}
                      </p>
                      <p className="text-[11px] text-[var(--theme-text-muted)] tabular-nums">
                        Hata Kodu: {paymentFailure.errorCode} · Sepetiniz ve adres seçiminiz eksiksiz korundu.
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => executeAuthorization('success')}
                          className="px-3.5 py-2 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] font-semibold hover:bg-[var(--theme-primary-hover)]"
                        >
                          Başarılı Test ile Tekrar Dene
                        </button>
                        <button
                          type="button"
                          onClick={onBackToCart}
                          className="px-3.5 py-2 rounded-[8px] border border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-accent)]"
                        >
                          Sepete Dön
                        </button>
                      </div>
                    </div>
                  )}
                </section>

                {/* CONTRACTS & IDEMPOTENT CONFIRMATION */}
                <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-editorial text-xl font-semibold text-[var(--theme-text)] flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[var(--theme-accent)]" />
                      Sipariş Özeti Onayı ve Sözleşmeler
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowContractDetails((v) => !v)}
                      className="text-xs font-medium text-[var(--theme-accent)] underline hover:text-[var(--theme-text)]"
                    >
                      {showContractDetails ? 'Özeti Gizle' : 'Sözleşme Özetini Oku'}
                    </button>
                  </div>

                  {showContractDetails && (
                    <div className="p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] text-xs text-[var(--theme-text-muted)] space-y-2 leading-relaxed">
                      <p>
                        <strong>1. Çok Satıcılı Teslimat:</strong> Sepetinizdeki her üretici için ayrı bir alt sipariş oluşturulur ve ürünler ilgili ustanın atölyesinden gönderilir.
                      </p>
                      <p>
                        <strong>2. Üretim ve Kargo Süresi:</strong> Hazır ürünler kısa sürede kargolanır; sipariş üzerine veya kişiye özel el emeği ürünlerde üretim süresi kargo süresine eklenir.
                      </p>
                      <p>
                        <strong>3. İptal ve İade:</strong> Bir üreticinin iptal veya iade işlemi diğer üreticilerin alt siparişlerini etkilemez.
                      </p>
                    </div>
                  )}

                  <div className="space-y-2.5 text-xs text-[var(--theme-text)]">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={acceptedPreInfo}
                        onChange={(e) => setAcceptedPreInfo(e.target.checked)}
                        className="mt-0.5"
                      />
                      <span>
                        <strong>Ön Bilgilendirme Formu</strong>’nu, üretici bazlı tahmini teslimat sürelerini ve kargo tutarlarını okudum, onaylıyorum.
                      </span>
                    </label>
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={acceptedContract}
                        onChange={(e) => setAcceptedContract(e.target.checked)}
                        className="mt-0.5"
                      />
                      <span>
                        <strong>Mesafeli Satış Sözleşmesi</strong>’ni ve bu ekranın gerçek kart bilgisi almayan Test / Sandbox ödeme ortamı olduğunu onaylıyorum.
                      </span>
                    </label>
                  </div>

                  {submitError && (
                    <p role="alert" className="text-xs text-[var(--theme-danger)] font-medium">
                      {submitError}
                    </p>
                  )}

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] border border-[var(--theme-border)] text-xs font-medium text-[var(--theme-text)] hover:border-[var(--theme-accent)]"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Gönderim Özetine Dön
                    </button>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-7 py-3.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-sm font-semibold hover:bg-[var(--theme-primary-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-2"
                    >
                      {isSubmitting
                        ? 'İşlem Tamamlanıyor...'
                        : `Siparişi Onayla (Test · ${formatKurusTRY(pricing.grandTotalKurus)})`}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </section>
              </form>
            )}
          </div>

          {/* RIGHT COLUMN: PERSISTENT ORDER SUMMARY (EXACT SAME CALCULATOR) */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24">
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
                Sipariş Özeti
              </p>
              <h2 className="font-editorial text-2xl font-semibold text-[var(--theme-text)] mt-0.5">
                {vendorGroups.length} Üretici · {pricing.standardItemCount} Ürün
              </h2>

              <div className="mt-4 divide-y divide-[var(--theme-border)] max-h-72 overflow-y-auto pr-1">
                {vendorGroups.map((group) => (
                  <div key={group.storeId} className="py-3 first:pt-0">
                    <div className="flex items-center justify-between text-xs">
                      <p className="font-semibold text-[var(--theme-accent)] truncate pr-2">
                        {group.storeName}
                      </p>
                      <span className="tabular-nums text-[11px] text-[var(--theme-text-muted)] shrink-0">
                        {group.shippingFeeKurus === 0
                          ? 'Ücretsiz'
                          : formatKurusTRY(group.shippingFeeKurus)}
                      </span>
                    </div>
                    <div className="mt-1.5 space-y-1.5">
                      {group.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-start justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="text-[var(--theme-text)] font-medium truncate">
                              {item.quantity} × {item.product.title}
                            </p>
                            {item.orderDetails?.customName && (
                              <p className="text-[11px] text-[var(--theme-text-muted)] truncate">
                                Kişiselleştirme: {item.orderDetails.customName}
                              </p>
                            )}
                          </div>
                          <span className="tabular-nums text-[var(--theme-text)] shrink-0">
                            {formatKurusTRY(getCartItemLineTotalKurus(item))}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 pt-4 border-t border-[var(--theme-border)] space-y-2 text-xs">
                <div className="flex items-center justify-between text-[var(--theme-text-muted)]">
                  <span>Ürün Ara Toplamı</span>
                  <span className="tabular-nums font-medium text-[var(--theme-text)]">
                    {formatKurusTRY(pricing.subtotalKurus)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[var(--theme-text-muted)]">
                  <span>Üretici Bazlı Kargo ({vendorGroups.length} paket)</span>
                  <span className="tabular-nums font-medium text-[var(--theme-text)]">
                    {pricing.shippingTotalKurus === 0
                      ? 'Ücretsiz'
                      : formatKurusTRY(pricing.shippingTotalKurus)}
                  </span>
                </div>
                {pricing.discountTotalKurus > 0 && (
                  <div className="flex items-center justify-between text-[var(--theme-success)]">
                    <span className="pr-2">{pricing.discountLabel}</span>
                    <span className="tabular-nums font-semibold shrink-0">
                      -{formatKurusTRY(pricing.discountTotalKurus)}
                    </span>
                  </div>
                )}

                <div className="pt-3 border-t border-[var(--theme-border)] flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-[var(--theme-text)]">
                    Genel Toplam
                  </span>
                  <span className="tabular-nums font-editorial text-3xl font-semibold text-[var(--theme-text)]">
                    {formatKurusTRY(pricing.grandTotalKurus)}
                  </span>
                </div>
              </div>

              {activeAddress && (
                <div className="mt-4 pt-4 border-t border-[var(--theme-border)] text-[11px] text-[var(--theme-text-muted)]">
                  <p className="font-semibold text-[var(--theme-text)] mb-0.5">
                    Seçili Teslimat Adresi
                  </p>
                  <p>
                    {activeAddress.title} — {activeAddress.district} / {activeAddress.city}
                  </p>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
