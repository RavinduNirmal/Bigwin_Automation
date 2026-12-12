import { test, expect } from '../../../fixtures/call-center.fixture';
import { TestHelper } from '../../../utils/helpers/common';
import { registerCallCenterMetadata } from '../../../data/metadata/call-center';
import { BLOCKED_ADDRESSES, CALL_CENTER_CUSTOMER } from '../../../data/factories/call-center-data.factory';
import { CUSTOMER_LIST_URL } from '../../../pages/customer/customer-list.page';
import { expectAddressBlocked, expectSentToCustomerList, logOut, menuLinks, recordHeadings, watchDataRequests } from '../../../utils/helpers/call-center';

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
