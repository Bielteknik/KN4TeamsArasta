import {
  DemoPaymentScenario,
  PaymentGatewaySlot,
  PaymentMethod,
} from '../types/mall';

export interface PaymentAuthorizationRequest {
  amountKurus: number;
  currency: 'TRY';
  method: PaymentMethod;
  installmentCount?: number;
  scenario: DemoPaymentScenario;
  customerReference?: string;
  idempotencyKey?: string;
}

export type PaymentAuthorizationResult =
  | {
      ok: true;
      state: 'succeeded';
      gatewaySlot: PaymentGatewaySlot;
    }
  | {
      ok: false;
      state: 'pending';
      errorCode: string;
      pendingTitle: string;
      pendingMessage: string;
      pendingRef: string;
      retryable: true;
    }
  | {
      ok: false;
      state: 'failed';
      errorCode: string;
      errorTitle: string;
      errorMessage: string;
      retryable: boolean;
    };

/**
 * Payment Provider Adapter Contract.
 * Live providers (iyzico, PayTR, Stripe) implement this interface via server-side
 * hosted tokenization / 3D Secure redirects without ever handling raw card numbers in client state.
 */
export interface PaymentProviderAdapter {
  readonly adapterId: 'demo-adapter' | 'iyzico' | 'paytr' | 'stripe';
  readonly displayName: string;
  readonly isDemo: boolean;
  readonly environment: 'sandbox' | 'live';
  readonly liveIntegrationConnected: boolean;
  readonly supportedMethods: PaymentMethod[];
  authorize(request: PaymentAuthorizationRequest): PaymentAuthorizationResult;
}

export interface DemoScenarioOption {
  id: DemoPaymentScenario;
  label: string;
  outcome: 'Başarılı' | 'Beklemede' | 'Başarısız';
  description: string;
}

export const DEMO_PAYMENT_SCENARIOS: DemoScenarioOption[] = [
  {
    id: 'success',
    label: 'Başarılı Test Ödemesi',
    outcome: 'Başarılı',
    description:
      'Sandbox ödeme onayını simüle eder ve üretici bazlı alt siparişleri oluşturur.',
  },
  {
    id: 'pending_verification',
    label: 'Onay Bekliyor (Bekleyen Ödeme)',
    outcome: 'Beklemede',
    description:
      '3D Secure / Havale teyidi beklenen durumu gösterir; sepetiniz korunur.',
  },
  {
    id: 'insufficient_funds',
    label: 'Yetersiz Bakiye (Başarısız Senaryo)',
    outcome: 'Başarısız',
    description:
      'Banka reddi simüle edilir; sepetiniz korunur ve sipariş oluşturulmaz.',
  },
  {
    id: '3ds_rejected',
    label: '3D Secure Doğrulama Reddi (Başarısız Senaryo)',
    outcome: 'Başarısız',
    description:
      '3DS doğrulama iptali simüle edilir; yeniden deneme uyarısı gösterilir.',
  },
  {
    id: 'timeout',
    label: 'Ödeme Sağlayıcı Zaman Aşımı (Başarısız Senaryo)',
    outcome: 'Başarısız',
    description:
      'Geçici ağ/sağlayıcı zaman aşımı simüle edilir; mükerrer çekim olmadan tekrar denenebilir.',
  },
];

export const DemoPaymentAdapter: PaymentProviderAdapter = {
  adapterId: 'demo-adapter',
  displayName: 'ARASTA Sandbox Test Ödeme Adaptörü',
  isDemo: true,
  environment: 'sandbox',
  liveIntegrationConnected: false,
  supportedMethods: ['credit-card', 'installment-card', 'bank-transfer'],

  authorize(request: PaymentAuthorizationRequest): PaymentAuthorizationResult {
    if (request.amountKurus <= 0) {
      return {
        ok: false,
        state: 'failed',
        errorCode: 'INVALID_AMOUNT',
        errorTitle: 'Geçersiz Ödeme Tutarı',
        errorMessage: 'Ödeme tutarı sıfırdan büyük olmalıdır.',
        retryable: false,
      };
    }

    if (request.scenario === 'pending_verification') {
      const pendingSuffix = Math.floor(100000 + Math.random() * 900000);
      return {
        ok: false,
        state: 'pending',
        errorCode: 'DEMO_PENDING_VERIFICATION',
        pendingTitle:
          request.method === 'bank-transfer'
            ? 'Havale / EFT Onayı Bekleniyor'
            : '3D Secure / Banka Onayı Bekleniyor',
        pendingMessage:
          request.method === 'bank-transfer'
            ? 'Test ortamında havale bildirimi beklemede olarak işaretlendi. Sepetiniz ve adres bilgileriniz korundu; işlemi doğrulayarak siparişi tamamlayabilir veya farklı bir ödeme yöntemi seçebilirsiniz.'
            : 'Test ortamında banka doğrulama yanıtı bekleniyor. Çift işlem oluşmasını önlemek için sepetiniz temizlenmedi; onayı tamamlayabilir veya yöntem değiştirebilirsiniz.',
        pendingRef: `DEMO-PEND-${pendingSuffix}`,
        retryable: true,
      };
    }

    if (request.scenario === 'insufficient_funds') {
      return {
        ok: false,
        state: 'failed',
        errorCode: 'DEMO_INSUFFICIENT_FUNDS',
        errorTitle: 'Test Ödemesi Onaylanmadı (Yetersiz Bakiye)',
        errorMessage:
          'Simüle edilen banka yanıtı: Yetersiz bakiye. Sepetiniz ve adres bilgileriniz korundu; farklı bir ödeme yöntemi veya başarılı test senaryosu ile tekrar deneyebilirsiniz.',
        retryable: true,
      };
    }

    if (request.scenario === '3ds_rejected') {
      return {
        ok: false,
        state: 'failed',
        errorCode: 'DEMO_3DS_DECLINED',
        errorTitle: '3D Secure Doğrulaması Tamamlanamadı',
        errorMessage:
          'Simüle edilen 3D Secure doğrulaması iptal edildi veya onaylanmadı. Sepetiniz korundu ve sipariş oluşturulmadı.',
        retryable: true,
      };
    }

    if (request.scenario === 'timeout') {
      return {
        ok: false,
        state: 'failed',
        errorCode: 'DEMO_GATEWAY_TIMEOUT',
        errorTitle: 'Ödeme Sağlayıcı Yanıt Vermedi (Zaman Aşımı)',
        errorMessage:
          'Simüle edilen ödeme sağlayıcı bağlantısı zaman aşımına uğradı. Hiçbir işlem kaydı alınmadı; güvenle tekrar deneyebilirsiniz.',
        retryable: true,
      };
    }

    const randomRef = Math.floor(100000 + Math.random() * 900000);
    const installments =
      request.method === 'installment-card' ? request.installmentCount || 3 : 1;

    const methodLabel =
      request.method === 'credit-card'
        ? 'Kredi / Banka Kartı (Test / Sandbox)'
        : request.method === 'installment-card'
          ? `Taksitli Kart · ${installments} Taksit (Test / Sandbox)`
          : 'Havale / EFT (Test / Sandbox)';

    return {
      ok: true,
      state: 'succeeded',
      gatewaySlot: {
        adapterId: 'demo-adapter',
        provider: 'demo-placeholder',
        status: 'demo_simulated',
        environment: 'sandbox',
        scenario: 'success',
        methodLabel,
        transactionRef: `DEMO-PAY-${randomRef}`,
        currency: 'TRY',
        authorizedAmountKurus: request.amountKurus,
        integrationNote:
          'Test/Sandbox adaptörü üzerinden simüle edildi. Gerçek kart bilgisi istenmedi ve gerçek banka tahsilatı yapılmadı.',
        installmentCount: installments,
      },
    };
  },
};

let activeAdapter: PaymentProviderAdapter = DemoPaymentAdapter;

export function getPaymentAdapter(): PaymentProviderAdapter {
  return activeAdapter;
}

export function registerPaymentAdapter(adapter: PaymentProviderAdapter): void {
  activeAdapter = adapter;
}
