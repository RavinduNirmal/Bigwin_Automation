import { Page } from '@playwright/test';
import * as fs from 'fs';
import { test as base } from './network-monitor.fixture'; // adds the automatic network monitor
import { CALL_CENTER_STORAGE_STATE, STORAGE_STATE } from '../config/auth-paths';
import { LoginPage } from '../pages/auth/login.page';
import { CustomerListPage } from '../pages/customer/customer-list.page';
import { CustomerDetailPage } from '../pages/customer/customer-detail.page';
import { AccountSettingsPage } from '../pages/account/account-settings.page';
import { ReportsPage } from '../pages/reports/reports.page';
import { ScreenGuide } from '../utils/helpers/common';
import { CALL_CENTER_CUSTOMER } from '../data/factories/call-center-data.factory';

/**
 * Fixtures for Call Center Agent Access. `page` is logged in as the AGENT (project "call-center", session of
 * tests/call-center.setup.ts). `admin` is a second browser window logged in as the super-admin, only to compare.
 * Tests of the login itself start logged out:
 *   test.use({ restoreSession: false, storageState: { cookies: [], origins: [] } })
 */
interface AdminWindow {
  page: Page;
  list: CustomerListPage;
  detail: CustomerDetailPage;
  account: AccountSettingsPage;
  reports: ReportsPage;
}

type CallCenterFixtures = {
  loginPage: LoginPage;
  customerListPage: CustomerListPage;
  customerDetailPage: CustomerDetailPage;
  accountSettingsPage: AccountSettingsPage;
  admin: AdminWindow;
  /** "User ID" of the test customer, read through the agent's own search. */
  openTestCustomer: () => Promise<string>;
  agentCredentials: { username: string; password: string; otp: string };
  /** Captions and frames on the screen for the video of a defect. */
  guide: ScreenGuide;
  /** Automatic: the video of a failed test ends with the reason in plain words. */
  failureCaption: void;
};

export const test = base.extend<CallCenterFixtures & { restoreSession: boolean }>({
  restoreSession: [true, { option: true }],

  context: async ({ context, restoreSession, agentCredentials }, use, testInfo) => {
    testInfo.skip(!agentCredentials.password, 'No call center agent account - create config/env/<env>.local.json (see CLAUDE.md)');
    if (restoreSession && !fs.existsSync(CALL_CENTER_STORAGE_STATE)) {
      throw new Error(`No saved agent session at ${CALL_CENTER_STORAGE_STATE}. Run: npx playwright test --project=setup-call-center`);
    }
    await use(context);
  },

  agentCredentials: async ({}, use) => {
    await use({
      username: process.env.CALL_CENTER_USERNAME || '',
      password: process.env.CALL_CENTER_PASSWORD || '',
      otp: process.env.CALL_CENTER_OTP || '',
    });
  },

  guide: async ({ page }, use) => {
    await use(new ScreenGuide(page));
  },

  failureCaption: [async ({ page, guide }, use, testInfo) => {
    await use();
    if (testInfo.status === testInfo.expectedStatus || testInfo.status === 'skipped' || page.isClosed()) return;
    // eslint-disable-next-line no-control-regex
    const reason = (testInfo.error?.message ?? 'see the report').replace(/\u001b\[\d+m/g, '').replace(/^Error: /, '').split('\n')[0];
    await guide.showFailure(testInfo.title, reason).catch(() => undefined); // only an explanation - never a second error
  }, { auto: true }],

  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  customerListPage: async ({ page }, use) => {
    await use(new CustomerListPage(page));
  },

  customerDetailPage: async ({ page }, use) => {
    await use(new CustomerDetailPage(page));
  },

  accountSettingsPage: async ({ page }, use) => {
    await use(new AccountSettingsPage(page));
  },

  openTestCustomer: async ({ customerListPage, customerDetailPage }, use) => {
    await use(async () => {
      await customerListPage.goto();
      await customerListPage.openCustomer(CALL_CENTER_CUSTOMER.phone);
      await customerDetailPage.verifyLoaded();
      return customerDetailPage.customerIdFromUrl();
    });
  },

  admin: async ({ browser }, use) => {
    const context = await browser.newContext({ storageState: STORAGE_STATE });
    const page = await context.newPage();
    await use({
      page,
      list: new CustomerListPage(page),
      detail: new CustomerDetailPage(page),
      account: new AccountSettingsPage(page),
      reports: new ReportsPage(page),
    });
    await context.close();
  },
});

export { expect } from '@playwright/test';
