/**
 * Test data for Call Center Agent Access.
 *
 * Only ONE customer may be used for this requirement: 0716468713 (never delete or top up this customer). Call remarks cannot
 * be deleted, so every remark of a test starts with "QA Test - ignore" and carries a unique stamp.
 */
export const CALL_CENTER_CUSTOMER = {
  phone: '0716468713',
  firstName: 'Ravindu',
  lastName: 'Nirmal',
  nic: '199923001090',
} as const;

export const REMARK_PREFIX = 'QA Test - ignore';

let counter = 0;

/** A unique call reason, e.g. "QA Test - ignore 20261211-155533-1-w0". */
export function newCallReason(label = ''): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  return `${REMARK_PREFIX} ${label ? `${label} ` : ''}${stamp}-${++counter}-w${process.env.TEST_WORKER_INDEX ?? 0}`;
}

/** Yesterday at 10:00 am as the "Call Date/Time" box expects it: MM/dd/yyyy hh:mm am. */
export function yesterdayAtTen(): string {
  const d = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}/${p(d.getDate())}/${d.getFullYear()} 10:00 am`;
}

/** Address groups of the admin portal that an agent must not be able to open (typed after /dashboard). */
export const BLOCKED_ADDRESSES = {
  otherMenus: [
    '/draw', '/draw/create-draw', '/draw/winning-config',
    '/lottery', '/lottery/lottery-type', '/lottery/add-lottery-brand', '/lottery/pricing-scheme', '/symbol-management',
    '/administration', '/administration/groups', '/administration/role-list', '/administration/add-role', '/administration/refferal-config',
    '/administration/commission-settlement', '/commission-configuration',
    '/application-config', '/audit', '/sms-logs', '/promotions/banners', '/sales', '/sales-channel', '/orders',
  ],
  customerPages: ['/customers/claims', '/customers/redeems', '/customers/reservations', '/customers/bulk-update', '/customers/remove_bank_cards', '/customers/view'],
} as const;

/** Every menu page of a super-admin (release 2026-12). */
export const ADMIN_MENU_LINKS = [
  'Home', 'Draws', 'Lottery Brand', 'Lottery Type', 'Pricing Schemes', 'Symbol Groups', 'List', 'Claims', 'Redeems', 'Reservations',
  'Upload BigWin Points', 'Merchant Users', 'Bank Card Removal Requests', 'Reports', 'Audit Logs', 'SMS Logs', 'Add User', 'Add Role', 'Role List',
  'Groups', 'Refferal Config', 'Commission Settlement', 'Winning Config', 'Sales Channel', 'Commission Config', 'Application Config', 'Banners',
] as const;
