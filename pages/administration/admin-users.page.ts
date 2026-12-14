import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from '../base.page';

/**
 * Administration > Add User (/dashboard/administration): the list of admin users (Code, User Name, Role, Status) and the
 * "Add User" / "Update User" dialogs. Super-admin only.
 *
 * App facts (2026-12-12): the form has no password - the server sends one by email ("password": "" is posted). Last Name takes
 * letters, spaces, apostrophes and hyphens only. Every user also gets the role ADMIN next to the chosen roles; the group
 * decides what the user may open. Delete has no confirmation and is a soft delete (Status "Deleted").
 * Documented locator exception: the three drop-downs have no linked label, so they are found by their MUI id.
 */
export interface AdminUserAccess {
  email: string;
  primaryRole: string;
  roles: string[];
  groups: string[];
}

export class AdminUsersPage extends BasePage {
  readonly dialog: Locator;

  constructor(page: Page) {
    super(page);
    this.dialog = page.getByRole('dialog');
  }

  async goto(): Promise<void> {
    await this.page.goto('/dashboard/administration', { waitUntil: 'domcontentloaded' });
    await expect(this.rows().first(), 'The admin users should be listed').toBeVisible({ timeout: 45000 });
  }

  rows(): Locator {
    return this.page.getByRole('row').filter({ has: this.page.getByRole('cell') });
  }

  private select(name: 'primaryRoleId' | 'roleIdsToAdd' | 'groupIdsToAdd'): Locator {
    return this.dialog.locator(`#mui-component-select-${name}`);
  }

  /** Opens "Update User" of a row and reads email, roles and groups (the dialog is closed again with "Cancel"). */
  async readAccess(row: Locator): Promise<AdminUserAccess> {
    await row.getByRole('button').last().click();
    await this.page.getByRole('menuitem', { name: 'Edit', exact: true }).click();
    await expect(this.dialog.getByText('Update User'), '"Update User" should open').toBeVisible({ timeout: 20000 });
    await expect(this.dialog.locator('input[name="email"]'), 'The user data should be loaded').not.toHaveValue('', { timeout: 20000 });
    const chips = async (name: 'primaryRoleId' | 'roleIdsToAdd' | 'groupIdsToAdd') =>
      (await this.select(name).innerText()).split('\n').map((t) => t.replace(/\u200b/g, '').trim()).filter(Boolean);
    const access = {
      email: await this.dialog.locator('input[name="email"]').inputValue(),
      primaryRole: (await chips('primaryRoleId')).join(' '),
      roles: await chips('roleIdsToAdd'),
      groups: await chips('groupIdsToAdd'),
    };
    await this.dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(this.dialog, 'The dialog should close').toHaveCount(0);
    return access;
  }

  /** Finds the active user with this email among the users of a role (reads each "Update User" dialog). */
  async findByEmail(email: string, role: string): Promise<AdminUserAccess | undefined> {
    const candidates = this.rows().filter({ hasText: role }).filter({ hasText: 'Active' });
    const count = await candidates.count();
    for (let i = 0; i < count; i++) {
      const access = await this.readAccess(candidates.nth(i));
      if (access.email.toLowerCase() === email.toLowerCase()) return access;
    }
    return undefined;
  }
}
