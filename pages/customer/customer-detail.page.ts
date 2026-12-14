import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { ToastComponent } from '../../components/toast.component';

/**
 * Customer Details (/dashboard/customers/viewCustomer?customerId=<User ID>) - read only for a call center agent.
 *
 * Sections from top to bottom: Profile Details (label heading + value), Wallet Balance, Add Call Trace Remark +
 * "Previous Remarks:", Transactions, Bank Cards, Subscriptions, Customer Referrals, Referral Points, Tickets.
 * Documented locator exceptions: the six tables have no accessible name, so they are addressed by their order; the
 * second Passive / Scratch tabs belong to Tickets; the row menu buttons have no name.
 * While the data is loading the balances read "LKR undefined".
 */
export const DETAIL_TABLE = { transactions: 0, bankCards: 1, subscriptions: 2, referrals: 3, referralPoints: 4, tickets: 5 } as const;
export type DetailTable = keyof typeof DETAIL_TABLE;
export type ProfileField = 'First Name' | 'Last Name' | 'Phone' | 'Phone (Secondary)' | 'NIC Number' | 'Email address' | 'Created at' | 'User ID';
export const PHOTO_FIELDS = ['NIC (Front View)', 'NIC (Back View)', 'Passbook Image'] as const;
export type PhotoField = (typeof PHOTO_FIELDS)[number];

/** What a photo block of "Profile Details" shows: the picture addresses (without the signed query) and any text. */
export interface PhotoBlock {
  images: string[];
  /** Pictures that did not load (broken image). */
  broken: string[];
  text: string;
}

export interface RemarkEntry {
  /** As shown: dd/MM/yyyy, hh:mm:ss AM/PM */
  dateTime: string;
  reason: string;
  remark: string;
}

export class CustomerDetailPage extends BasePage {
  readonly toast: ToastComponent;
  readonly profileHeading: Locator;
  readonly callReason: Locator;
  readonly remark: Locator;
  readonly callDateTime: Locator;
  readonly addRemarkButton: Locator;
  readonly transactionIdBox: Locator;
  readonly ticketSearchBox: Locator;
  readonly winningsOnly: Locator;
  readonly dialog: Locator;

  constructor(page: Page) {
    super(page);
    this.toast = new ToastComponent(page);
    this.profileHeading = page.getByText('Profile Details').first();
    this.callReason = page.getByLabel('Call Reason').first();
    this.remark = page.getByRole('textbox', { name: 'Remark', exact: true });
    this.callDateTime = page.getByPlaceholder('mm/dd/yyyy hh:mm (a|p)m');
    this.addRemarkButton = page.getByRole('button', { name: 'Add', exact: true });
    this.transactionIdBox = page.getByRole('textbox', { name: 'Transaction ID' });
    this.ticketSearchBox = page.getByRole('textbox', { name: /^Search/ }).last();
    this.winningsOnly = page.getByRole('checkbox', { name: 'Display Winnings Only' });
    this.dialog = page.getByRole('dialog');
  }

  async open(customerId: string): Promise<void> {
    await this.page.goto(`/dashboard/customers/viewCustomer?customerId=${customerId}`, { waitUntil: 'domcontentloaded' });
    await this.verifyLoaded();
  }

  /** Only "Profile Details" - for customers without transactions or tickets. */
  async openProfile(customerId: string): Promise<void> {
    await this.page.goto(`/dashboard/customers/viewCustomer?customerId=${customerId}`, { waitUntil: 'domcontentloaded' });
    await expect(this.profileHeading, '"Profile Details" should be shown').toBeVisible({ timeout: 45000 });
    await expect(this.page.getByRole('heading', { name: 'User ID', exact: true }).first().locator('..'), 'The profile should be loaded')
      .toContainText(customerId, { timeout: 45000 });
  }

  /** Profile, balances, remarks and the tables have their data. */
  async verifyLoaded(): Promise<void> {
    await expect(this.profileHeading, '"Profile Details" should be shown').toBeVisible({ timeout: 45000 });
    await expect(this.balances().first(), 'The wallet balance should be loaded').toBeVisible({ timeout: 45000 });
    await expect(this.rows('transactions').first(), 'Transactions should be loaded').toBeVisible({ timeout: 45000 });
    await expect(this.rows('tickets').first(), 'Tickets should be loaded').toBeVisible({ timeout: 45000 });
  }

  customerIdFromUrl(): string {
    return new URL(this.page.url()).searchParams.get('customerId') ?? '';
  }

  balances(): Locator {
    return this.page.getByRole('heading', { name: /^(LKR|Points) -?[\d,.]+$/ });
  }

  /** Balances while the data is missing ("LKR undefined", "LKR NaN"). */
  brokenBalances(): Locator {
    return this.page.getByRole('heading', { name: /undefined|NaN/ });
  }

  async profileValue(field: ProfileField): Promise<string> {
    const block = this.page.getByRole('heading', { name: field, exact: true }).first().locator('..');
    return (await block.innerText()).split('\n').map((l) => l.trim()).filter(Boolean).slice(1).join(' ');
  }

  /** The block under a photo heading. A customer without the photo gets an empty block (no picture, no text). */
  photoBlock(field: PhotoField): Locator {
    return this.page.getByRole('heading', { name: field, exact: true }).first().locator('..');
  }

  async readPhoto(field: PhotoField): Promise<PhotoBlock> {
    const block = this.photoBlock(field);
    await block.locator('img').evaluateAll((imgs) => Promise.all(imgs.map((i) => (i as HTMLImageElement).decode().catch(() => undefined))));
    const images = await block.locator('img').evaluateAll((imgs) => imgs.map((i) => {
      const img = i as HTMLImageElement;
      return { src: img.currentSrc.split('?')[0], ok: img.complete && img.naturalWidth > 0 };
    }));
    const text = (await block.innerText()).replace(field, '').trim();
    return { images: images.map((i) => i.src), broken: images.filter((i) => !i.ok).map((i) => i.src), text };
  }

  /** "LKR 1160" of "Wallet" -> 1160. */
  async walletBalance(): Promise<number> {
    const heading = this.page.getByText('Wallet', { exact: true }).first().locator('..').getByRole('heading', { name: /^LKR -?[\d,.]+$/ });
    await expect(heading, 'The wallet balance should be loaded').toBeVisible({ timeout: 45000 });
    return Number((await heading.innerText()).replace(/[^\d.-]/g, ''));
  }

  // ------------------------------------------------------------------ tables
  table(name: DetailTable): Locator {
    return this.page.getByRole('table').nth(DETAIL_TABLE[name]);
  }

  rows(name: DetailTable): Locator {
    return this.table(name).getByRole('row').filter({ has: this.page.getByRole('cell') });
  }

  /** Text of one column for every row of a table. */
  async column(name: DetailTable, index: number): Promise<string[]> {
    return this.rows(name).evaluateAll((rows, i) => rows.map((r) => (r as HTMLTableRowElement).cells[i]?.innerText.trim() ?? ''), index);
  }

  /** "Page 1 of 4" of the Transactions / Tickets table. */
  pageLabel(name: 'transactions' | 'tickets'): Locator {
    const labels = this.page.getByText(/^Page/);
    return name === 'transactions' ? labels.first() : labels.last();
  }

  async goToNextPage(name: 'transactions' | 'tickets'): Promise<void> {
    const request = name === 'transactions' ? /\/transactions\/users\// : /\/user-tickets\//;
    const answered = this.page.waitForResponse((r) => request.test(r.url()));
    await this.pageLabel(name).locator('xpath=ancestor::div[.//button][1]').getByRole('button').last().click();
    await answered;
    await expect(this.pageLabel(name), 'The page number should be 2').toHaveText(/Page\s*2\s*of/);
  }

  /** Rows of the page shown now that were already in `before` - waits up to 5 s for the table to show other rows. */
  async repeatedIds(name: DetailTable, before: string[]): Promise<string[]> {
    const repeated = async () => (await this.column(name, 0)).filter((id) => before.includes(id));
    try {
      await expect.poll(async () => (await repeated()).length, { timeout: 5000 }).toBe(0);
    } catch { /* still the same rows - the test decides */ }
    return repeated();
  }

  /** The first `count` cells of a column. */
  cells(name: DetailTable, column: number, count: number): Locator {
    return this.table(name).locator(`tbody tr:nth-child(-n+${count}) > td:nth-child(${column + 1})`);
  }

  /** Runs an action and waits for the table request it triggers. */
  async afterReload(name: 'transactions' | 'subscriptions' | 'tickets', action: () => Promise<void>): Promise<void> {
    const request = { transactions: /\/transactions\/users\//, subscriptions: /\/subscription\//, tickets: /\/user-tickets\// }[name];
    const answered = this.page.waitForResponse((r) => request.test(r.url()) && r.request().method() === 'GET', { timeout: 60000 });
    await action();
    expect((await answered).status(), `The ${name} table should be answered`).toBeLessThan(400);
  }

  /** Row count after a reload, once two reads in a row agree (an empty table is a valid result). */
  async settledRowCount(name: DetailTable): Promise<number> {
    let last = -1;
    await expect.poll(async () => {
      const now = await this.rows(name).count();
      const same = now === last;
      last = now;
      return same;
    }, { message: `The ${name} table should stop changing`, intervals: [700] }).toBe(true);
    return last;
  }

  paymentTab(name: 'All' | 'Wallet' | 'Payment Gateway'): Locator {
    return this.page.getByRole('tab', { name, exact: true }).first();
  }

  transactionKindTab(name: 'Purchase Transactions' | 'Wallet Transactions'): Locator {
    return this.page.getByRole('tab', { name, exact: true });
  }

  subscriptionTab(name: 'All' | 'Passive' | 'Scratch'): Locator {
    const tabs = this.page.getByRole('tab', { name, exact: true });
    return name === 'All' ? tabs.nth(1) : tabs.first();
  }

  ticketTab(name: 'Passive' | 'Scratch'): Locator {
    return this.page.getByRole('tab', { name, exact: true }).last();
  }

  /**
   * Clicks "Wallet Transactions" and waits for ITS list (the purchase list answers from a similar address).
   * Columns: Transaction ID, Transaction Date, Amount, Transaction Type, Payment Method, Linked Transaction Id.
   */
  async showWalletTransactions(): Promise<void> {
    const answered = this.page.waitForResponse((r) => r.request().method() === 'GET' && /\/transactions\/users\/[^/?]+\/wallet/.test(r.url()), { timeout: 60000 });
    await this.transactionKindTab('Wallet Transactions').click();
    expect((await answered).status(), 'The wallet transactions should be answered').toBeLessThan(400);
    await expect(this.table('transactions').getByRole('columnheader', { name: 'Transaction Type' }), 'The wallet transactions should be shown').toBeVisible();
    await expect(this.rows('transactions').first(), 'Wallet transactions should be listed').toBeVisible({ timeout: 20000 });
  }

  async searchTransaction(id: string): Promise<void> {
    await this.transactionIdBox.fill(id);
    await this.page.getByRole('button', { name: 'Search', exact: true }).first().click();
  }

  /** The text an agent reads in / above the search box of "Tickets". */
  async ticketSearchLabel(): Promise<string> {
    return this.ticketSearchBox.evaluate((e) => {
      const box = e as HTMLInputElement;
      return [...new Set([...(box.labels ?? [])].map((l) => l.innerText.trim()).concat(box.placeholder))].filter(Boolean).join(' / ');
    });
  }

  async searchTicket(text: string): Promise<void> {
    await this.ticketSearchBox.fill(text);
    await this.page.getByRole('button', { name: 'Search', exact: true }).last().click();
  }

  /** Opens the "..." menu of a row and returns its entries. */
  async openRowMenu(name: DetailTable, row = 0): Promise<string[]> {
    await this.rows(name).nth(row).getByRole('button').last().click();
    const items = this.page.getByRole('menuitem');
    await expect(items.first(), `The menu of ${name} row ${row + 1} should open`).toBeVisible();
    return (await items.allInnerTexts()).map((t) => t.trim());
  }

  async closeRowMenu(): Promise<void> {
    await this.page.keyboard.press('Escape');
    await expect(this.page.getByRole('menuitem'), 'The row menu should close').toHaveCount(0);
  }

  async chooseRowAction(name: DetailTable, action: 'View' | 'View Sub Tickets' | 'Resend SMS', row = 0): Promise<void> {
    await this.openRowMenu(name, row);
    await this.page.getByRole('menuitem', { name: action, exact: true }).click();
  }

  /** Text of the open "Ticket Details" window, after its content has loaded. */
  async dialogText(contains: string | RegExp): Promise<string> {
    await expect(this.dialog, 'The details window should show its content').toContainText(contains, { timeout: 20000 });
    return this.dialog.innerText();
  }

  async closeDialog(): Promise<void> {
    await this.dialog.getByRole('button', { name: 'Close' }).click();
    await expect(this.dialog, 'The details window should close').toHaveCount(0);
    await this.closeRowMenu(); // the row menu stays open behind the window and hides the rest of the page
  }

  // ------------------------------------------------------------------ call remarks
  /** The cards under "Previous Remarks:" (they are listed in no fixed order). */
  remarkCards(reason = ''): Locator {
    return this.page.getByText(/^\d{2}\/\d{2}\/\d{4}, \d{2}:\d{2}:\d{2} [AP]M$/).locator('..').filter({ hasText: reason });
  }

  /** Every remark card, as shown. */
  async remarks(): Promise<RemarkEntry[]> {
    return (await this.remarkCards().allInnerTexts()).map((t) => {
      const [dateTime = '', reason = '', ...rest] = t.split('\n').map((l) => l.trim()).filter(Boolean);
      return { dateTime, reason, remark: rest.join('\n') };
    });
  }

  async remarksWithReason(reason: string): Promise<RemarkEntry[]> {
    return (await this.remarks()).filter((r) => r.reason === reason);
  }

  /** Refreshes the page and waits until the previous remarks are listed again. */
  async reloadRemarks(): Promise<void> {
    await this.page.reload();
    await this.verifyLoaded();
    await expect(this.remarkCards().first(), 'The previous remarks should be listed').toBeVisible({ timeout: 20000 });
  }

  async fillRemark(reason: string, remark: string): Promise<void> {
    await this.callReason.fill(reason);
    await this.remark.fill(remark);
  }

  /** Types a call date with the keyboard, e.g. "12/10/2026 10:00 am"; '' empties the box. */
  async typeCallDate(value: string): Promise<void> {
    await this.callDateTime.click();
    await this.page.keyboard.press('Control+A');
    await this.page.keyboard.press('Delete');
    if (value) {
      await this.page.keyboard.type(value.replace(/[/: ]/g, ''), { delay: 50 });
      await expect(this.callDateTime, 'The typed call date should be in the box').toHaveValue(new RegExp(value, 'i'));
    }
  }

  async openCalendar(): Promise<void> {
    await this.callDateTime.locator('xpath=ancestor::div[1]').getByRole('button').click();
    await expect(this.page.getByRole('gridcell', { name: '1', exact: true }).first(), 'The calendar should open').toBeVisible();
  }

  calendarDay(day: number): Locator {
    return this.page.getByRole('gridcell', { name: String(day), exact: true });
  }

  previousMonthButton(): Locator {
    return this.page.getByRole('button', { name: 'Previous month' });
  }

  /** Fills the boxes, clicks "Add" and waits for the success message. The remark stays on the customer for good. */
  async addRemark(reason: string, remark: string): Promise<void> {
    await this.fillRemark(reason, remark);
    await this.addRemarkButton.click();
    await this.toast.verifySuccessToast('Remark added successfully!');
    this.logger.info(`📝 Call remark added: ${reason}`);
  }
}
