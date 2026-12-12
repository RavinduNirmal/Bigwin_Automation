import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { ToastComponent } from '../../components/toast.component';

/**
 * Account Settings of the logged-in user (/dashboard/account, opened from the user panel at the top left).
 * Documented locator exception: the labels are not linked to their boxes, so boxes are found by their name attribute.
 * Success message: "Settings saved". "Status" is shown to call center agents only.
 */
export type AccountField = 'name' | 'email' | 'jobTitle' | 'mobileNumberOne' | 'mobileNumberTwo' | 'nic' | 'status' | 'organization';
export type PasswordField = 'oldPassword' | 'newPassword' | 'confirmNewPassword';

export class AccountSettingsPage extends BasePage {
  readonly toast: ToastComponent;
  readonly saveButton: Locator;
  readonly changePasswordButton: Locator;

  constructor(page: Page) {
    super(page);
    this.toast = new ToastComponent(page);
    this.saveButton = page.getByRole('button', { name: 'Save settings' });
    this.changePasswordButton = page.getByRole('button', { name: 'Change Password' });
  }

  field(name: AccountField | PasswordField): Locator {
    return this.page.locator(`input[name="${name}"]`);
  }

  message(text: string | RegExp): Locator {
    return this.page.getByText(text);
  }

  /** The drop-down that shows the Status ("Active"). */
  statusSelect(): Locator {
    return this.page.locator('[aria-haspopup="listbox"]').first();
  }

  async goto(): Promise<void> {
    await this.page.goto('/dashboard/account', { waitUntil: 'domcontentloaded' });
    await this.verifyLoaded();
  }

  /** Click the user name at the top left - it opens the account page. */
  async openFromUserPanel(userName: string): Promise<void> {
    await this.page.getByText(userName, { exact: true }).first().click();
    await this.page.getByText(/^Account/).first().click();
    await this.verifyLoaded();
  }

  async verifyLoaded(): Promise<void> {
    await expect(this.saveButton, 'Account Settings should be open').toBeVisible({ timeout: 30000 });
    await expect(this.field('email'), 'The account data should be loaded').not.toHaveValue('', { timeout: 30000 });
  }

  async value(name: AccountField): Promise<string> {
    return this.field(name).inputValue();
  }

  async fillPasswords(oldPassword: string, newPassword: string, confirm = newPassword): Promise<void> {
    await this.field('oldPassword').fill(oldPassword);
    await this.field('newPassword').fill(newPassword);
    await this.field('confirmNewPassword').fill(confirm);
  }
}
