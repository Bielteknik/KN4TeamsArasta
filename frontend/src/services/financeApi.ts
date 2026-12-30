import { apiGet, apiPost, PagedApiResponse } from './apiClient';

export type BackendVendorPayoutStatus =
  | 'Draft'
  | 'Calculated'
  | 'PendingApproval'
  | 'Approved'
  | 'Processing'
  | 'Paid'
  | 'Failed'
  | 'Cancelled';

export interface BackendFinanceOverviewDto {
  totalOrderPaymentsKurus: number;
  totalPlatformCommissionKurus: number;
  totalVendorPayableKurus: number;
  totalRefundsKurus: number;
  totalCommissionReversalsKurus: number;
  pendingApprovalPayoutsCount: number;
  pendingApprovalNetKurus: number;
  paidPayoutsNetKurus: number;
  unresolvedDiscrepanciesCount: number;
}

export interface BackendPayoutPeriodDto {
  id: string;
  periodCode: string;
  startDateUtc: string;
  endDateUtc: string;
  status: 'Open' | 'Calculated' | 'Closed';
  createdAtUtc: string;
  closedAtUtc?: string | null;
}

export interface BackendVendorPayoutItemDto {
  id: string;
  subOrderId: string;
  financeLedgerEntryId: string;
  amountKurus: number;
  entryType: string;
  createdAtUtc: string;
}

export interface BackendVendorPayoutSummaryDto {
  id: string;
  vendorId: string;
  payoutPeriodId: string;
  grossSalesKurus: number;
  commissionKurus: number;
  refundAmountKurus: number;
  adjustmentAmountKurus: number;
  netPayableKurus: number;
  currency: string;
  status: BackendVendorPayoutStatus;
  paymentReference?: string | null;
  createdAtUtc: string;
  calculatedAtUtc?: string | null;
  approvedAtUtc?: string | null;
  paidAtUtc?: string | null;
}

export interface BackendVendorPayoutDetailDto extends BackendVendorPayoutSummaryDto {
  operatorNote?: string | null;
  failureReason?: string | null;
  approvedBy?: string | null;
  paidBy?: string | null;
  rowVersion: number;
  items: BackendVendorPayoutItemDto[];
}

export interface BackendFinanceReconciliationDto {
  id: string;
  reconciliationCode: string;
  periodId?: string | null;
  status: 'Pending' | 'Matched' | 'DiscrepancyFound' | 'Resolved';
  expectedAmountKurus: number;
  actualAmountKurus: number;
  differenceAmountKurus: number;
  findingsJson: string;
  notes?: string | null;
  createdAtUtc: string;
  completedAtUtc?: string | null;
  rowVersion: number;
}

export interface BackendFinanceLedgerEntryDto {
  id: string;
  masterOrderId: string;
  subOrderId?: string | null;
  storeId?: string | null;
  transactionType: string;
  direction: string;
  amountKurus: number;
  currency: string;
  referenceKey: string;
  correlationId: string;
  description: string;
  occurredAtUtc: string;
}

export const PAYOUT_STATUS_ENUM_INDEX: Record<BackendVendorPayoutStatus, number> = {
  Draft: 0,
  Calculated: 1,
  PendingApproval: 2,
  Approved: 3,
  Processing: 4,
  Paid: 5,
  Failed: 6,
  Cancelled: 7,
};

export function getAdminFinanceOverview(): Promise<BackendFinanceOverviewDto> {
  return apiGet<BackendFinanceOverviewDto>('/admin/finance/overview');
}

export function listAdminPayoutPeriods(): Promise<BackendPayoutPeriodDto[]> {
  return apiGet<BackendPayoutPeriodDto[]>('/admin/finance/payout-periods');
}

export function createAdminPayoutPeriod(payload: {
  periodCode: string;
  startDateUtc: string;
  endDateUtc: string;
}): Promise<BackendPayoutPeriodDto> {
  return apiPost<BackendPayoutPeriodDto>('/admin/finance/payout-periods', payload);
}

export function listAdminVendorPayouts(params: {
  status?: BackendVendorPayoutStatus;
  vendorId?: string;
  periodId?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<PagedApiResponse<BackendVendorPayoutSummaryDto>> {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', String(PAYOUT_STATUS_ENUM_INDEX[params.status]));
  if (params.vendorId) qs.set('vendorId', params.vendorId);
  if (params.periodId) qs.set('periodId', params.periodId);
  qs.set('page', String(params.page ?? 1));
  qs.set('pageSize', String(params.pageSize ?? 20));
  return apiGet<PagedApiResponse<BackendVendorPayoutSummaryDto>>(`/admin/finance/payouts?${qs.toString()}`);
}

export function getAdminVendorPayoutById(id: string): Promise<BackendVendorPayoutDetailDto> {
  return apiGet<BackendVendorPayoutDetailDto>(`/admin/finance/payouts/${id}`);
}

export function createAdminVendorPayout(payload: {
  vendorId: string;
  payoutPeriodId: string;
  adjustmentAmountKurus?: number;
  operatorNote?: string;
}): Promise<BackendVendorPayoutDetailDto> {
  return apiPost<BackendVendorPayoutDetailDto>('/admin/finance/payouts', payload);
}

export function calculateAdminVendorPayout(
  id: string,
  payload: { adjustmentAmountKurus?: number; operatorNote?: string; rowVersion?: number } = {}
): Promise<BackendVendorPayoutDetailDto> {
  return apiPost<BackendVendorPayoutDetailDto>(`/admin/finance/payouts/${id}/calculate`, payload);
}

export function submitAdminVendorPayout(id: string): Promise<BackendVendorPayoutDetailDto> {
  return apiPost<BackendVendorPayoutDetailDto>(`/admin/finance/payouts/${id}/submit`);
}

export function approveAdminVendorPayout(
  id: string,
  payload: { reason?: string; rowVersion?: number } = {}
): Promise<BackendVendorPayoutDetailDto> {
  return apiPost<BackendVendorPayoutDetailDto>(`/admin/finance/payouts/${id}/approve`, payload);
}

export function markAdminVendorPayoutPaid(
  id: string,
  payload: { paymentReference: string; operatorNote?: string; rowVersion?: number }
): Promise<BackendVendorPayoutDetailDto> {
  return apiPost<BackendVendorPayoutDetailDto>(`/admin/finance/payouts/${id}/mark-paid`, payload);
}

export function listAdminReconciliations(): Promise<BackendFinanceReconciliationDto[]> {
  return apiGet<BackendFinanceReconciliationDto[]>('/admin/finance/reconciliations');
}

export function runAdminReconciliation(payload: {
  reconciliationCode: string;
  periodId?: string | null;
  notes?: string;
}): Promise<BackendFinanceReconciliationDto> {
  return apiPost<BackendFinanceReconciliationDto>('/admin/finance/reconciliations', payload);
}

export function listAdminFinanceLedger(params: {
  page?: number;
  pageSize?: number;
} = {}): Promise<PagedApiResponse<BackendFinanceLedgerEntryDto>> {
  const qs = new URLSearchParams();
  qs.set('page', String(params.page ?? 1));
  qs.set('pageSize', String(params.pageSize ?? 25));
  return apiGet<PagedApiResponse<BackendFinanceLedgerEntryDto>>(`/admin/finance/ledger?${qs.toString()}`);
}

export interface BackendVendorFinanceSummaryDto {
  vendorId: string;
  totalGrossSalesKurus: number;
  totalCommissionKurus: number;
  totalRefundAmountKurus: number;
  pendingNetPayableKurus: number;
  paidNetPayableKurus: number;
  payoutCount: number;
}

export function getVendorFinanceSummary(): Promise<BackendVendorFinanceSummaryDto> {
  return apiGet<BackendVendorFinanceSummaryDto>('/vendor/finance/summary');
}

export function listVendorFinancePayouts(
  page = 1,
  pageSize = 20
): Promise<PagedApiResponse<BackendVendorPayoutSummaryDto>> {
  return apiGet<PagedApiResponse<BackendVendorPayoutSummaryDto>>(
    `/vendor/finance/payouts?page=${page}&pageSize=${pageSize}`
  );
}

export function getVendorFinancePayoutById(id: string): Promise<BackendVendorPayoutDetailDto> {
  return apiGet<BackendVendorPayoutDetailDto>(`/vendor/finance/payouts/${id}`);
}
