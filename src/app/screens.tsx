import { lazy, type ComponentType, type ReactNode } from 'react';

export interface ScreenRoute {
  path: string;
  element: ReactNode;
  anyOf: string[];
  scope: 'branch' | 'platform' | 'any';
}

function page<K extends string, T extends Record<K, ComponentType>>(loader: () => Promise<T>, name: K) {
  const Component = lazy(() => loader().then((module) => ({ default: module[name] as ComponentType })));
  return <Component />;
}

const anyStaff = ['dashboard.view', 'branches.view', 'deliveryReport.view'];
const traceViewers = [...anyStaff, 'stock.view', 'inventoryReport.view'];

export const screenRoutes: ScreenRoute[] = [
  {
    path: 'trace',
    element: page(() => import('@/features/trace/trace-page'), 'TracePage'),
    anyOf: traceViewers,
    scope: 'any',
  },
  {
    path: 'trace/:number',
    element: page(() => import('@/features/trace/trace-page'), 'TracePage'),
    anyOf: traceViewers,
    scope: 'any',
  },
  {
    path: 'profile',
    element: page(() => import('@/features/profile/profile-page'), 'ProfilePage'),
    anyOf: traceViewers,
    scope: 'any',
  },
  {
    path: 'admin/branches',
    element: page(() => import('@/features/branches/branches-page'), 'BranchesPage'),
    anyOf: ['branches.view'],
    scope: 'platform',
  },
  {
    path: 'admin/branches/:id',
    element: page(() => import('@/features/branches/branch-detail-page'), 'BranchDetailPage'),
    anyOf: ['branches.view'],
    scope: 'platform',
  },
  {
    path: 'admin/company',
    element: page(() => import('@/features/company/company-page'), 'CompanyPage'),
    anyOf: ['company.view'],
    scope: 'platform',
  },
  {
    path: 'admin/audit-log',
    element: page(() => import('@/features/audit-logs/audit-logs-page'), 'AuditLogsPage'),
    anyOf: ['auditLogs.view'],
    scope: 'platform',
  },
  {
    path: 'admin/announcements',
    element: page(() => import('@/features/announcements/announcements-page'), 'AnnouncementsPage'),
    anyOf: ['announcements.view'],
    scope: 'platform',
  },
  {
    path: 'admin/app-version',
    element: page(() => import('@/features/system/app-version-page'), 'AppVersionPage'),
    anyOf: ['appVersion.view'],
    scope: 'platform',
  },
  {
    path: 'staff',
    element: page(() => import('@/features/staff/staff-page'), 'StaffPage'),
    anyOf: ['staff.view'],
    scope: 'any',
  },
  {
    path: 'categories',
    element: page(() => import('@/features/catalog/categories-page'), 'CategoriesPage'),
    anyOf: ['categories.create'],
    scope: 'branch',
  },
  {
    path: 'products',
    element: page(() => import('@/features/catalog/products-page'), 'ProductsPage'),
    anyOf: ['products.create'],
    scope: 'branch',
  },
  {
    path: 'products/:id',
    element: page(() => import('@/features/catalog/product-detail-page'), 'ProductDetailPage'),
    anyOf: ['products.create'],
    scope: 'branch',
  },
  {
    path: 'supply-chain',
    element: page(() => import('@/features/catalog/supply-chain-page'), 'SupplyChainPage'),
    anyOf: ['suppliers.create'],
    scope: 'branch',
  },
  {
    path: 'account-sheets',
    element: page(() => import('@/features/finance/account-sheets-page'), 'AccountSheetsPage'),
    anyOf: ['accounts.view'],
    scope: 'branch',
  },
  {
    path: 'stock',
    element: page(() => import('@/features/inventory/stock-page'), 'StockPage'),
    anyOf: ['stock.view'],
    scope: 'branch',
  },
  {
    path: 'stock/:productId',
    element: page(() => import('@/features/inventory/stock-ledger-page'), 'StockLedgerPage'),
    anyOf: ['stock.view', 'inventoryReport.view'],
    scope: 'branch',
  },
  {
    path: 'inventory/labels',
    element: page(() => import('@/features/inventory/labels-page'), 'LabelsPage'),
    anyOf: ['stock.view', 'inventoryReport.view'],
    scope: 'branch',
  },
  {
    path: 'inventory/labels/:serial',
    element: page(() => import('@/features/inventory/labels-page'), 'LabelDetailPage'),
    anyOf: ['stock.view', 'inventoryReport.view', 'sales.create', 'returns.create'],
    scope: 'branch',
  },
  {
    path: 'inventory/batches',
    element: page(() => import('@/features/inventory/batches-page'), 'BatchesPage'),
    anyOf: ['stock.view', 'inventoryReport.view'],
    scope: 'branch',
  },
  {
    path: 'inventory/batches/:id',
    element: page(() => import('@/features/inventory/batches-page'), 'BatchDetailPage'),
    anyOf: ['stock.view', 'inventoryReport.view'],
    scope: 'branch',
  },
  {
    path: 'stock-in',
    element: page(() => import('@/features/inventory/stock-documents-page'), 'StockInPage'),
    anyOf: ['stock.view'],
    scope: 'branch',
  },
  {
    path: 'stock-out',
    element: page(() => import('@/features/inventory/stock-documents-page'), 'StockOutPage'),
    anyOf: ['stock.view'],
    scope: 'branch',
  },
  {
    path: 'inventory-report',
    element: page(() => import('@/features/inventory/inventory-report-page'), 'InventoryReportPage'),
    anyOf: ['inventoryReport.view'],
    scope: 'branch',
  },
  {
    path: 'materials',
    element: page(() => import('@/features/manufacturing/materials-page'), 'MaterialsPage'),
    anyOf: ['materials.view'],
    scope: 'branch',
  },
  {
    path: 'materials/:id',
    element: page(() => import('@/features/manufacturing/material-detail-page'), 'MaterialDetailPage'),
    anyOf: ['materials.view'],
    scope: 'branch',
  },
  {
    path: 'material-categories',
    element: page(
      () => import('@/features/manufacturing/material-categories-page'),
      'MaterialCategoriesPage',
    ),
    anyOf: ['materialCategories.view'],
    scope: 'branch',
  },
  {
    path: 'recipes',
    element: page(() => import('@/features/manufacturing/recipes-page'), 'RecipesPage'),
    anyOf: ['recipes.view'],
    scope: 'branch',
  },
  {
    path: 'lab-transfers',
    element: page(() => import('@/features/manufacturing/batches-page'), 'LabTransfersPage'),
    anyOf: ['labTransfers.view'],
    scope: 'branch',
  },
  {
    path: 'finished-goods',
    element: page(() => import('@/features/manufacturing/manufacturing-reports'), 'FinishedGoodsPage'),
    anyOf: ['finishedGoods.view'],
    scope: 'branch',
  },
  {
    path: 'material-report',
    element: page(() => import('@/features/manufacturing/manufacturing-reports'), 'MaterialReportPage'),
    anyOf: ['materialReport.view'],
    scope: 'branch',
  },
  {
    path: 'patients',
    element: page(() => import('@/features/patients/patients-page'), 'PatientsPage'),
    anyOf: ['patients.view'],
    scope: 'branch',
  },
  {
    path: 'patients/:id',
    element: page(() => import('@/features/patients/patient-profile-page'), 'PatientProfilePage'),
    anyOf: ['patients.view'],
    scope: 'branch',
  },
  {
    path: 'patient-history',
    element: page(() => import('@/features/reports/report-view'), 'PatientHistoryReportPage'),
    anyOf: ['consultations.view'],
    scope: 'branch',
  },
  {
    path: 'doctors',
    element: page(() => import('@/features/doctors/doctors-page'), 'DoctorsPage'),
    anyOf: ['doctors.view'],
    scope: 'any',
  },
  {
    path: 'appointments',
    element: page(() => import('@/features/appointments/appointments-page'), 'AppointmentsPage'),
    anyOf: ['appointments.view'],
    scope: 'branch',
  },
  {
    path: 'all-appointments',
    element: page(() => import('@/features/appointments/all-appointments-page'), 'AllAppointmentsPage'),
    anyOf: ['appointments.view'],
    scope: 'platform',
  },
  {
    path: 'visiting-doctors',
    element: page(() => import('@/features/visiting-doctors/visiting-doctors-page'), 'VisitingDoctorsPage'),
    anyOf: ['doctors.view'],
    scope: 'platform',
  },
  {
    path: 'visiting-doctors/:id',
    element: page(() => import('@/features/visiting-doctors/visiting-doctor-page'), 'VisitingDoctorPage'),
    anyOf: ['doctors.view'],
    scope: 'platform',
  },
  {
    path: 'patient-chats',
    element: page(() => import('@/features/chat/all-chats-page'), 'AllChatsPage'),
    anyOf: ['consultations.view'],
    scope: 'platform',
  },
  {
    path: 'appointments/other-branches',
    element: page(() => import('@/features/appointments/other-branches-page'), 'OtherBranchesPage'),
    anyOf: ['appointments.create'],
    scope: 'branch',
  },
  {
    path: 'appointments/:id',
    element: page(() => import('@/features/appointments/appointment-detail-page'), 'AppointmentDetailPage'),
    anyOf: ['appointments.view'],
    scope: 'branch',
  },
  {
    path: 'appointments/:id/consultation',
    element: page(() => import('@/features/consultations/consultation-page'), 'ConsultationPage'),
    anyOf: ['consultations.view'],
    scope: 'branch',
  },
  {
    path: 'appointment-tags',
    element: page(() => import('@/features/appointment-tags/appointment-tags-page'), 'AppointmentTagsPage'),
    anyOf: ['appointmentTags.view'],
    scope: 'branch',
  },
  {
    path: 'appointment-tags/:id',
    element: page(
      () => import('@/features/appointment-tags/appointment-tag-detail-page'),
      'AppointmentTagDetailPage',
    ),
    anyOf: ['appointmentTags.view'],
    scope: 'branch',
  },
  {
    path: 'follow-ups',
    element: page(() => import('@/features/prescriptions/follow-ups-page'), 'FollowUpsPage'),
    anyOf: ['prescriptions.view', 'appointments.view'],
    scope: 'any',
  },
  {
    path: 'follow-ups/patients/:patientId',
    element: page(() => import('@/features/prescriptions/follow-up-patient-page'), 'FollowUpPatientPage'),
    anyOf: ['prescriptions.view', 'appointments.view'],
    scope: 'any',
  },
  {
    path: 'prescriptions',
    element: page(() => import('@/features/prescriptions/prescriptions-page'), 'PrescriptionsPage'),
    anyOf: ['prescriptions.view'],
    scope: 'branch',
  },
  {
    path: 'prescriptions/new',
    element: page(
      () => import('@/features/prescriptions/prescription-builder-page'),
      'PrescriptionBuilderPage',
    ),
    anyOf: ['prescriptions.create'],
    scope: 'branch',
  },
  {
    path: 'prescriptions/:id/edit',
    element: page(
      () => import('@/features/prescriptions/prescription-builder-page'),
      'PrescriptionBuilderPage',
    ),
    anyOf: ['prescriptions.update'],
    scope: 'branch',
  },
  {
    path: 'returns',
    element: page(() => import('@/features/returns/returns-page'), 'ReturnsPage'),
    anyOf: ['returns.view'],
    scope: 'any',
  },
  {
    path: 'replacements',
    element: page(() => import('@/features/returns/replacement-parts'), 'ReplacementsPage'),
    anyOf: ['returns.view'],
    scope: 'any',
  },
  {
    path: 'exchanges',
    element: page(() => import('@/features/returns/exchange-parts'), 'ExchangesPage'),
    anyOf: ['returns.view'],
    scope: 'any',
  },
  {
    path: 'returns/:id',
    element: page(() => import('@/features/returns/return-detail-page'), 'ReturnDetailPage'),
    anyOf: ['returns.view'],
    scope: 'any',
  },
  {
    path: 'sales',
    element: page(() => import('@/features/sales/sales-page'), 'SalesPage'),
    anyOf: ['sales.view'],
    scope: 'branch',
  },
  {
    path: 'sales/new',
    element: page(() => import('@/features/sales/pos-page'), 'PosPage'),
    anyOf: ['sales.create'],
    scope: 'branch',
  },
  {
    path: 'sales/:id',
    element: page(() => import('@/features/sales/sale-detail-page'), 'SaleDetailPage'),
    anyOf: ['sales.view'],
    scope: 'branch',
  },
  {
    path: 'sales/:id/edit',
    element: page(() => import('@/features/sales/pos-page'), 'PosPage'),
    anyOf: ['sales.update'],
    scope: 'branch',
  },
  {
    path: 'messages',
    element: page(() => import('@/features/chat/messages-page'), 'MessagesPage'),
    anyOf: ['consultations.view'],
    scope: 'any',
  },
  {
    path: 'patient-requests',
    element: page(() => import('@/features/patient-requests/patient-requests-page'), 'PatientRequestsPage'),
    anyOf: ['patients.view'],
    scope: 'any',
  },
  {
    path: 'discount-requests',
    element: page(() => import('@/features/sales/discount-requests-page'), 'DiscountRequestsPage'),
    anyOf: ['discountRequests.view'],
    scope: 'any',
  },
  {
    path: 'stock-out-report',
    element: page(() => import('@/features/inventory/stock-out-report-page'), 'StockOutReportPage'),
    anyOf: ['stock.view', 'inventoryReport.view'],
    scope: 'any',
  },
  {
    path: 'lab-returns',
    element: page(() => import('@/features/returns/lab-returns-page'), 'LabReturnsPage'),
    anyOf: ['stock.view'],
    scope: 'any',
  },
  {
    path: 'store-receipts',
    element: page(() => import('@/features/inventory/store-receipts-page'), 'StoreReceiptsPage'),
    anyOf: ['stock.view'],
    scope: 'branch',
  },
  {
    path: 'stock-requests',
    element: page(() => import('@/features/inventory/stock-requests-page'), 'StockRequestsPage'),
    anyOf: ['stock.view', 'inventoryReport.view'],
    scope: 'any',
  },
  {
    path: 'incoming-stock',
    element: page(() => import('@/features/inventory/incoming-stock-page'), 'IncomingStockPage'),
    anyOf: ['stock.view', 'inventoryReport.view'],
    scope: 'any',
  },
  {
    path: 'under-observation',
    element: page(() => import('@/features/inventory/under-observation-page'), 'UnderObservationPage'),
    anyOf: ['stock.view', 'inventoryReport.view', 'sales.update'],
    scope: 'any',
  },
  {
    path: 'write-offs',
    element: page(() => import('@/features/inventory/write-offs-page'), 'WriteOffsPage'),
    anyOf: ['stock.view', 'inventoryReport.view'],
    scope: 'any',
  },
  {
    path: 'deliveries',
    element: page(() => import('@/features/sales/deliveries-page'), 'DeliveriesPage'),
    anyOf: ['sales.view'],
    scope: 'branch',
  },
  {
    path: 'delivery-report',
    element: page(() => import('@/features/sales/delivery-report'), 'DeliveryReportPage'),
    anyOf: ['deliveryReport.view'],
    scope: 'branch',
  },
  {
    path: 'appointment-payments-report',
    element: page(() => import('@/features/reports/appointment-money-page'), 'AppointmentMoneyPage'),
    anyOf: ['branches.view'],
    scope: 'any',
  },
  {
    path: 'profit-loss',
    element: page(() => import('@/features/reports/profit-loss-page'), 'ProfitLossPage'),
    anyOf: ['branches.view'],
    scope: 'any',
  },
  {
    path: 'gdn-report',
    element: page(() => import('@/features/sales/gdn-report'), 'GdnReportPage'),
    anyOf: ['deliveryReport.view'],
    scope: 'branch',
  },
  {
    path: 'gdn-sales-report',
    element: page(() => import('@/features/sales/gdn-report'), 'GdnReportPage'),
    anyOf: ['branches.view'],
    scope: 'any',
  },
  {
    path: 'journal',
    element: page(() => import('@/features/finance/journal-page'), 'JournalPage'),
    anyOf: ['journal.view'],
    scope: 'branch',
  },
  {
    path: 'expenses',
    element: page(() => import('@/features/finance/expenses-page'), 'ExpensesPage'),
    anyOf: ['expenses.view'],
    scope: 'branch',
  },
  {
    path: 'reports',
    element: page(() => import('@/features/reports/reports-page'), 'ReportsPage'),
    anyOf: [
      'reports.view',
      'sales.view',
      'appointments.view',
      'appointmentPayments.view',
      'accounts.view',
      'expenses.view',
    ],
    scope: 'any',
  },
  {
    path: 'reports/:key',
    element: page(() => import('@/features/reports/report-view'), 'ReportPage'),
    anyOf: [
      'reports.view',
      'sales.view',
      'appointments.view',
      'appointmentPayments.view',
      'accounts.view',
      'expenses.view',
    ],
    scope: 'any',
  },
];

export const printRoutes: ScreenRoute[] = [
  {
    path: 'transfer-receipt',
    element: page(() => import('@/features/inventory/transfer-receipt-print'), 'TransferReceiptPrint'),
    anyOf: ['stock.view', 'inventoryReport.view'],
    scope: 'any',
  },
  {
    path: 'store-receipt',
    element: page(() => import('@/features/inventory/store-receipt-print'), 'StoreReceiptPrint'),
    anyOf: ['stock.view'],
    scope: 'branch',
  },
  {
    path: 'labels',
    element: page(() => import('@/features/inventory/labels-print'), 'LabelsPrint'),
    anyOf: ['stock.view'],
    scope: 'branch',
  },
  {
    path: 'stock-in',
    element: page(() => import('@/features/inventory/stock-slip-print'), 'StockInSlipPrint'),
    anyOf: ['stock.view'],
    scope: 'branch',
  },
  {
    path: 'stock-out',
    element: page(() => import('@/features/inventory/stock-slip-print'), 'StockOutSlipPrint'),
    anyOf: ['stock.view'],
    scope: 'branch',
  },
  {
    path: 'appointment/:id',
    element: page(() => import('@/features/appointments/appointment-print'), 'AppointmentPrint'),
    anyOf: ['appointments.view'],
    scope: 'branch',
  },
  {
    path: 'prescription/:id',
    element: page(() => import('@/features/prescriptions/prescription-print'), 'PrescriptionPrint'),
    anyOf: ['prescriptions.view', 'consultations.view'],
    scope: 'branch',
  },
  {
    path: 'referral/:id',
    element: page(() => import('@/features/consultations/referral-print'), 'ReferralPrint'),
    anyOf: ['consultations.view'],
    scope: 'branch',
  },
  {
    path: 'bill/:id',
    element: page(() => import('@/features/sales/bill-print'), 'BillPrint'),
    anyOf: ['sales.view'],
    scope: 'branch',
  },
  {
    path: 'gdn/:id',
    element: page(() => import('@/features/sales/gdn-print'), 'GdnPrint'),
    anyOf: ['sales.view'],
    scope: 'branch',
  },
  {
    path: 'delivery-slips',
    element: page(() => import('@/features/sales/delivery-report'), 'DeliverySlipsPrint'),
    anyOf: ['deliveryReport.view'],
    scope: 'branch',
  },
  {
    path: 'report/:key',
    element: page(() => import('@/features/reports/report-view'), 'ReportPrint'),
    anyOf: [
      'reports.view',
      'sales.view',
      'appointments.view',
      'appointmentPayments.view',
      'accounts.view',
      'expenses.view',
    ],
    scope: 'any',
  },
];
