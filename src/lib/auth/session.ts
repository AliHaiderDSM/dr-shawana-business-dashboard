const LEGACY_SESSION_KEY = 'dsm.session';
export const SIGNED_IN_KEY = 'dsm.signedIn';
const BRANCH_KEY = 'dsm.branch';
const LAST_USER_KEY = 'dsm.lastUser';

export interface StoredSession {
  accessToken: string;
  expiresAt: number | null;
}

export const ALL_BRANCHES = 'all';

function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
}

write(LEGACY_SESSION_KEY, null);

let current: StoredSession | null = null;

export const sessionStore = {
  get: () => current,
  hasSession: () => read<boolean>(SIGNED_IN_KEY) === true,
  set: (session: StoredSession | null) => {
    current = session;
    if (session) write(SIGNED_IN_KEY, true);
  },
  clear: () => {
    current = null;
    write(SIGNED_IN_KEY, null);
    write(BRANCH_KEY, null);
  },
};

export const lastUserStore = {
  get: () => read<string>(LAST_USER_KEY),
  set: (userId: string) => write(LAST_USER_KEY, userId),
};

let superAdmin = false;
let visitingBranchIds: string[] = [];
let warehouseId: string | null = null;

const VIEW_BRANCH_KEY = 'dsm.viewBranch';
const BOOKING_BRANCH_KEY = 'dsm.bookingBranch';
let leftBookingBranch = false;
const BOOKING_PAGES = [
  /^\/appointments\/[^/]+(\/consultation)?$/,
  /^\/prescriptions\/(new|[^/]+\/edit)$/,
  /^\/sales\/(?!new$)[^/]+(\/edit)?$/,
];

function booking(): { branchId: string; path: string } | null {
  try {
    const raw = window.sessionStorage.getItem(BOOKING_BRANCH_KEY);
    return raw ? (JSON.parse(raw) as { branchId: string; path: string }) : null;
  } catch {
    return null;
  }
}

function saveBooking(branchId: string | null) {
  try {
    if (branchId)
      window.sessionStorage.setItem(
        BOOKING_BRANCH_KEY,
        JSON.stringify({ branchId, path: window.location.pathname }),
      );
    else window.sessionStorage.removeItem(BOOKING_BRANCH_KEY);
    return true;
  } catch {
    return false;
  }
}

function viewBranch() {
  try {
    return window.sessionStorage.getItem(VIEW_BRANCH_KEY);
  } catch {
    return null;
  }
}

export const branchStore = {
  get: () => read<string>(BRANCH_KEY) ?? ALL_BRANCHES,
  set: (branchId: string) => write(BRANCH_KEY, branchId),
  setSuperAdmin: (value: boolean) => {
    superAdmin = value;
  },
  setVisitingBranches: (ids: string[]) => {
    visitingBranchIds = ids;
  },
  setWarehouse: (id: string | null) => {
    warehouseId = id;
  },
  inWarehouse: () =>
    superAdmin && !viewBranch() && warehouseId !== null && read<string>(BRANCH_KEY) === warehouseId,
  setViewBranch: (branchId: string | null) => {
    try {
      if (branchId) window.sessionStorage.setItem(VIEW_BRANCH_KEY, branchId);
      else window.sessionStorage.removeItem(VIEW_BRANCH_KEY);
    } catch {
      return;
    }
  },
  bookingBranch: () => booking()?.branchId ?? null,
  setBookingBranch: (branchId: string | null) =>
    (booking()?.branchId ?? null) !== branchId && saveBooking(branchId),
  leaveBookingOutside: (path: string) => {
    const current = booking();
    if (!current || current.path === path || BOOKING_PAGES.some((page) => page.test(path))) return;
    saveBooking(null);
    leftBookingBranch = true;
  },
  takeBookingExit: () => {
    const left = leftBookingBranch;
    leftBookingBranch = false;
    return left;
  },
  otherBranchView: () => (superAdmin ? null : viewBranch()),
  queryValue: () => {
    if (!superAdmin) {
      const chosen = read<string>(BRANCH_KEY);
      return chosen && visitingBranchIds.includes(chosen) ? chosen : null;
    }
    const viewing = viewBranch();
    if (viewing) return viewing;
    const value = read<string>(BRANCH_KEY);
    return value && value !== ALL_BRANCHES ? value : null;
  },
};
