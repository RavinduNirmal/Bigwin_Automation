import { expect } from '@playwright/test';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { AccountField, AccountSettingsPage } from '../../../pages/account/account-settings.page';
import { AUTH_DIR, STORAGE_STATE } from '../../../config/auth-paths';

/**
 * TC-CC-ACC-015 changes the password of the shared agent account and sets it back. While the temporary password is active it
 * is kept in this git-ignored file, so the account can be recovered by hand if setting it back fails.
 */
export const PASSWORD_RECOVERY_FILE = path.join(AUTH_DIR, 'call-center-temporary-password.txt');

/** A new password that follows the rule (8-128 characters, capital, small letter, number, special sign, no spaces). */
export function temporaryPassword(): string {
  return `Qa${crypto.randomBytes(4).toString('hex')}#7Z`;
}

export function rememberTemporaryPassword(password: string | undefined): void {
  if (password) {
    fs.mkdirSync(AUTH_DIR, { recursive: true });
    fs.writeFileSync(PASSWORD_RECOVERY_FILE, `${new Date().toISOString()} temporary password of the call center agent: ${password}\n`);
  } else {
    fs.rmSync(PASSWORD_RECOVERY_FILE, { force: true });
  }
}

/**
 * Fills the three password boxes, clicks "Change Password" and returns the server status, the message shown and the email the
 * page sent with the passwords (the server refuses a change whose email is not the logged-in user's).
 */
export async function changePassword(account: AccountSettingsPage, oldPassword: string, newPassword: string): Promise<{ status: number; message: string; sentEmail: string }> {
  await account.fillPasswords(oldPassword, newPassword);
  const answered = account.page.waitForResponse((r) => !['GET', 'OPTIONS'].includes(r.request().method()) && /password|\/admin-users\/|\/auth\//i.test(r.url()), { timeout: 60000 });
  await account.changePasswordButton.click();
  const response = await answered;
  const sentEmail = String((response.request().postDataJSON() as { email?: string } | null)?.email ?? '');
  const toast = account.toast.getToast().filter({ hasText: /\S/ }).first();
  await expect(toast, 'A message should be shown after "Change Password"').toBeVisible({ timeout: 15000 });
  return { status: response.status(), message: (await toast.innerText()).trim(), sentEmail };
}

/**
 * Types a value the server must refuse, saves, and checks the message and that the old value is still there.
 * If the server accepts it by mistake, the old value is saved back before the test fails.
 */
export async function expectSaveRefused(account: AccountSettingsPage, field: AccountField, value: string, message: string | RegExp): Promise<void> {
  await account.goto();
  const before = await account.value(field);
  await account.field(field).fill(value);
  const answered = account.page.waitForResponse((r) => r.request().method() === 'PUT' && /\/admin-users\//.test(r.url()), { timeout: 60000 });
  await account.saveButton.click();
  const accepted = (await answered).status() < 400;
  const shown = accepted ? [] : await readMessages(account, message);
  await account.goto();
  const after = await account.value(field);
  if (after !== before) {
    await account.field(field).fill(before);
    await account.saveButton.click();
    await account.toast.verifySuccessToast('Settings saved');
  }
  expect(accepted, `The server should refuse this ${field}`).toBe(false);
  expect(shown.join(' | '), 'The message should say what is wrong').toMatch(message);
  expect(after, `${field} should keep its old value after a refresh`).toBe(before);
}

async function readMessages(account: AccountSettingsPage, message: string | RegExp): Promise<string[]> {
  await account.toast.getToast().filter({ hasText: /\S/ }).first().or(account.message(message).first()).first().waitFor({ timeout: 15000 });
  const inPage = await account.message(message).allInnerTexts();
  return [...(await account.toast.getToastMessages()), ...inPage];
}

/** The "Save settings" request of the logged-in user, as the page sends it (address, token, body). */
export interface OwnUpdateRequest {
  url: string;
  authorization: string;
  body: Record<string, unknown>;
}

/** Clicks "Save settings" without changing anything and returns the request the page sent (the settings stay the same). */
export async function captureSaveSettings(account: AccountSettingsPage): Promise<OwnUpdateRequest> {
  await account.goto();
  const sent = account.page.waitForRequest((r) => r.method() === 'PUT' && /\/api\/admin-users\/[0-9a-f-]{36}$/.test(r.url()), { timeout: 60000 });
  await account.saveButton.click();
  const request = await sent;
  await account.toast.verifySuccessToast('Settings saved');
  return { url: request.url(), authorization: (await request.allHeaders()).authorization ?? '', body: request.postDataJSON() as Record<string, unknown> };
}

/** Sends the own "Save settings" request with changed values, as a tool like Postman would. */
export async function sendOwnUpdate(account: AccountSettingsPage, request: OwnUpdateRequest, changes: Record<string, unknown>, authorization = request.authorization): Promise<{ status: number; message: string }> {
  const response = await account.page.request.put(request.url, {
    headers: { authorization, 'content-type': 'application/json' }, data: { ...request.body, ...changes }, failOnStatusCode: false,
  });
  const text = await response.text();
  const message = /"(?:errorMessage|error|message)"\s*:\s*"([^"]*)"/.exec(text)?.[1] ?? text.slice(0, 200);
  return { status: response.status(), message };
}

/** The status the server holds for the user of the request ("ACTIVE", "INACTIVE" ...). */
export async function storedStatus(account: AccountSettingsPage, request: OwnUpdateRequest): Promise<string> {
  const response = await account.page.request.get(request.url, { headers: { authorization: request.authorization } });
  return String(((await response.json()) as { status?: string }).status ?? '');
}

/** Authorization header of the saved super-admin session, in the same form as `sample` (only to repair the agent account). */
export function adminAuthorization(sample: string): string {
  const state = JSON.parse(fs.readFileSync(STORAGE_STATE, 'utf-8')) as { origins: { localStorage: { name: string; value: string }[] }[] };
  const token = state.origins.flatMap((o) => o.localStorage).find((i) => i.name === 'accesstoken')?.value ?? '';
  return /^Bearer /i.test(sample) ? `Bearer ${token}` : token;
}
