import { expect } from '@playwright/test';
import { AccountField, AccountSettingsPage } from '../../../pages/account/account-settings.page';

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
