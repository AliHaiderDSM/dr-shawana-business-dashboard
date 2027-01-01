import {
  ArrowLeftRight,
  PhoneCall,
  PackageX,
  BadgePercent,
  ArrowDownToLine,
  ArrowUpFromLine,
  Banknote,
  BarChart3,
  BookOpen,
  Building2,
  CalendarClock,
  CalendarDays,
  ClipboardList,
  FileHeart,
  FlaskConical,
  FolderTree,
  HandCoins,
  History,
  Landmark,
  LayoutDashboard,
  Package,
  PackageCheck,
  ClipboardCheck,
  PackageSearch,
  Receipt,
  Scale,
  ScrollText,
  Shapes,
  ShoppingCart,
  Stethoscope,
  Tags,
  TestTubes,
  TrendingUp,
  Truck,
  type LucideIcon,
  PackagePlus,
  Undo2,
  UserCog,
  Users,
  Wallet,
  Warehouse,
  MessageSquareText,
  MessagesSquare,
  Eye,
  Megaphone,
  Smartphone,
} from 'lucide-react';
import type { Role } from '@/lib/api/types';
import { currentMonthQuery } from '@/lib/format';
import { getRegion } from '@/lib/region';

export type BranchScope = 'branch' | 'platform' | 'any';

export interface MenuItem {
  key: string;
  label: string;
  path: string;
  icon: LucideIcon;
  anyOf: string[];
  scope: BranchScope;
  phase?: string;
  superAdminOnly?: boolean;
  superAdminInEveryBranch?: boolean;
  doctorOnly?: boolean;
  warehouseOnly?: boolean;
  showInWarehouse?: boolean;
  dispatchOnly?: boolean;
  dispatchOrSuperAdmin?: boolean;
  currentMonth?: boolean;
  observersOnly?: boolean;
  labOrSuperAdmin?: boolean;
  notInDispatch?: boolean;
  clinicOnly?: boolean;
  roleLabels?: Partial<Record<Role, string>>;
  badge?:
    | 'stockRequests'
    | 'incomingStock'
    | 'writeOffs'
    | 'observations'
    | 'discountRequests'
    | 'returns'
    | 'replacements'
    | 'exchanges'
    | 'stockReceipts'
    | 'patientRequests'
    | 'patientMessages'
    | 'labReturns'
    | 'salesAwaitingApproval';
}

export interface MenuGroup {
  label: string;
  items: MenuItem[];
  notInWarehouse?: boolean;
  notInDispatch?: boolean;
}

const LAB_OFFICER_KEYS = new Set([
  'dashboard',
  'stock-in',
  'store-receipts',
  'lab-returns',
  'labels',
  'inventory-report',
]);

const WAREHOUSE_KEEPER_KEYS = new Set([
  'dashboard',
  'sales',
  'write-offs',
  'store-receipts',
  'stock-requests',
  'stock-out',
  'stock-out-report',
  'inventory-report',
  'under-observation',
  'incoming-stock',
  'stock',
  'batches',
  'labels',
  'materials',
  'material-categories',
  'lab-transfers',
  'recipes',
  'finished-goods',
  'material-report',
]);

const DISPATCHER_KEYS = new Set([
  'dashboard',
  'deliveries',
  'delivery',
  'gdn-report',
  'returns',
  'replacements',
  'exchanges',
  'write-offs',
  'under-observation',
  'stock',
  'labels',
]);

const USA_KEYS = new Set([
  'dashboard',
  'company',
  'staff',
  'patients',
  'sales-new',
  'sales',
  'categories',
  'products',
  'stock',
  'stock-in',
  'stock-out',
  'inventory-report',
  'account-sheets',
  'accounts-balance',
  'reports',
]);

const USA_EMPLOYEE_KEYS = new Set(['dashboard', 'patients', 'sales-new', 'sales', 'stock-in', 'reports']);

export const MENU: MenuGroup[] = [
  {
    label: 'Overview',
    items: [
      {
        key: 'dashboard',
        label: 'Dashboard',
        path: '/',
        icon: LayoutDashboard,
        anyOf: ['dashboard.view', 'branches.view'],
        scope: 'any',
      },
    ],
  },
  {
    label: 'Organization',
    items: [
      {
        key: 'branches',
        label: 'Branches',
        path: '/admin/branches',
        icon: Building2,
        anyOf: ['branches.view'],
        scope: 'platform',
        superAdminOnly: true,
      },
      {
        key: 'company',
        label: 'Company Info',
        path: '/admin/company',
        icon: Landmark,
        anyOf: ['company.view'],
        scope: 'platform',
        superAdminOnly: true,
      },
      {
        key: 'announcements',
        label: 'Announcements',
        path: '/admin/announcements',
        icon: Megaphone,
        anyOf: ['announcements.view'],
        scope: 'platform',
        superAdminOnly: true,
      },
      {
        key: 'audit-log',
        label: 'Audit Log',
        path: '/admin/audit-log',
        currentMonth: true,
        icon: ScrollText,
        anyOf: ['auditLogs.view'],
        scope: 'platform',
        superAdminOnly: true,
      },
      {
        key: 'app-version',
        label: 'App Version',
        path: '/admin/app-version',
        icon: Smartphone,
        anyOf: ['appVersion.view'],
        scope: 'platform',
        superAdminOnly: true,
      },
      {
        key: 'all-appointments',
        label: 'All Appointments',
        path: '/all-appointments',
        icon: CalendarDays,
        anyOf: ['appointments.view'],
        scope: 'platform',
        superAdminOnly: true,
      },
      {
        key: 'patient-chats',
        label: 'Patient Chats',
        path: '/patient-chats',
        icon: MessagesSquare,
        anyOf: ['consultations.view'],
        scope: 'platform',
        superAdminOnly: true,
      },
      {
        key: 'staff',
        label: 'Employees',
        path: '/staff',
        icon: UserCog,
        anyOf: ['staff.view'],
        scope: 'any',
      },
    ],
  },
  {
    label: 'Patients & Care',
    notInWarehouse: true,
    notInDispatch: true,
    items: [
      {
        key: 'patients',
        label: 'Customers',
        path: '/patients',
        currentMonth: true,
        icon: Users,
        anyOf: ['patients.view'],
        scope: 'branch',
      },
      {
        key: 'appointments',
        label: 'Appointments',
        path: '/appointments',
        icon: CalendarDays,
        anyOf: ['appointments.view'],
        scope: 'branch',
        roleLabels: { doctor: 'My Appointments' },
      },
      {
        key: 'appointment-tags',
        label: 'Appointment Tags',
        path: '/appointment-tags',
        icon: Tags,
        anyOf: ['appointmentTags.view'],
        scope: 'branch',
      },
      {
        key: 'doctors',
        label: 'Doctors',
        path: '/doctors',
        icon: Stethoscope,
        anyOf: ['doctors.view'],
        scope: 'branch',
      },
      {
        key: 'prescriptions',
        label: 'Prescriptions',
        path: '/prescriptions',
        icon: FileHeart,
        anyOf: ['prescriptions.view'],
        scope: 'branch',
      },
      {
        key: 'follow-ups',
        label: 'Follow-up Patients',
        path: '/follow-ups',
        icon: PhoneCall,
        anyOf: ['prescriptions.view', 'appointments.view'],
        scope: 'any',
        superAdminInEveryBranch: true,
      },
      {
        key: 'messages',
        badge: 'patientMessages',
        label: 'Patient Messages',
        path: '/messages',
        icon: MessagesSquare,
        anyOf: ['consultations.view'],
        scope: 'any',
        doctorOnly: true,
      },
      {
        key: 'patient-requests',
        badge: 'patientRequests',
        label: 'Patient Requests',
        path: '/patient-requests',
        icon: MessageSquareText,
        anyOf: ['patients.view'],
        scope: 'any',
        clinicOnly: true,
        superAdminInEveryBranch: true,
      },
      {
        key: 'patient-history',
        label: 'Patient History',
        path: '/patient-history',
        currentMonth: true,
        icon: History,
        anyOf: ['consultations.view'],
        scope: 'branch',
      },
    ],
  },
  {
    label: 'Sales',
    notInWarehouse: true,
    items: [
      {
        key: 'sales-new',
        label: 'Add Sale',
        notInDispatch: true,
        path: '/sales/new',
        icon: ShoppingCart,
        anyOf: ['sales.create'],
        scope: 'branch',
      },
      {
        key: 'sales',
        label: 'View Sales',
        path: '/sales',
        currentMonth: true,
        icon: Receipt,
        badge: 'salesAwaitingApproval',
        anyOf: ['sales.view'],
        scope: 'branch',
        showInWarehouse: true,
        notInDispatch: true,
      },
      {
        key: 'discount-requests',
        badge: 'discountRequests',
        label: 'Discount Requests',
        path: '/discount-requests',
        icon: BadgePercent,
        anyOf: ['discountRequests.view'],
        scope: 'any',
        notInDispatch: true,
        showInWarehouse: true,
      },
      {
        key: 'deliveries',
        label: 'Deliveries',
        path: '/deliveries',
        icon: CalendarClock,
        anyOf: ['sales.view'],
        scope: 'branch',
        dispatchOnly: true,
      },
      {
        key: 'delivery',
        label: 'Delivery Report',
        path: '/delivery-report',
        icon: Truck,
        anyOf: ['deliveryReport.view'],
        scope: 'branch',
      },
      {
        key: 'gdn-report',
        label: 'GDN Report',
        path: '/gdn-report',
        icon: ClipboardCheck,
        anyOf: ['deliveryReport.view'],
        scope: 'branch',
        dispatchOrSuperAdmin: true,
      },
      {
        key: 'returns',
        badge: 'returns',
        label: 'Returns',
        path: '/returns',
        icon: Undo2,
        anyOf: ['returns.view'],
        scope: 'any',
        showInWarehouse: true,
      },
      {
        key: 'replacements',
        badge: 'replacements',
        label: 'Replacements',
        path: '/replacements',
        icon: PackagePlus,
        anyOf: ['returns.view'],
        scope: 'any',
        showInWarehouse: true,
      },
      {
        key: 'exchanges',
        badge: 'exchanges',
        label: 'Exchanges',
        path: '/exchanges',
        icon: ArrowLeftRight,
        anyOf: ['returns.view'],
        scope: 'any',
        showInWarehouse: true,
      },
    ],
  },
  {
    label: 'Catalog',
    notInDispatch: true,
    items: [
      {
        key: 'categories',
        label: 'Categories',
        path: '/categories',
        icon: FolderTree,
        anyOf: ['categories.view'],
        scope: 'branch',
        superAdminOnly: true,
      },
      {
        key: 'products',
        label: 'Products',
        path: '/products',
        icon: Package,
        anyOf: ['products.view'],
        scope: 'branch',
        superAdminOnly: true,
      },
      {
        key: 'supply-chain',
        label: 'Supply Chain',
        path: '/supply-chain',
        icon: Truck,
        anyOf: ['suppliers.view'],
        scope: 'branch',
        superAdminOnly: true,
      },
    ],
  },
  {
    label: 'Inventory',
    items: [
      {
        key: 'stock',
        label: 'Stock',
        path: '/stock',
        icon: Warehouse,
        anyOf: ['stock.view'],
        scope: 'branch',
      },
      {
        key: 'labels',
        label: 'Labels',
        path: '/inventory/labels',
        icon: Tags,
        anyOf: ['stock.view', 'inventoryReport.view'],
        scope: 'branch',
      },
      {
        key: 'batches',
        label: 'Batches & Expiry',
        path: '/inventory/batches',
        icon: CalendarClock,
        anyOf: ['stock.view', 'inventoryReport.view'],
        scope: 'branch',
      },
      {
        key: 'stock-in',
        label: 'Stock In',
        path: '/stock-in',
        icon: ArrowDownToLine,
        anyOf: ['stock.view'],
        scope: 'branch',
      },
      {
        key: 'store-receipts',
        badge: 'stockReceipts',
        label: 'Store Receipts',
        path: '/store-receipts',
        icon: PackageCheck,
        anyOf: ['stock.view'],
        scope: 'branch',
        warehouseOnly: true,
      },
      {
        key: 'lab-returns',
        badge: 'labReturns',
        label: 'Returns at the Lab',
        path: '/lab-returns',
        icon: FlaskConical,
        anyOf: ['stock.view'],
        scope: 'any',
        warehouseOnly: true,
        labOrSuperAdmin: true,
      },
      {
        key: 'stock-out',
        label: 'Stock Out',
        path: '/stock-out',
        icon: ArrowUpFromLine,
        anyOf: ['stock.view'],
        scope: 'branch',
        warehouseOnly: true,
      },
      {
        key: 'stock-out-report',
        label: 'Stock Out Report',
        path: '/stock-out-report',
        icon: ScrollText,
        anyOf: ['stock.view', 'inventoryReport.view'],
        scope: 'any',
        warehouseOnly: true,
      },
      {
        key: 'stock-requests',
        badge: 'stockRequests',
        label: 'Stock Requests',
        path: '/stock-requests',
        icon: ClipboardList,
        anyOf: ['stock.view', 'inventoryReport.view'],
        scope: 'any',
      },
      {
        key: 'incoming-stock',
        badge: 'incomingStock',
        label: 'Incoming Stock',
        roleLabels: { warehouse_keeper: 'Outgoing Stock', super_admin: 'Outgoing Stock' },
        path: '/incoming-stock',
        icon: PackageCheck,
        anyOf: ['stock.view', 'inventoryReport.view'],
        scope: 'any',
      },
      {
        key: 'under-observation',
        badge: 'observations',
        label: 'Under Observation',
        path: '/under-observation',
        icon: Eye,
        anyOf: ['stock.view', 'inventoryReport.view', 'sales.update'],
        scope: 'any',
        observersOnly: true,
      },
      {
        key: 'write-offs',
        badge: 'writeOffs',
        label: 'Write-offs',
        path: '/write-offs',
        icon: PackageX,
        anyOf: ['stock.view', 'inventoryReport.view'],
        scope: 'any',
      },
      {
        key: 'inventory-report',
        label: 'Inventory Report',
        path: '/inventory-report',
        icon: PackageSearch,
        anyOf: ['inventoryReport.view'],
        scope: 'branch',
      },
    ],
  },
  {
    label: 'Manufacturing',
    notInDispatch: true,
    items: [
      {
        key: 'materials',
        label: 'Materials',
        path: '/materials',
        icon: FlaskConical,
        anyOf: ['materials.view'],
        scope: 'branch',
      },
      {
        key: 'material-categories',
        label: 'Material Categories',
        path: '/material-categories',
        icon: Shapes,
        anyOf: ['materialCategories.view'],
        scope: 'branch',
      },
      {
        key: 'recipes',
        label: 'Product Recipes',
        path: '/recipes',
        icon: BookOpen,
        anyOf: ['recipes.view'],
        scope: 'branch',
      },
      {
        key: 'lab-transfers',
        label: 'Material Out to Lab',
        path: '/lab-transfers',
        icon: TestTubes,
        anyOf: ['labTransfers.view'],
        scope: 'branch',
      },
      {
        key: 'finished-goods',
        label: 'Finished Goods',
        path: '/finished-goods',
        icon: PackageCheck,
        anyOf: ['finishedGoods.view'],
        scope: 'branch',
      },
      {
        key: 'material-report',
        label: 'Material Report',
        path: '/material-report',
        icon: ClipboardList,
        anyOf: ['materialReport.view'],
        scope: 'branch',
      },
    ],
  },
  {
    label: 'Finance',
    notInDispatch: true,
    items: [
      {
        key: 'account-sheets',
        label: 'Bank & Cash Accounts',
        path: '/account-sheets',
        icon: Wallet,
        anyOf: ['accounts.view'],
        scope: 'branch',
      },
      {
        key: 'accounts-balance',
        label: 'Accounts Balance',
        path: '/reports/accounts-balance',
        icon: Scale,
        anyOf: ['accounts.view'],
        scope: 'any',
      },
      {
        key: 'finance-report',
        label: 'Finance Report',
        path: '/reports/finance',
        icon: Landmark,
        anyOf: ['accounts.view'],
        scope: 'any',
      },
      {
        key: 'journal',
        label: 'General Entries',
        path: '/journal',
        icon: ScrollText,
        anyOf: ['journal.view'],
        scope: 'branch',
      },
      {
        key: 'expenses',
        label: 'Expenses',
        path: '/expenses',
        icon: Banknote,
        anyOf: ['expenses.view'],
        scope: 'branch',
      },
    ],
  },
  {
    label: 'Insights',
    notInDispatch: true,
    items: [
      {
        key: 'reports',
        label: 'Reports',
        path: '/reports',
        icon: BarChart3,
        anyOf: ['reports.view'],
        scope: 'any',
      },
      {
        key: 'gdn-sales-report',
        label: 'GDN Report',
        path: '/gdn-sales-report',
        icon: ClipboardCheck,
        anyOf: ['branches.view'],
        scope: 'any',
        superAdminOnly: true,
      },
      {
        key: 'appointment-payments-report',
        label: 'Appointment Payments',
        path: '/appointment-payments-report',
        icon: HandCoins,
        anyOf: ['reports.view'],
        scope: 'any',
        clinicOnly: true,
        superAdminOnly: true,
      },
      {
        key: 'profit-loss',
        label: 'Profit & Loss',
        path: '/profit-loss',
        icon: TrendingUp,
        anyOf: ['reports.view'],
        scope: 'any',
        superAdminOnly: true,
      },
    ],
  },
];

export function visibleMenu(
  can: (permission: string) => boolean,
  isSuperAdmin: boolean,
  role?: Role,
  inWarehouse = false,
  dispatch: { inDispatch: boolean; hasDispatch: boolean } = { inDispatch: false, hasDispatch: false },
): MenuGroup[] {
  const keeperOnly = role === 'warehouse_keeper';
  const labOnly = role === 'lab_officer';
  const dispatcherOnly = role === 'dispatcher';
  const clinic = getRegion().clinic;
  if (!clinic) {
    const keys = isSuperAdmin ? USA_KEYS : USA_EMPLOYEE_KEYS;
    return MENU.map((group) => ({
      ...group,
      label: group.label === 'Patients & Care' ? 'Customers' : group.label,
      items: group.items.filter((item) => keys.has(item.key) && item.anyOf.some((p) => can(p))),
    })).filter((group) => group.items.length > 0);
  }
  return MENU.map((group) => ({
    ...group,
    items: group.items
      .filter(
        (item) =>
          (!keeperOnly || WAREHOUSE_KEEPER_KEYS.has(item.key)) &&
          (!labOnly || LAB_OFFICER_KEYS.has(item.key)) &&
          (!dispatcherOnly || DISPATCHER_KEYS.has(item.key)) &&
          (!((dispatch.inDispatch || role === 'dispatcher') && (group.notInDispatch || item.notInDispatch)) ||
            (isSuperAdmin && item.superAdminInEveryBranch)) &&
          (!item.dispatchOnly || dispatch.inDispatch || !dispatch.hasDispatch) &&
          (!item.dispatchOrSuperAdmin || isSuperAdmin || dispatch.inDispatch || role === 'dispatcher') &&
          (!item.observersOnly ||
            isSuperAdmin ||
            inWarehouse ||
            dispatch.inDispatch ||
            role === 'dispatcher') &&
          (!item.superAdminOnly || isSuperAdmin) &&
          (!item.labOrSuperAdmin || isSuperAdmin || role === 'lab_officer') &&
          (!item.doctorOnly || role === 'doctor') &&
          (!item.clinicOnly || clinic) &&
          (!item.warehouseOnly || inWarehouse) &&
          (!(inWarehouse && group.notInWarehouse) ||
            item.showInWarehouse ||
            (isSuperAdmin && item.superAdminInEveryBranch)) &&
          item.anyOf.some((p) => can(p)),
      )
      .map((item) => ({ ...item, label: (role && item.roleLabels?.[role]) ?? item.label })),
  })).filter((group) => group.items.length > 0);
}

export function menuHref(item: MenuItem) {
  return item.currentMonth ? `${item.path}?${currentMonthQuery()}` : item.path;
}

export function findMenuItem(pathname: string): MenuItem | undefined {
  const items = MENU.flatMap((g) => g.items);
  return (
    items.find((i) => i.path === pathname) ??
    items
      .filter((i) => i.path !== '/' && pathname.startsWith(`${i.path}/`))
      .sort((a, b) => b.path.length - a.path.length)[0]
  );
}
