import { test as setup, expect } from '@playwright/test';
import * as fs from 'fs';
import { LoginPage } from '../pages/auth/login.page';
import { AUTH_DIR, CALL_CENTER_STORAGE_STATE } from '../config/auth-paths';

/**
 * Logs in ONCE per run as the call center agent (role CALL-CENTER) and saves the session for the "call-center" project.
 * The account comes from CALL_CENTER_USERNAME / CALL_CENTER_PASSWORD or the git-ignored config/env/<env>.local.json
 * (see config/global-setup.ts). Without it this setup and all call center tests are skipped with that reason.
 */
setup('authenticate as call center agent', async ({ page }) => {
  setup.setTimeout(300000);
  const { CALL_CENTER_USERNAME: username, CALL_CENTER_PASSWORD: password, CALL_CENTER_OTP: otp } = process.env;
  setup.skip(!username || !password || !otp, 'No call center agent account - create config/env/<env>.local.json (see CLAUDE.md)');

  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.verifyPageLoaded();
  await loginPage.loginWithOtp(username!, password!, otp!, 'List');
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('accesstoken')), { message: 'App did not store an auth token after the agent login' })
    .toBeTruthy();
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  await page.context().storageState({ path: CALL_CENTER_STORAGE_STATE });
});
