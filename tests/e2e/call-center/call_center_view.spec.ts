import { test, expect } from '../../../fixtures/call-center.fixture';
import { TestHelper } from '../../../utils/helpers/common';
import { registerCallCenterMetadata } from '../../../data/metadata/call-center';
import { CALL_CENTER_CUSTOMER as CUSTOMER } from '../../../data/factories/call-center-data.factory';
import { DetailTable } from '../../../pages/customer/customer-detail.page';
import { CUSTOMER_LIST_URL } from '../../../pages/customer/customer-list.page';
import { readPhotos, readProfile, readSections } from '../../../utils/helpers/call-center';

registerCallCenterMetadata();
test.describe.configure({ mode: 'default', timeout: 240000 });

// TC-CC-VIEW-011 sends a real SMS to the phone of the test customer - only when asked for (npm run test:call-center:sms)
const SEND_SMS = process.env.CALL_CENTER_SEND_SMS === '1';

/** Call Center Agent Access: the customer page is read only for an agent. */
test.describe('Call Center - Customer view', () => {
  let customerId = '';

  test.beforeEach(async ({ openTestCustomer }) => {
    customerId = await openTestCustomer();
  });

  test('TC-CC-VIEW-001: The agent opens a customer and the profile is correct', async ({ page, customerDetailPage: detail, admin }) => {
    await TestHelper.initTest('TC-CC-VIEW-001', page);
    const seen = await readProfile(detail);
    expect(seen, 'Profile of the test customer').toMatchObject({
      'First Name': CUSTOMER.firstName, 'Last Name': CUSTOMER.lastName, Phone: CUSTOMER.phone, 'NIC Number': CUSTOMER.nic,
    });
    await expect(page.getByText('Active', { exact: true }).first(), 'Status "Active"').toBeVisible();
    await admin.detail.open(customerId);
    expect(seen, 'The agent should see the same profile as the super-admin').toEqual(await readProfile(admin.detail));
    TestHelper.success('Profile correct and equal to the super-admin view');
  });

  test('TC-CC-VIEW-002: The secondary phone number is shown correctly', async ({ page, customerDetailPage: detail, admin }) => {
    await TestHelper.initTest('TC-CC-VIEW-002', page);
    const seen = await detail.profileValue('Phone (Secondary)');
    expect(seen, '"Phone (Secondary)" of the test customer').toBe(CUSTOMER.secondaryPhone);
    await admin.detail.open(customerId);
    expect(seen, 'The agent should see the same secondary number as the super-admin').toBe(await admin.detail.profileValue('Phone (Secondary)'));
    TestHelper.success(`Phone (Secondary) ${seen}`);
  });

  test('TC-CC-VIEW-004: The NIC photos and the passbook photo load', async ({ page, customerDetailPage: detail, admin }) => {
    await TestHelper.initTest('TC-CC-VIEW-004', page);
    const asAgent = await readPhotos(detail);
    await admin.detail.open(customerId);
    const asAdmin = await readPhotos(admin.detail);
    await TestHelper.attachText('Photos (agent / super-admin)', JSON.stringify({ asAgent, asAdmin }, null, 2));
    expect(asAgent, 'The agent should see the same photos as the super-admin').toEqual(asAdmin);
    for (const [field, photo] of Object.entries(asAgent)) {
      expect(photo.broken, `${field}: no picture may be broken`).toEqual([]);
    }
    const uploaded = Object.entries(asAgent).filter(([, p]) => p.images.length > 0).map(([f]) => f);
    TestHelper.success(uploaded.length ? `Same photos as the super-admin: ${uploaded.join(', ')}` : 'No photos uploaded - agent and super-admin both see empty blocks');
  });

  test('TC-CC-VIEW-003:All sections of the customer page load with correct data', async ({ page, customerDetailPage: detail, admin }) => {
    await TestHelper.initTest('TC-CC-VIEW-003', page);
    const refused: string[] = [];
    page.on('response', (r) => { if ([401, 403].includes(r.status())) refused.push(`${r.status()} ${r.url()}`); });
    await page.reload();
    await detail.verifyLoaded();
    for (const section of ['Profile Details', 'Wallet Balance', 'Add Call Trace Remark', 'Transactions', 'Bank Cards', 'Subscriptions', 'Customer Referrals',
      'Referral Points Earned By Customer', 'Tickets']) {
      await expect(page.getByText(section, { exact: true }).first(), `Section "${section}"`).toBeVisible();
    }
    await admin.detail.open(customerId);
    await expect
      .poll(async () => ({ agent: await readSections(detail) }), { message: 'The agent should see the same data as the super-admin', timeout: 30000 })
      .toEqual({ agent: await readSections(admin.detail) });
    expect(refused, 'No part of the page may be refused').toEqual([]);
    expect((await detail.toast.getToastMessages()).filter((t) => /error|fail|wrong/i.test(t)), 'No error message').toEqual([]);
    TestHelper.success('All sections equal to the super-admin view');
  });

  test('TC-CC-VIEW-005: The customer page offers no edit, delete or top up', async ({ page, customerDetailPage: detail }) => {
    await TestHelper.initTest('TC-CC-VIEW-005', page);
    const allowed: [DetailTable, string[]][] = [['transactions', ['View']], ['subscriptions', ['View Sub Tickets']], ['tickets', ['View', 'Resend SMS']]];
    for (const [table, entries] of allowed) {
      const count = await detail.rows(table).count();
      expect(count, `${table} should have rows to check`).toBeGreaterThan(0);
      for (let row = 0; row < count; row++) {
        expect(await detail.openRowMenu(table, row), `Menu of ${table} row ${row + 1}`).toEqual(entries);
        await detail.closeRowMenu();
      }
    }
    await expect(detail.rows('bankCards').getByRole('button'), 'Bank cards have no menu').toHaveCount(0);
    await expect(page.getByRole('button', { name: /edit|update|delete|remove|top ?up|cancel|block/i }), 'No button that changes the customer').toHaveCount(0);
    TestHelper.success('Read only');
  });

  test('TC-CC-VIEW-006: A wallet transaction shows the tickets that were bought', async ({ page, customerDetailPage: detail }) => {
    await TestHelper.initTest('TC-CC-VIEW-006', page);
    await detail.transactionKindTab('Wallet Transactions').click();
    await expect(detail.rows('transactions').filter({ hasText: 'Client points purchase' }).first(), 'A "Client points purchase" should be listed')
      .toBeVisible({ timeout: 30000 });
    const row = (await detail.column('transactions', 3)).indexOf('Client points purchase');
    const [date, time] = (await detail.column('transactions', 1))[row].split(/\s+at\s+/);
    const amount = Math.abs(Number((await detail.column('transactions', 2))[row]));
    await detail.chooseRowAction('transactions', 'View', row);
    const text = await detail.dialogText('ticket(s)');
    expect(text, 'The window should not be empty').not.toContain('No Tickets');
    expect(text, 'Date of the chosen transaction').toContain(`${date} ${time.slice(0, 5)}`);
    expect(text, 'Amount of the chosen transaction').toContain(`Rs.${amount}`);
    const drawCode = /- ([A-Z]+ \d+)/.exec(text)?.[1] ?? 'no draw code';
    await detail.closeDialog();
    expect(await detail.column('tickets', 4), 'The same draw code should be in the "Tickets" table').toContain(drawCode);
    TestHelper.success(`Tickets of draw ${drawCode} shown`);
  });

  test('TC-CC-VIEW-007: A purchase transaction shows its details', async ({ page, customerDetailPage: detail }) => {
    await TestHelper.initTest('TC-CC-VIEW-007', page);
    const [date, time] = (await detail.column('transactions', 1))[0].split(/\s+at\s+/);
    const amount = (await detail.column('transactions', 2))[0];
    await detail.chooseRowAction('transactions', 'View');
    const text = await detail.dialogText('ticket(s)');
    expect(text, 'Date of the chosen purchase').toContain(`${date} ${time.slice(0, 5)}`);
    expect(text, 'Amount of the chosen purchase').toContain(`Rs.${amount}`);
    await expect(detail.dialog.getByRole('textbox'), 'Nothing can be changed in the window').toHaveCount(0);
    await detail.closeDialog();
    TestHelper.success('Details belong to the purchase');
  });

  test('TC-CC-VIEW-008: Transactions can be filtered, searched and paged', async ({ page, customerDetailPage: detail, guide }) => {
    await TestHelper.initTest('TC-CC-VIEW-008', page);
    const short = (ids: string[]) => ids.slice(0, 3).map((id, i) => `row ${i + 1}: ${id.slice(0, 8)}...`).join('   ');
    const firstPage = await detail.column('transactions', 0);
    for (const [tab, method] of [['Wallet', 'Points'], ['Payment Gateway', 'Payment gateway']] as const) {
      await detail.afterReload('transactions', () => detail.paymentTab(tab).click());
      await expect.poll(async () => [...new Set(await detail.column('transactions', 3))], { message: `Tab "${tab}" should show only its own payments` }).toEqual([method]);
    }
    await detail.afterReload('transactions', () => detail.paymentTab('All').click());
    await detail.afterReload('transactions', () => detail.searchTransaction(firstPage[3]));
    await expect.poll(() => detail.column('transactions', 0), { message: 'The search should show only the chosen transaction' }).toEqual([firstPage[3]]);
    await guide.step('Check: the payment tabs and the search work, correct', detail.transactionIdBox, [], 2);

    // paging on a fresh page, so that neither a tab nor a search can be the reason
    await page.reload();
    await detail.verifyLoaded();
    await expect.poll(() => detail.column('transactions', 0), { message: 'Page 1 again after a refresh' }).toEqual(firstPage);
    const look = detail.cells('transactions', 0, 3);
    await guide.step('Step 1: "Transactions", page 1 - remember the first Transaction IDs', look, [`Page 1:   ${short(firstPage)}`], 5);
    await guide.step('Step 2: Click the arrow ">" below the table to open page 2', detail.pageLabel('transactions'), [], 4);
    await detail.goToNextPage('transactions');
    const repeated = await detail.repeatedIds('transactions', firstPage);
    const secondPage = await detail.column('transactions', 0);
    await guide.step('The page number now says page 2', detail.pageLabel('transactions'), ['Step 3: Look at the Transaction IDs again'], 4);
    await guide.showBug(repeated.length > 0, {
      actual: `page 2 shows the same ${repeated.length} transactions as page 1`, expected: 'page 2 shows the next transactions',
      look, lines: [`Page 1:   ${short(firstPage)}`, `Page 2:   ${short(secondPage)}`],
    });
    expect(repeated, 'Page 2 should show other transactions than page 1 (listed: repeated ones)').toEqual([]);
    TestHelper.success('Filter, search and paging work');
  });

  test('TC-CC-VIEW-009: Subscriptions and their sub tickets can be viewed', async ({ page, customerDetailPage: detail }) => {
    await TestHelper.initTest('TC-CC-VIEW-009', page);
    await expect(detail.rows('subscriptions').first(), 'The test customer should have subscriptions').toBeVisible();
    const all = await detail.rows('subscriptions').count();
    const seen: Record<string, number> = {};
    for (const tab of ['Scratch', 'Passive'] as const) {
      await detail.afterReload('subscriptions', () => detail.subscriptionTab(tab).click());
      await expect(detail.subscriptionTab(tab)).toHaveAttribute('aria-selected', 'true');
      seen[tab] = await detail.settledRowCount('subscriptions');
    }
    expect(seen.Passive + seen.Scratch, '"Passive" + "Scratch" should add up to "All"').toBe(all);
    await detail.afterReload('subscriptions', () => detail.subscriptionTab('All').click());
    await expect(detail.rows('subscriptions')).toHaveCount(all);
    expect(await detail.openRowMenu('subscriptions'), 'A subscription cannot be changed or cancelled').toEqual(['View Sub Tickets']);
    await page.getByRole('menuitem', { name: 'View Sub Tickets' }).click();
    expect(await detail.dialogText(/\d{7,}/), 'The tickets of the subscription').toContain('Ticket Code');
    TestHelper.success('Subscriptions and sub tickets shown');
  });

  test('TC-CC-VIEW-010: Tickets can be viewed, searched and filtered by winnings', async ({ page, customerDetailPage: detail }) => {
    await TestHelper.initTest('TC-CC-VIEW-010', page);
    const ids = await detail.column('tickets', 0);
    const drawCodes = await detail.column('tickets', 4);
    const serials = await detail.column('tickets', 5);
    for (const tab of ['Scratch', 'Passive'] as const) {
      await detail.afterReload('tickets', () => detail.ticketTab(tab).click());
      await expect(detail.ticketTab(tab)).toHaveAttribute('aria-selected', 'true');
    }
    await detail.afterReload('tickets', () => detail.winningsOnly.check());
    await expect.poll(async () => (await detail.column('tickets', 7)).filter((amount) => !(Number(amount) > 0)), { message: 'Only tickets with a winning amount' }).toEqual([]);
    await detail.afterReload('tickets', () => detail.winningsOnly.uncheck());
    await expect.poll(() => detail.column('tickets', 0), { message: 'All tickets again' }).toEqual(ids);
    await detail.chooseRowAction('tickets', 'View');
    expect(await detail.dialogText(ids[0]), 'The details of the chosen ticket').toContain(serials[0]);
    await detail.closeDialog();
    await detail.afterReload('tickets', () => detail.searchTicket(serials[2]));
    await expect.poll(() => detail.column('tickets', 5), { message: 'Searching a ticket serial number should find the ticket' }).toEqual([serials[2]]);
    for (const drawNo of [drawCodes[2], drawCodes[2].replace(/^\D+/, '')]) { // "MS 2026121003" and "2026121003"
      await detail.afterReload('tickets', () => detail.searchTicket(drawNo));
      await expect.poll(async () => [...new Set(await detail.column('tickets', 4))], { message: `Searching the draw number "${drawNo}" should show only tickets of this draw` }).toEqual([drawCodes[2]]);
      expect(await detail.column('tickets', 5), 'The ticket should be among them').toContain(serials[2]);
    }
    TestHelper.success('Tickets viewed, filtered and searched');
  });

  test('TC-CC-VIEW-011: Resend SMS sends the purchase message to the customer', { tag: '@sms' }, async ({ page, customerDetailPage: detail }) => {
    test.skip(!SEND_SMS, 'Sends a real SMS to the test customer - run it with: npm run test:call-center:sms');
    await TestHelper.initTest('TC-CC-VIEW-011', page);
    const before = await detail.balances().allInnerTexts();
    const ticket = (await detail.column('tickets', 0))[0];
    const answered = page.waitForResponse((r) => /resend-purchase-sms/.test(r.url()) && r.request().method() === 'POST');
    await detail.chooseRowAction('tickets', 'Resend SMS');
    expect((await answered).status(), 'The server should accept the request').toBe(200);
    await detail.toast.verifySuccessToast('SMS has been resent successfully!');
    await page.reload();
    await detail.verifyLoaded();
    expect(await detail.balances().allInnerTexts(), 'The balances do not change').toEqual(before);
    expect((await detail.column('tickets', 0))[0], 'The tickets do not change').toBe(ticket);
    TestHelper.success(`SMS of ticket ${ticket} accepted - check on the phone that ONE SMS arrived`);
  });

  test('TC-CC-VIEW-012: A failed Resend SMS shows a clear error', { tag: '@simulated-network' }, async ({ page, context, customerDetailPage: detail }) => {
    await TestHelper.initTest('TC-CC-VIEW-012', page);
    await detail.openRowMenu('tickets');
    await context.setOffline(true);
    await page.getByRole('menuitem', { name: 'Resend SMS' }).click();
    await detail.toast.verifyErrorToast('Failed to resend SMS. Please try again.');
    expect((await detail.toast.getToastMessages()).filter((t) => /success/i.test(t)), 'No success message').toEqual([]);
    await context.setOffline(false);
    TestHelper.success('Clear error while offline');
  });

  test('TC-CC-VIEW-013: The customer page opens directly from its address', async ({ page, customerDetailPage: detail }) => {
    await TestHelper.initTest('TC-CC-VIEW-013', page);
    await page.goto('about:blank');
    await detail.open(customerId);
    expect(await detail.profileValue('Phone'), 'The customer of the address').toBe(CUSTOMER.phone);
    TestHelper.success('Opened from its address');
  });

  test('TC-CC-VIEW-014: A wrong or missing customer id in the address is handled', async ({ page, customerDetailPage: detail }) => {
    await TestHelper.initTest('TC-CC-VIEW-014', page);
    for (const address of ['/dashboard/customers/viewCustomer?customerId=abc', '/dashboard/customers/viewCustomer']) {
      await page.goto(address);
      await expect
        .poll(async () => CUSTOMER_LIST_URL.test(page.url()) || (await page.getByText(/not found|invalid|does not exist|no customer/i).count()) > 0, {
          message: `${address} should show a clear message or the Customers list (shown instead: an empty customer page)`, timeout: 15000,
        })
        .toBe(true);
      await expect(detail.brokenBalances(), `${address} should not show "LKR undefined" / "LKR NaN"`).toHaveCount(0);
      await expect(page.getByText(CUSTOMER.phone), 'No data of another customer').toHaveCount(0);
    }
    TestHelper.success('Wrong ids handled');
  });

  test('TC-CC-VIEW-015: The search box of "Tickets" says what can be searched', async ({ page, customerDetailPage: detail, guide }) => {
    await TestHelper.initTest('TC-CC-VIEW-015', page);
    const label = await detail.ticketSearchLabel();
    await guide.step('Step 1: Scroll to "Tickets" and read the text in the search box', detail.ticketSearchBox);
    await guide.showBug(!/serial/i.test(label) || !/draw/i.test(label), {
      actual: `the search box only says "${label}"`, expected: '"Search, Ticket Serial No or Draw No"', look: detail.ticketSearchBox,
      lines: ['The agent cannot know that only a ticket serial number or a draw number finds a ticket.'],
    });
    expect(label, 'The search box should name the ticket serial number').toMatch(/serial/i);
    expect(label, 'The search box should name the draw number').toMatch(/draw/i);
    TestHelper.success(`Search box says "${label}"`);
  });
});
