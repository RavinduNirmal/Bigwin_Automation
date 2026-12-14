import { test, expect } from '../../../fixtures/call-center.fixture';
import { TestHelper } from '../../../utils/helpers/common';
import { registerCallCenterMetadata } from '../../../data/metadata/call-center';
import { LoginPage } from '../../../pages/auth/login.page';
import { AccountSettingsPage } from '../../../pages/account/account-settings.page';
import {
  adminAuthorization, blockSaves, captureSaveSettings, changePassword, expectSaveRefused, sendOwnUpdate, storedStatus, logOut, PASSWORD_RECOVERY_FILE, rememberTemporaryPassword, temporaryPassword,
} from '../../../utils/helpers/call-center';

registerCallCenterMetadata();
test.describe.configure({ mode: 'default', timeout: 240000 });

const ACCOUNT_API = /\/api\/(admin-users|auth)\/|password/i;
const MOBILE_RULE = 'Mobile number must start with 07 and contain 10 digits';
const NIC_RULE = 'NIC must be 9 digits followed by V/X, or 12 digits';
const GOOD_PASSWORD = 'Abcdef1@';

/**
 * Call Center Agent Access: Account Settings of the agent. The account is SHARED, so values the PAGE must refuse are stopped
 * before they reach the server (blockSaves) and values the SERVER must refuse are put back if accepted (expectSaveRefused).
 */
test.describe('Call Center - Account Settings', () => {
  test.beforeEach(async ({ accountSettingsPage }) => {
    await accountSettingsPage.goto();
  });

  test('TC-CC-ACC-001: The agent can open Account Settings and sees only the own account', async ({ page, customerListPage, accountSettingsPage: account, agentCredentials }) => {
    await TestHelper.initTest('TC-CC-ACC-001', page);
    await customerListPage.goto();
    await account.openFromUserPanel('Call Center');
    expect(await account.value('email'), 'Own email address').toBe(agentCredentials.username);
    for (const field of ['name', 'jobTitle', 'mobileNumberOne', 'mobileNumberTwo', 'nic', 'status', 'organization'] as const) {
      await expect(account.field(field), `Box "${field}"`).toBeAttached();
    }
    await expect(account.changePasswordButton, '"Change Password" part').toBeVisible();
    expect(await page.getByRole('tab').allInnerTexts(), 'No other settings').toEqual(['General']);
    TestHelper.success('Own account only');
  });

  test('TC-CC-ACC-002: An email address of another user is refused', async ({ page, accountSettingsPage: account, admin }) => {
    await TestHelper.initTest('TC-CC-ACC-002', page);
    await admin.account.goto();
    await expectSaveRefused(account, 'email', await admin.account.value('email'), 'This email address is already registered.');
    TestHelper.success('Taken email address refused');
  });

  test('TC-CC-ACC-003: A primary mobile number of another user is refused', async ({ page, accountSettingsPage: account, admin }) => {
    await TestHelper.initTest('TC-CC-ACC-003', page);
    await admin.account.goto();
    await expectSaveRefused(account, 'mobileNumberOne', await admin.account.value('mobileNumberOne'), 'This primary mobile number is already registered.');
    TestHelper.success('Taken primary number refused');
  });

  test('TC-CC-ACC-004: A secondary mobile number of another user is refused', async ({ page, accountSettingsPage: account, admin }) => {
    await TestHelper.initTest('TC-CC-ACC-004', page);
    await admin.account.goto();
    await expectSaveRefused(account, 'mobileNumberTwo', await admin.account.value('mobileNumberOne'), 'This secondary mobile number is already registered.');
    TestHelper.success('Taken secondary number refused');
  });

  test('TC-CC-ACC-005: The secondary mobile number must differ from the primary number', async ({ page, accountSettingsPage: account }) => {
    await TestHelper.initTest('TC-CC-ACC-005', page);
    await expectSaveRefused(account, 'mobileNumberTwo', await account.value('mobileNumberOne'), /must be different from the primary mobile number/);
    TestHelper.success('Same number refused');
  });

  test('TC-CC-ACC-006: Mobile numbers must have the form 07XXXXXXXX', async ({ page, accountSettingsPage: account }) => {
    await TestHelper.initTest('TC-CC-ACC-006', page);
    const tried = await blockSaves(page, ACCOUNT_API);
    for (const field of ['mobileNumberOne', 'mobileNumberTwo'] as const) {
      const before = await account.value(field);
      for (const wrong of ['12345', '0816468713', '07164687130', '07164abc13']) {
        await account.field(field).fill(wrong);
        await account.saveButton.click();
        await expect(account.message(MOBILE_RULE), `${field} "${wrong}" should be refused`).toBeVisible();
        await account.field(field).fill(before);
        await expect(account.message(MOBILE_RULE), 'The message should go away for a right number').toHaveCount(0);
      }
    }
    expect(tried, 'Nothing may be sent').toEqual([]);
    TestHelper.success('Wrong numbers refused');
  });

  test('TC-CC-ACC-007: A NIC of another user is refused', async ({ page, accountSettingsPage: account, admin }) => {
    await TestHelper.initTest('TC-CC-ACC-007', page);
    await admin.account.goto();
    await expectSaveRefused(account, 'nic', await admin.account.value('nic'), 'This NIC number is already registered.');
    TestHelper.success('Taken NIC refused');
  });

  test('TC-CC-ACC-008: A NIC in a wrong form is refused', async ({ page, accountSettingsPage: account }) => {
    await TestHelper.initTest('TC-CC-ACC-008', page);
    const tried = await blockSaves(page, ACCOUNT_API);
    const right = ['123456789V', '123456789X', '200012345678', '123456789V'];
    for (const [i, wrong] of ['12345', '123456789A', '12345678V', '2000123456789'].entries()) {
      await account.field('nic').fill(wrong);
      await account.saveButton.click();
      await expect(account.message(NIC_RULE), `NIC "${wrong}" should be refused`).toBeVisible();
      await account.field('nic').fill(right[i]);
      await account.field('name').click();
      await expect(account.message(NIC_RULE), `NIC "${right[i]}" should be accepted by the page`).toHaveCount(0);
    }
    expect(tried, 'Nothing may be sent').toEqual([]);
    TestHelper.success('Wrong NICs refused');
  });

  test('TC-CC-ACC-009: The Status box is shown to the agent and not to other roles', async ({ page, accountSettingsPage: account, admin }) => {
    await TestHelper.initTest('TC-CC-ACC-009', page);
    await expect(account.field('status'), 'The agent should see "Status"').toBeAttached();
    await admin.account.goto();
    await expect(admin.account.field('status'), 'The super-admin should not see "Status"').toHaveCount(0);
    TestHelper.success('Status for the agent only');
  });

  test('TC-CC-ACC-010: Status offers only Active / Inactive and the agent cannot change or type it', async ({ page, accountSettingsPage: account }) => {
    await TestHelper.initTest('TC-CC-ACC-010', page);
    await expect(account.statusSelect(), 'Value of "Status"').toHaveText(/^(Active|Inactive)$/);
    await expect(account.statusSelect(), 'The box should be locked').toHaveAttribute('aria-disabled', 'true');
    await expect(account.field('status'), 'Nothing can be typed').toBeDisabled();
    TestHelper.success('Status is locked');
  });

  test('TC-CC-ACC-011: The server refuses a wrong status and a change of the own status', async ({ page, accountSettingsPage: account }) => {
    await TestHelper.initTest('TC-CC-ACC-011', page);
    // the page never sends a status: the test adds one to the agent's own "Save settings" request, as Postman would
    const request = await captureSaveSettings(account);
    const answers: Record<string, { status: number; message: string }> = {};
    try {
      for (const value of ['TEST', 'INACTIVE']) {
        answers[value] = await sendOwnUpdate(account, request, { status: value });
        await TestHelper.attachText(`status ${value}`, `${answers[value].status} "${answers[value].message}"`);
      }
    } finally {
      // the shared agent account must stay usable: put ACTIVE back if the server took a status (agent first, then the super-admin)
      if ((await storedStatus(account, request)) !== 'ACTIVE') {
        await sendOwnUpdate(account, request, { status: 'ACTIVE' });
        if ((await storedStatus(account, request)) !== 'ACTIVE') await sendOwnUpdate(account, request, { status: 'ACTIVE' }, adminAuthorization(request.authorization));
        expect(await storedStatus(account, request), 'Clean-up: the agent account should be ACTIVE again').toBe('ACTIVE');
      }
    }
    for (const [value, answer] of Object.entries(answers)) {
      expect.soft(answer.status, `status ${value} should be refused (the server answered "${answer.message}")`).toBeGreaterThanOrEqual(400);
      expect.soft(answer.status, `status ${value}: 401 means the request itself was not accepted as the agent - not a real refusal`).not.toBe(401);
      expect.soft(answer.message, `status ${value}: the refusal should say why`).toMatch(/\w{4,}/);
    }
    await account.goto();
    await expect(account.statusSelect(), 'Account Settings still shows "Active"').toHaveText('Active');
    expect(Object.values(answers).every((a) => a.status >= 400), 'Both requests should be refused').toBe(true);
    TestHelper.success(`Still Active - ${Object.entries(answers).map(([v, a]) => `${v}: ${a.status} "${a.message}"`).join('; ')}`);
  });

  test('TC-CC-ACC-012: The Organization box can only be read', async ({ page, accountSettingsPage: account }) => {
    await TestHelper.initTest('TC-CC-ACC-012', page);
    await expect(account.field('organization')).toHaveValue('BIGWIN');
    await account.field('organization').click();
    await page.keyboard.type('Test');
    await expect(account.field('organization'), 'The text cannot be typed').toHaveValue('BIGWIN');
    await account.saveButton.click();
    await account.toast.verifySuccessToast('Settings saved');
    await account.goto();
    await expect(account.field('organization'), 'Still BIGWIN after saving').toHaveValue('BIGWIN');
    TestHelper.success('Organization is read only');
  });

  test('TC-CC-ACC-013: A weak new password is refused', async ({ page, accountSettingsPage: account }) => {
    await TestHelper.initTest('TC-CC-ACC-013', page);
    const tried = await blockSaves(page, ACCOUNT_API);
    await expect(account.message(/Use 8-128 characters with no spaces/).first(), 'The rule is shown under the box').toBeVisible();
    const weak = {
      'Abc12@x': 'Password must be at least 8 characters',
      'abcdef1@': 'Password must contain at least one uppercase letter',
      'ABCDEF1@': 'Password must contain at least one lowercase letter',
      'Abcdefg@': 'Password must contain at least one number',
      Abcdefg1: 'Password must contain at least one special character',
      'Abcd ef1@': 'Password must not contain spaces',
      [`Aa1@${'b'.repeat(125)}`]: 'Password must not exceed 128 characters',
    };
    for (const [password, message] of Object.entries(weak)) {
      await account.fillPasswords('any old password', password); // nothing is sent, so the real one is not needed
      await account.changePasswordButton.click();
      await expect(account.message(message).first(), `"${password.slice(0, 12)}" should be refused`).toBeVisible();
    }
    expect(tried, 'The password may not be sent').toEqual([]);
    TestHelper.success('7 weak passwords refused');
  });

  test('TC-CC-ACC-014: Two different new passwords are refused', async ({ page, accountSettingsPage: account }) => {
    await TestHelper.initTest('TC-CC-ACC-014', page);
    const tried = await blockSaves(page, ACCOUNT_API);
    await account.fillPasswords('any old password', GOOD_PASSWORD, 'Abcdef2@');
    await account.changePasswordButton.click();
    await expect(account.message('New Password and Confirm Password do not match.').first(), 'The message should be shown').toBeVisible();
    expect(tried, 'The password may not be sent').toEqual([]);
    TestHelper.success('Different passwords refused');
  });

  test('TC-CC-ACC-016: A wrong or empty old password shows a readable message', async ({ page, accountSettingsPage: account }) => {
    await TestHelper.initTest('TC-CC-ACC-016', page);
    const tried = await blockSaves(page, ACCOUNT_API);
    await account.fillPasswords('', GOOD_PASSWORD);
    await account.changePasswordButton.click();
    await expect(account.message('Old password is required').first(), 'Message for an empty old password').toBeVisible();
    await account.fillPasswords('x', GOOD_PASSWORD);
    await account.changePasswordButton.click();
    const message = account.message(/must be at least 3 characters/).first();
    await expect(message, 'Message for a too short old password').toBeVisible();
    expect(tried, 'The password may not be sent').toEqual([]);
    await expect(message, 'The message should use the name of the box, "Old Password"').toHaveText(/^Old password/i);
    TestHelper.success('Readable messages');
  });
});

/**
 * TC-CC-ACC-015 changes the password of the SHARED agent account and sets the old one back at the end. Other tests running at the
 * same time could fail while the temporary password is active, so it only runs on request: npm run test:call-center:password
 */
test.describe('Call Center - Password change', () => {
  test.use({ restoreSession: false, storageState: { cookies: [], origins: [] } });

  test('TC-CC-ACC-015: A strong new password works and the old one does not', { tag: '@password' }, async ({ page, browser, loginPage, accountSettingsPage: account, agentCredentials }) => {
    test.skip(process.env.CALL_CENTER_CHANGE_PASSWORD !== '1', 'Changes the password of the shared agent account - run alone with npm run test:call-center:password');
    await TestHelper.initTest('TC-CC-ACC-015', page);
    const { username, password: oldPassword, otp } = agentCredentials;
    const newPassword = temporaryPassword();
    let active = oldPassword;
    const relogin = async (password: string) => {
      await page.evaluate(() => localStorage.clear());
      await loginPage.goto();
      await loginPage.loginWithOtp(username, password, otp, 'List');
    };

    try {
      await loginPage.goto();
      await loginPage.loginWithOtp(username, oldPassword, otp, 'List');
      await account.goto();
      const changed = await changePassword(account, oldPassword, newPassword);
      if (changed.status < 400) {
        active = newPassword;
        rememberTemporaryPassword(newPassword);
      }
      await TestHelper.attachText('Change Password', `${changed.status} "${changed.message}" (email sent: "${changed.sentEmail}")`);
      expect(changed.sentEmail, `The page should send the agent's own email with the passwords (the server answered "${changed.message}")`).toBe(username);
      expect(changed.status, `The server should accept the new password (message: "${changed.message}")`).toBeLessThan(400);
      expect(changed.message, 'A success message should be shown').toMatch(/success|changed|updated/i);

      await test.step('The old password is refused', async () => {
        await logOut(page, 'Call Center');
        await loginPage.login(username, oldPassword);
        await loginPage.verifyLoginError();
        await loginPage.verifyStillOnLoginPage();
      });
      await test.step('The new password works', () => relogin(newPassword));
    } finally {
      if (active !== oldPassword) {
        await test.step('Clean-up: set the old password back', async () => {
          // a fresh browser window: in the same window, a second change after a successful one sends no email and is refused
          const context = await browser.newContext();
          try {
            const fresh = await context.newPage();
            const freshLogin = new LoginPage(fresh);
            const freshAccount = new AccountSettingsPage(fresh);
            await freshLogin.goto();
            await freshLogin.loginWithOtp(username, active, otp, 'List');
            await freshAccount.goto();
            const back = await changePassword(freshAccount, active, oldPassword);
            await TestHelper.attachText('Set the old password back', `${back.status} "${back.message}" (email sent: ${back.sentEmail})`);
            expect(back.status, `Setting the old password back failed ("${back.message}") - the temporary password is in ${PASSWORD_RECOVERY_FILE}`).toBeLessThan(400);
            rememberTemporaryPassword(undefined);
            await logOut(fresh, 'Call Center');
            await freshLogin.loginWithOtp(username, oldPassword, otp, 'List');
          } finally {
            await context.close();
          }
        });
      }
    }
    TestHelper.success('New password works, old refused, old password set back');
  });
});
