import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AUTH_EXPIRED_EVENT, endServerSession } from '@/lib/api/client';
import { unsubscribeBrowser } from '@/lib/web-push';
import type { Me } from '@/lib/api/types';
import { getRegion, setRegion } from '@/lib/region';
import { clearApiCache, clearApiCacheKeepingMe, requestLogin, seedMe, useMe } from '@redux/features/auth';
import { BRANCH_OPTIONS_STALE_SECONDS, useGetBranchOptionsQuery } from '@redux/features/branches';
import { useAppDispatch } from '@redux/hooks';
import { ALL_BRANCHES, branchStore, lastUserStore, sessionStore, SIGNED_IN_KEY } from './session';

type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

interface AuthContextValue {
  status: AuthStatus;
  me: Me | null;
  isSuperAdmin: boolean;
  branchId: string;
  activeBranchId: string | null;
  setBranchId: (branchId: string) => void;
  can: (permission: string) => boolean;
  canAny: (permissions: string[]) => boolean;
  canBookAppointments: boolean;
  login: (identifier: string, password: string) => Promise<Me>;
  logout: () => void;
  refreshMe: () => Promise<unknown>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const SUPER_ADMIN_MANAGES = new Set([
  'branches',
  'company',
  'announcements',
  'appVersion',
  'staff',
  'doctors',
  'reports',
  'dashboard',
  'salePayments',
  'accounts',
  'prescriptions',
]);
const SUPER_ADMIN_STOCK_MODULES = new Set([
  'stock',
  'inventoryReport',
  'products',
  'categories',
  'suppliers',
  'materials',
  'materialCategories',
  'recipes',
  'labTransfers',
  'production',
  'finishedGoods',
  'materialReport',
]);

export function AuthProvider({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const [hasSession, setHasSession] = useState(() => sessionStore.hasSession());
  const [branchId, setBranchState] = useState(() => branchStore.get());

  const meQuery = useMe(hasSession);

  const me = hasSession ? (meQuery.data ?? null) : null;
  if (me) {
    lastUserStore.set(me.profile.id);
    setRegion(me.region);
  }
  const isSuperAdmin = me?.role === 'super_admin';
  branchStore.setSuperAdmin(isSuperAdmin);
  branchStore.setVisitingBranches((me?.visitingBranches ?? []).map((b) => b.id));
  const branchOptions = useGetBranchOptionsQuery(undefined, {
    skip: !isSuperAdmin,
    refetchOnMountOrArgChange: BRANCH_OPTIONS_STALE_SECONDS,
  });
  const superAdminStock = (branchOptions.data ?? []).find((b) => b.kind === 'warehouse')?.id ?? null;
  branchStore.setWarehouse(superAdminStock);

  const endLocally = useCallback(() => {
    sessionStore.clear();
    setHasSession(false);
    setBranchState(ALL_BRANCHES);
    dispatch(clearApiCache());
  }, [dispatch]);

  const logout = useCallback(() => {
    void unsubscribeBrowser().catch(() => undefined);
    void endServerSession();
    endLocally();
  }, [endLocally]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === SIGNED_IN_KEY && event.newValue === null) endLocally();
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, endLocally);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, endLocally);
      window.removeEventListener('storage', onStorage);
    };
  }, [endLocally]);

  const login = useCallback(
    async (identifier: string, password: string) => {
      const { data } = await requestLogin({ identifier, password });
      sessionStore.set({ accessToken: data.accessToken, expiresAt: data.expiresAt });
      dispatch(seedMe(data.me));
      setHasSession(true);
      return data.me;
    },
    [dispatch],
  );

  const setBranchId = useCallback(
    (next: string) => {
      branchStore.set(next);
      branchStore.setViewBranch(null);
      setBranchState(next);
      dispatch(clearApiCacheKeepingMe());
    },
    [dispatch],
  );

  const knownBranch = (branchOptions.data ?? []).some((b) => b.id === branchId);
  const onlyBranch = getRegion().clinic
    ? null
    : ((branchOptions.data ?? []).find((b) => b.kind === 'branch' && b.status === 'active')?.id ?? null);
  const homeBranch = onlyBranch ?? superAdminStock;
  const effectiveBranchId = isSuperAdmin && homeBranch && !knownBranch ? homeBranch : branchId;
  if (onlyBranch && effectiveBranchId !== branchId) branchStore.set(effectiveBranchId);

  useEffect(() => {
    if (effectiveBranchId !== branchId) branchStore.set(effectiveBranchId);
  }, [effectiveBranchId, branchId]);

  const value = useMemo<AuthContextValue>(() => {
    const permissions = new Set(me?.permissions ?? []);
    const selectedKind = (branchOptions.data ?? []).find((b) => b.id === effectiveBranchId)?.kind;
    const can = (permission: string) => {
      if (!permissions.has(permission)) return false;
      if (!isSuperAdmin || !getRegion().clinic) return true;
      const [module = '', action] = permission.split('.');
      if (action === 'view' || SUPER_ADMIN_MANAGES.has(module)) return true;
      return selectedKind === 'warehouse' && SUPER_ADMIN_STOCK_MODULES.has(module);
    };
    const status: AuthStatus =
      !hasSession || meQuery.isError
        ? 'anonymous'
        : me && (!isSuperAdmin || branchOptions.isSuccess || branchOptions.isError)
          ? 'authenticated'
          : 'loading';
    const activeBranchId = isSuperAdmin
      ? effectiveBranchId === ALL_BRANCHES
        ? null
        : effectiveBranchId
      : ((me?.visitingBranches ?? []).find((b) => b.id === branchId)?.id ?? me?.branch?.id ?? null);
    return {
      status,
      me,
      isSuperAdmin,
      branchId: effectiveBranchId,
      activeBranchId,
      setBranchId,
      can,
      canAny: (list) => list.some(can),
      canBookAppointments:
        can('appointments.create') && !(me?.role === 'doctor' && me?.profile?.canBookAppointments !== true),
      login,
      logout,
      refreshMe: () => meQuery.refetch(),
    };
  }, [
    me,
    hasSession,
    isSuperAdmin,
    branchId,
    effectiveBranchId,
    setBranchId,
    login,
    logout,
    meQuery,
    branchOptions.data,
    branchOptions.isSuccess,
    branchOptions.isError,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
