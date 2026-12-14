import { test, expect } from '../../../fixtures/call-center.fixture';
import { TestHelper } from '../../../utils/helpers/common';
import { registerCallCenterMetadata } from '../../../data/metadata/call-center';
import { BLOCKED_ADDRESSES, CALL_CENTER_CUSTOMER } from '../../../data/factories/call-center-data.factory';
import { CUSTOMER_LIST_URL } from '../../../pages/customer/customer-list.page';
import { AdminUsersPage } from '../../../pages/administration/admin-users.page';
import {
  brokenSession, expectAddressBlocked, expectSentToCustomerList, logOut, menuLinks, readSession, recordHeadings, replaceSession, watchDataRequests,
} from '../../../utils/helpers/call-center';

registerCallCenterMetadata();
test.describe.configure({ mode: 'default', timeout: 240000 });

/** Call Center Agent Access: what an agent may open. Agent = role CALL-CENTER, session of tests/call-center.setup.ts. */
test.describe('Call Center - Login', () => {
  test.use({ restoreSession: false, storageState: { cookies: [], origins: [] } });

  test('TC-CC-NAV-001: The agent logs in and lands on the Customers list', async ({ page, loginPage, customerListPage, agentCredentials }) => {
    await TestHelper.initTest('TC-CC-NAV-001', page);
    await loginPage.goto();
    await loginPage.loginWithOtp(agentCredentials.username, agentCredentials.password, agentCredentials.otp, 'List');
    expect(loginPage.otpModal.lastAlertMessage, 'Message after the OTP').toBe('Successfully validated OTP');
    await customerListPage.verifyLoaded();
    await expect(page.getByText('CALL-CENTER', { exact: true }), 'The user panel should show the role').toBeVisible();
    await expect(page.getByText('Call Center', { exact: true }).first(), 'The user panel should show the agent name').toBeVisible();
    TestHelper.success('Agent lands on Customers > List');
  });

  test('TC-CC-NAV-010: After logging out and in again the agent is still restricted', async ({ page, loginPage, customerListPage, customerDetailPage, openTestCustomer, agentCredentials }) => {
    await TestHelper.initTest('TC-CC-NAV-010', page);
    const { username, password, otp } = agentCredentials;
    await loginPage.goto();
    await loginPage.loginWithOtp(username, password, otp, 'List');
    await openTestCustomer();
    await logOut(page, 'Call Center');
    await page.goBack();
    await expect(page, 'Back should not leave the login page').toHaveURL(/\/auth\/jwt\/login/, { timeout: 20000 });
    await expect(loginPage.emailField(), 'The login form should be shown').toBeVisible();
    await expect(customerDetailPage.profileHeading, 'No customer data may be shown').toHaveCount(0);
    await loginPage.goto();
    await loginPage.loginWithOtp(username, password, otp, 'List');
    await customerListPage.verifyLoaded();
    expect(await menuLinks(page), 'Menu after the new login').toEqual(['List']);
    await expectSentToCustomerList(page, '/dashboard/draw');
    TestHelper.success('Still restricted after a new login');
  });

  test('TC-CC-NAV-011: An expired session asks the agent to log in again', async ({ page, loginPage, customerListPage: list, agentCredentials, guide }) => {
    await TestHelper.initTest('TC-CC-NAV-011', page);
    const { username, password, otp } = agentCredentials;
    // an own fresh login: if the app ends the session on the server, the saved session of the other tests is not touched
    await loginPage.goto();
    await loginPage.loginWithOtp(username, password, otp, 'List');
    const valid = await readSession(page);
    const dataReturned: string[] = [];
    page.on('response', (r) => { if (list.isSearchResponse(r) && r.status() < 400) dataReturned.push(`${r.status()} ${r.url().split('?')[1]}`); });

    // the two the SERVER must refuse first; "time is over" last, because the app may end that (valid) session for good.
    // The app keeps the token in memory after the login and reads the browser storage when a page loads - hence the refresh.
    // Soft checks: each kind of session is reported, even when an earlier one fails.
    const failed: string[] = [];
    for (const kind of ['wrong token', 'expired token', 'time is over'] as const) {
      await test.step(`Session: ${kind}`, async () => {
        await replaceSession(page, valid);
        await list.goto();
        await replaceSession(page, brokenSession(kind, valid));
        dataReturned.length = 0;
        await page.reload({ waitUntil: 'domcontentloaded' });
        const sentToLogin = await page.waitForURL(/\/auth\/jwt\/login/, { timeout: 15000 }).then(() => true, () => false);
        if (!sentToLogin && (await list.searchBox.isVisible())) await list.typeSearch(CALL_CENTER_CUSTOMER.phone);
        await guide.step(`Session "${kind}": the browser holds an unusable session, the page was refreshed and 0716468713 searched`, undefined,
          [`The page now shows: ${new URL(page.url()).pathname}`], 4);
        await guide.showBug(!/\/auth\/jwt\/login/.test(page.url()), {
          actual: `with a ${kind} the portal stays open`, expected: 'the "Login" page opens',
          lines: ['No message is shown, the user panel has no name and the list says "Resources are not available".'],
        });
        await expect.soft(page, `${kind}: the "Login" page should open`).toHaveURL(/\/auth\/jwt\/login/, { timeout: 30000 });
        await expect.soft(list.rowFor(CALL_CENTER_CUSTOMER.phone), `${kind}: no customer data may be shown`).toHaveCount(0);
        expect.soft(dataReturned, `${kind}: the server may not return customer data`).toEqual([]);
        if (!/\/auth\/jwt\/login/.test(page.url()) || dataReturned.length > 0) failed.push(kind);
      });
    }

    await page.evaluate(() => localStorage.clear());
    await loginPage.goto();
    await loginPage.loginWithOtp(username, password, otp, 'List');
    await list.verifyLoaded();
    expect(await menuLinks(page), 'Menu after the new login').toEqual(['List']);
    expect(failed, 'Sessions that did NOT end on the login page').toEqual([]);
    TestHelper.success('Every unusable session ends on the login page');
  });
});

test.describe('Call Center - Account without the group', () => {
  test.use({ restoreSession: false, storageState: { cookies: [], origins: [] } });

  test('TC-CC-NAV-012: An agent account without the "Call Center" group gets no access', async ({ page, loginPage, customerListPage: list, admin, agentCredentials }) => {
    await TestHelper.initTest('TC-CC-NAV-012', page);
    const username = process.env.CALL_CENTER_NOGROUP_USERNAME ?? '';
    const password = process.env.CALL_CENTER_NOGROUP_PASSWORD ?? '';
    test.skip(!username || !password, 'No second agent account without the group - add "callCenterNoGroup" to config/env/<env>.local.json (see the metadata of TC-CC-NAV-012)');

    await test.step('The super-admin sees role CALL-CENTER and no group on the account', async () => {
      const users = new AdminUsersPage(admin.page);
      await users.goto();
      const access = await users.findByEmail(username, 'CALL-CENTER');
      expect(access, `${username} should be an active CALL-CENTER user`).toBeDefined();
      expect(access!.primaryRole, 'Primary Role').toBe('CALL-CENTER');
      expect(access!.groups, 'Groups').toEqual([]);
    });

    const dataReturned: string[] = [];
    page.on('response', (r) => { if (list.isSearchResponse(r) && r.status() < 400) dataReturned.push(r.url().split('?')[1]); });
    const headings = await recordHeadings(page);
    await loginPage.goto();
    await loginPage.login(username, password);
    await loginPage.otpModal.waitForModal(60000);
    await loginPage.otpModal.submitOtp(agentCredentials.otp);
    await expect(page, 'The login should leave the login page').not.toHaveURL(/\/auth\/jwt\/login/, { timeout: 60000 });

    await test.step('No menu and no customer data', async () => {
      await page.goto('/dashboard/customers', { waitUntil: 'domcontentloaded' });
      await expect(page.getByRole('navigation'), 'The side menu should be shown').toBeVisible({ timeout: 30000 });
      expect(await menuLinks(page), 'The side menu should offer nothing').toEqual([]);
      if (await list.searchBox.isVisible()) await list.typeSearch(CALL_CENTER_CUSTOMER.phone);
      await expect(list.rowFor(CALL_CENTER_CUSTOMER.phone), 'No customer may be shown').toHaveCount(0);
      expect(dataReturned, 'The server may not return customer data').toEqual([]);
    });

    await test.step('No other admin page opens', async () => {
      for (const address of ['/dashboard/draw', '/dashboard/lottery', '/dashboard/administration', '/dashboard/customers/merchant_users']) {
        await page.goto(address, { waitUntil: 'domcontentloaded' });
        await expect(page.getByRole('navigation'), `${address}: the portal should load`).toBeVisible({ timeout: 30000 });
        await expect(page.getByRole('row').filter({ has: page.getByRole('cell') }), `${address}: no data may be listed`).toHaveCount(0);
      }
      const seen = (await headings()).filter((h) => !['Bigwin Admin Portal', 'Login', 'Verify OTP', 'Customers'].includes(h));
      expect(seen, 'No heading of an admin page may appear').toEqual([]);
    });
    TestHelper.success('No access without the group');
  });
});

test.describe('Call Center - Navigation', () => {
  test('TC-CC-NAV-002: The side menu shows only Customers > List', async ({ page, customerListPage }) => {
    await TestHelper.initTest('TC-CC-NAV-002', page);
    await customerListPage.goto();
    const menu = page.getByRole('navigation');
    await expect(menu.getByRole('link', { name: 'List', exact: true }), '"List" should be in the menu').toBeVisible();
    expect(await menuLinks(page), 'Links of the side menu').toEqual(['List']);
    const groups = (await menu.getByRole('button').allInnerTexts()).map((t) => t.trim()).filter(Boolean);
    expect(groups, 'Groups of the side menu').toEqual(['Customers']);
    TestHelper.success('Only Customers > List');
  });

  test('TC-CC-NAV-003: Typing the address of another admin page sends the agent back to the Customers list', async ({ page }) => {
    await TestHelper.initTest('TC-CC-NAV-003', page);
    const requests = watchDataRequests(page);
    const headings = await recordHeadings(page);
    for (const address of BLOCKED_ADDRESSES.otherMenus) {
      await test.step(address, () => expectAddressBlocked(page, `/dashboard${address}`, requests, headings));
    }
    TestHelper.success(`${BLOCKED_ADDRESSES.otherMenus.length} addresses blocked`);
  });

  test('TC-CC-NAV-004: The other Customers pages are blocked for the agent', async ({ page }) => {
    await TestHelper.initTest('TC-CC-NAV-004', page);
    const requests = watchDataRequests(page);
    const headings = await recordHeadings(page);
    for (const address of BLOCKED_ADDRESSES.customerPages) {
      await test.step(address, () => expectAddressBlocked(page, `/dashboard${address}`, requests, headings));
    }
    TestHelper.success(`${BLOCKED_ADDRESSES.customerPages.length} addresses blocked`);
  });

  test('TC-CC-NAV-005: The address /dashboard/lottery/winnings is blocked for the agent', async ({ page }) => {
    await TestHelper.initTest('TC-CC-NAV-005', page);
    await expectAddressBlocked(page, '/dashboard/lottery/winnings', watchDataRequests(page), await recordHeadings(page));
    TestHelper.success('Winning Patterns blocked');
  });

  test('TC-CC-NAV-006: The address /dashboard/sales-dashboard is blocked for the agent', async ({ page }) => {
    await TestHelper.initTest('TC-CC-NAV-006', page);
    await expectAddressBlocked(page, '/dashboard/sales-dashboard', watchDataRequests(page), await recordHeadings(page));
    TestHelper.success('Sales dashboard blocked');
  });

  test('TC-CC-NAV-007: The address /dashboard sends the agent to the Customers list', async ({ page }) => {
    await TestHelper.initTest('TC-CC-NAV-007', page);
    await expectSentToCustomerList(page, '/');
    await expectSentToCustomerList(page, '/dashboard');
    TestHelper.success('Both addresses end on Customers > List');
  });

  test('TC-CC-NAV-008: Refresh, Back and Forward work on the allowed pages', async ({ page, customerListPage, customerDetailPage, openTestCustomer }) => {
    await TestHelper.initTest('TC-CC-NAV-008', page);
    await customerListPage.goto();
    await page.reload();
    await customerListPage.verifyLoaded();
    await openTestCustomer();
    await page.reload();
    await customerDetailPage.verifyLoaded();
    expect(await customerDetailPage.profileValue('Phone'), 'The same customer after a refresh').toBe(CALL_CENTER_CUSTOMER.phone);
    await page.goBack();
    await customerListPage.verifyLoaded();
    await page.goForward();
    await customerDetailPage.verifyLoaded();
    TestHelper.success('Refresh, Back and Forward work');
  });

  test('TC-CC-NAV-009: Refreshing on a blocked address still ends on the Customers list', async ({ page, customerListPage }) => {
    await TestHelper.initTest('TC-CC-NAV-009', page);
    const headings = await recordHeadings(page);
    await customerListPage.goto();
    await page.goto('/dashboard/draw', { waitUntil: 'commit' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await customerListPage.verifyLoaded();
    expect((await headings()).filter((h) => /draw/i.test(h)), 'The draws page may not be shown').toEqual([]);
    await page.goBack();
    await expect(page, 'Back should end on Customers > List').toHaveURL(CUSTOMER_LIST_URL);
    await customerListPage.verifyLoaded();
    TestHelper.success('Always Customers > List');
  });
});
