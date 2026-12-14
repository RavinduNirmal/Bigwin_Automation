import { test, expect } from '../../../fixtures/call-center.fixture';
import { TestHelper } from '../../../utils/helpers/common';
import { registerCallCenterMetadata } from '../../../data/metadata/call-center';
import { ADMIN_MENU_LINKS, CALL_CENTER_CUSTOMER, CUSTOMER_TO_DELETE, newCallReason, TOP_UP_AMOUNT } from '../../../data/factories/call-center-data.factory';
import { CUSTOMER_LIST_URL } from '../../../pages/customer/customer-list.page';
import { expandMenu, expectOpensForAdmin, expectRemarkListedOnce, expectSavedNow, menuLinks, reportLines } from '../../../utils/helpers/call-center';

registerCallCenterMetadata();
test.describe.configure({ mode: 'default', timeout: 300000 });

/** Call Center Agent Access: the release may not change anything for the super-admin. */
test.describe('Call Center - Super-admin regression', () => {
  test('TC-CC-REG-001: The super-admin still sees the full customer list and all menus', async ({ admin }) => {
    const { page, list } = admin;
    await TestHelper.initTest('TC-CC-REG-001', page);
    await list.goto();
    await expect(list.rows().first(), 'Customers are listed without a search').toBeVisible({ timeout: 45000 });
    const firstPage = await list.rows().allInnerTexts();
    await list.nextPageButton().click();
    await expect
      .poll(async () => (await list.rows().allInnerTexts()).filter((r) => firstPage.includes(r)).length, { message: 'Page 2 should show other customers than page 1', timeout: 30000 })
      .toBe(0);
    await expect(list.rows().first(), 'Page 2 should show customers').toBeVisible();
    await expandMenu(page);
    expect([...(await menuLinks(page))].sort(), 'Every menu is there').toEqual([...ADMIN_MENU_LINKS].sort());
    const addresses = await page.getByRole('navigation').getByRole('link').evaluateAll((links) => links.map((a) => a.getAttribute('href') ?? ''));
    for (const address of addresses) {
      await test.step(address, () => expectOpensForAdmin(page, address));
    }
    TestHelper.success(`Full list, paging and ${addresses.length} menus`);
  });

  test('TC-CC-REG-002: The super-admin can still delete a customer', async ({ admin }) => {
    const { page, list } = admin;
    await TestHelper.initTest('TC-CC-REG-002', page);
    const { phone, name } = CUSTOMER_TO_DELETE;
    const findIn = async (tab: 'All' | 'Active' | 'Deleted') => {
      await list.goto();
      await list.tab(tab).click();
      await list.search(phone);
      return list.rowFor(name);
    };
    // deleting is a one-time action: a second run finds the customer already deleted
    const active = await findIn('Active');
    if ((await active.count()) === 0) {
      test.skip((await (await findIn('Deleted')).count()) > 0, `${name} (${phone}) was already deleted by an earlier run - TC-CC-REG-002 needs a new throw-away customer`);
    }
    await expect(active, `${name} (${phone}) should be an active customer`).toHaveCount(1);

    const question = await list.deleteCustomer(name);
    expect(question, 'The confirmation names the wallet balance and asks').toMatch(/wallet balance of Rs:.*Are you sure you want to delete this user\?/);
    await expect(await findIn('Deleted'), `${name} should be listed under "Deleted"`).toHaveCount(1);
    await expect(list.rowFor(name), 'Status of the deleted customer').toContainText(/DELETED/i);
    await expect(await findIn('Active'), `${name} should no longer be listed under "Active"`).toHaveCount(0);
    TestHelper.success(`${name} deleted and listed under Deleted`);
  });

  test('TC-CC-REG-003: The super-admin can still top up a customer', async ({ admin }, testInfo) => {
    const { page, list, detail } = admin;
    await TestHelper.initTest('TC-CC-REG-003', page);
    const { phone } = CALL_CENTER_CUSTOMER;
    await list.goto();
    await list.openCustomer(phone);
    await detail.verifyLoaded();
    const customerId = detail.customerIdFromUrl();
    const before = await detail.walletBalance();
    await detail.showWalletTransactions();
    const idsBefore = await detail.column('transactions', 0);
    const topUp = async (amount: number) => {
      await list.goto();
      await list.search(phone);
      return list.topUp(phone, amount);
    };

    let toppedUp = false;
    try {
      const status = await topUp(TOP_UP_AMOUNT);
      toppedUp = status < 400;
      expect(status, 'The server should accept the top up').toBeLessThan(400);
      await detail.open(customerId);
      await expect.poll(() => detail.walletBalance(), { message: `The balance should grow from ${before} by ${TOP_UP_AMOUNT}`, timeout: 30000 }).toBe(before + TOP_UP_AMOUNT);
      await detail.showWalletTransactions();
      const rows = await detail.rows('transactions').allInnerTexts();
      const ids = await detail.column('transactions', 0);
      const amounts = await detail.column('transactions', 2);
      const types = await detail.column('transactions', 3);
      const added = ids.map((id, i) => ({ id, amount: Number(amounts[i]), type: types[i], row: rows[i] })).filter((r) => !idsBefore.includes(r.id));
      await TestHelper.attachText('New wallet transactions', JSON.stringify(added, null, 2));
      expect(added.map((r) => [r.amount, r.type]), `The top up of ${TOP_UP_AMOUNT} should be listed once in "Wallet Transactions"`).toEqual([[TOP_UP_AMOUNT, 'Admin topup']]);
    } finally {
      if (toppedUp) {
        await test.step(`Clean-up: deduct ${TOP_UP_AMOUNT} again`, async () => {
          const status = await topUp(-TOP_UP_AMOUNT);
          await detail.open(customerId);
          const after = await detail.walletBalance();
          const note = `Deduct answered ${status}; balance ${before} -> ${after}`;
          testInfo.annotations.push({ type: 'clean-up', description: note });
          await TestHelper.attachText('Clean-up', note);
        });
      }
    }
    TestHelper.success(`Top up of ${TOP_UP_AMOUNT} added and listed`);
  });

  test('TC-CC-REG-004: The super-admin can still add a remark and download the Call Trace report', { tag: '@saves' }, async ({ openTestCustomer, admin }, testInfo) => {
    await TestHelper.initTest('TC-CC-REG-004', admin.page);
    const customerId = await openTestCustomer();
    const reason = newCallReason('admin');
    await admin.detail.open(customerId);
    await admin.detail.addRemark(reason, 'Added by the super-admin');
    expectSavedNow(await expectRemarkListedOnce(admin.detail, reason));
    await admin.reports.goto();
    const download = await admin.reports.downloadCallTraceReport();
    const lines = (await reportLines(download, testInfo.outputPath(download.suggestedFilename()))).filter((l) => l.includes(reason));
    expect(lines, 'The report should contain the remark once').toHaveLength(1);
    TestHelper.success('Remark saved and in the report');
  });
});

/** Merchant Users for the agent: the re-opened Jira bug BQA-450 asks that an agent can view merchant users (read only). */
test.describe('Call Center - Merchant Users (BQA-450)', () => {
  test('TC-CC-REG-006: Merchant Users: the agent can view merchant users (BQA-450)', async ({ page, customerListPage, guide }) => {
    await TestHelper.initTest('TC-CC-REG-006', page);
    await customerListPage.goto();
    const links = await menuLinks(page);
    await guide.step('Step 1: Look for "Merchant Users" in the side menu', page.getByRole('navigation'), [`The menu shows: ${links.join(', ')}`]);
    await page.goto('/dashboard/customers/merchant_users', { waitUntil: 'domcontentloaded' });
    const sentBack = await page.waitForURL(CUSTOMER_LIST_URL, { timeout: 15000 }).then(() => true, () => false);
    await guide.step('Step 2: Type /dashboard/customers/merchant_users into the address bar', undefined, [`The page now shows: ${new URL(page.url()).pathname}`]);
    await guide.showBug(!links.includes('Merchant Users') || sentBack, {
      actual: 'the agent cannot open Merchant Users', expected: 'the agent can open Merchant Users and view the merchant users (read only)',
      lines: [links.includes('Merchant Users') ? '' : 'The side menu has no "Merchant Users".', sentBack ? 'The address goes back to the Customers list.' : ''].filter(Boolean),
    });
    expect(links, 'The side menu should offer "Merchant Users"').toContain('Merchant Users');
    expect(sentBack, 'The address should open Merchant Users, not the Customers list').toBe(false);
    await expect(page.getByRole('row').filter({ has: page.getByRole('cell') }).first(), 'Merchant users should be listed').toBeVisible({ timeout: 30000 });
    await expect(page.getByRole('button', { name: /add|edit|update|delete|remove/i }), 'Read only: no button that changes a merchant').toHaveCount(0);
    TestHelper.success('Merchant Users open read only');
  });
});
