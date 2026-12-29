import { baseApi, fromApi, toApi } from '@redux/api/baseApi';
import { categoriesApi, productsApi, suppliersApi } from '@redux/features/catalog';
import { doctorsApi, useAllBranchesDoctorOptions } from '@redux/features/doctors';
import { accountSheetsApi, expenseCategoriesApi } from '@redux/features/finance';
import { useStaffList } from '@redux/features/staff';
import { store } from '@redux/store';
import { reportPath } from '@/features/reports/constants';
import type { OptionSource } from '@/features/reports/reports-config';
import { api, fetchFile, unwrap } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { downloadXlsx, parseCsv, type CellValue } from '@/lib/xlsx';
import type {
  AppointmentMoneyLedger,
  ProductSalesArgs,
  ProductSalesData,
  ProfitLossArgs,
  ProfitLossData,
  ReportArgs,
  ReportData,
} from './types';

export type * from './types';

export const reportsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getReport: build.query<ReportData, ReportArgs>({
      queryFn: ({ key, query }) =>
        fromApi<ReportData>(() =>
          unwrap(api.GET(reportPath(key), { params: { query: query as never } })).then(
            (r) => (r as { data: Schemas['Report'] }).data as unknown as ReportData,
          ),
        ),
      providesTags: ['reports'],
    }),
    getSaleProductFilters: build.query<Schemas['SaleProductFilters'], string | null>({
      queryFn: (branchId) =>
        fromApi<Schemas['SaleProductFilters']>(() =>
          unwrap(
            api.GET('/branch/reports/sale-products/filters', {
              params: { query: branchId ? { branchId } : {} },
            }),
          ).then((r) => r.data),
        ),
      providesTags: ['reports', 'staff'],
    }),
    getDoctorSaleFilters: build.query<Schemas['DoctorSaleFilters'], { branchId?: string }>({
      queryFn: (query) =>
        fromApi<Schemas['DoctorSaleFilters']>(() =>
          unwrap(api.GET('/branch/reports/doctor-sales/filters', { params: { query } })).then((r) => r.data),
        ),
      providesTags: ['reports', 'staff'],
    }),
    getAppointmentReportFilters: build.query<Schemas['AppointmentReportFilters'], { branchId?: string }>({
      queryFn: (query) =>
        fromApi<Schemas['AppointmentReportFilters']>(() =>
          unwrap(api.GET('/branch/reports/appointments/filters', { params: { query } })).then((r) => r.data),
        ),
      providesTags: ['reports', 'appointments'],
    }),
    getAppointmentPaymentFilters: build.query<Schemas['AppointmentPaymentFilters'], string | null>({
      queryFn: (branchId) =>
        fromApi<Schemas['AppointmentPaymentFilters']>(() =>
          unwrap(
            api.GET('/branch/reports/appointment-payments/filters', {
              params: { query: branchId ? { branchId } : {} },
            }),
          ).then((r) => r.data),
        ),
      providesTags: ['reports', 'staff'],
    }),
    getProfitLoss: build.query<ProfitLossData, ProfitLossArgs>({
      queryFn: ({ year, month, branchId, product }) =>
        fromApi<ProfitLossData>(() =>
          unwrap(
            api.GET('/admin/reports/profit-loss', {
              params: {
                query: {
                  year,
                  ...(month ? { month } : {}),
                  ...(branchId ? { branchId } : {}),
                  ...(product ? { product } : {}),
                },
              },
            }),
          ).then((r) => r.data as unknown as ProfitLossData),
        ),
      providesTags: ['reports'],
    }),
    getProfitLossProductSales: build.query<ProductSalesData, ProductSalesArgs>({
      queryFn: ({ year, month, branchId, product }) =>
        fromApi<ProductSalesData>(() =>
          unwrap(
            api.GET('/admin/reports/profit-loss/product-sales', {
              params: {
                query: { year, product, ...(month ? { month } : {}), ...(branchId ? { branchId } : {}) },
              },
            }),
          ).then((r) => r.data as ProductSalesData),
        ),
      providesTags: ['reports'],
    }),
    getAppointmentMoney: build.query<
      AppointmentMoneyLedger,
      { from?: string; to?: string; all?: 'true'; branchId: string | null }
    >({
      queryFn: ({ from, to, all, branchId }) =>
        fromApi<AppointmentMoneyLedger>(() =>
          unwrap(
            api.GET('/admin/reports/appointment-payments', {
              params: { query: { ...(all ? { all } : { from, to }), ...(branchId ? { branchId } : {}) } },
            }),
          ).then((r) => r.data as unknown as AppointmentMoneyLedger),
        ),
      providesTags: ['reports', 'appointments'],
    }),
    downloadReportFile: build.mutation<Blob, ReportArgs>({
      queryFn: ({ key, query }) => toApi(() => fetchFile(reportPath(key), { ...query, format: 'csv' })),
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetReportQuery,
  useGetSaleProductFiltersQuery,
  useGetAppointmentPaymentFiltersQuery,
  useDownloadReportFileMutation,
  useGetProfitLossQuery,
  useGetProfitLossProductSalesQuery,
  useGetAppointmentMoneyQuery,
} = reportsApi;

export function useReport(key: string, query: Record<string, string>) {
  return useGetReportQuery({ key, query });
}

export async function downloadReportExcel(key: string, title: string, query: Record<string, string>) {
  const blob = await store
    .dispatch(reportsApi.endpoints.downloadReportFile.initiate({ key, query }))
    .unwrap();
  downloadXlsx(
    parseCsv(await blob.text()).map((row, index) => (index === 0 ? row : row.map(excelValue))),
    key,
    title,
  );
}

function excelValue(value: string): CellValue {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(`${value}T00:00:00`);
  if (/^-?(0|[1-9]\d{0,8})(\.\d+)?$/.test(value)) return Number(value);
  return value;
}

export function useSourceOptions(source: OptionSource, branchId?: string, everyBranch = false) {
  const scope = branchId ? { branchId } : {};
  const doctors = doctorsApi.useOptions(scope, source === 'doctors' && !everyBranch);
  const allDoctors = useAllBranchesDoctorOptions(source === 'doctors' && everyBranch);
  const products = productsApi.useOptions(scope, source === 'products');
  const categories = categoriesApi.useOptions(scope, source === 'categories');
  const suppliers = suppliersApi.useOptions(scope, source === 'suppliers');
  const accounts = accountSheetsApi.useOptions(scope, source === 'accounts');
  const expenseCategories = expenseCategoriesApi.useOptions(scope, source === 'expenseCategories');
  const staff = useStaffList({ pageSize: 100, ...scope }, source === 'staff');
  const entryScope = everyBranch ? { branchId: '' } : scope;
  const appointmentEntries = reportsApi.useGetAppointmentReportFiltersQuery(entryScope, {
    skip: source !== 'appointmentEntries',
  });
  const saleEntries = reportsApi.useGetDoctorSaleFiltersQuery(entryScope, {
    skip: source !== 'saleEntries',
  });
  switch (source) {
    case 'doctors':
      if (everyBranch)
        return (allDoctors.data ?? []).map((d) => ({
          value: d.id,
          label: d.branchCode ? `${d.name} · ${d.branchCode}` : d.name,
        }));
      return (doctors.data ?? []).map((d) => ({ value: d.id, label: d.name }));
    case 'products':
      return (products.data ?? []).map((p) => ({ value: p.id, label: p.name }));
    case 'categories':
      return (categories.data ?? []).map((c) => ({ value: c.id, label: c.name }));
    case 'suppliers':
      return (suppliers.data ?? []).map((s) => ({ value: s.id, label: s.name }));
    case 'accounts':
      return (accounts.data ?? []).map((a) => ({ value: a.id, label: a.accountName }));
    case 'expenseCategories':
      return (expenseCategories.data ?? []).map((c) => ({ value: c.id, label: c.name }));
    case 'staff':
      return (staff.data?.data ?? []).map((s) => ({ value: s.id, label: `${s.firstName} ${s.lastName}` }));
    case 'appointmentEntries':
      return (appointmentEntries.data?.enteredBy ?? []).map((name) => ({ value: name, label: name }));
    case 'saleEntries':
      return (saleEntries.data?.staff ?? []).map((s) => ({ value: s.id, label: s.name }));
  }
}
