import { Page, Download, expect } from '@playwright/test';
import { BasePage } from '../base.page';

/** Reports (/dashboard/orders, super-admin). Every report is a card with its title, dates and one button. */
export class ReportsPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  async goto(): Promise<void> {
    await this.page.goto('/dashboard/orders', { waitUntil: 'domcontentloaded' });
    await expect(this.page.getByText('Call Trace Remarks Report', { exact: true }), 'The Reports page should list the Call Trace report').toBeVisible({ timeout: 45000 });
  }

  /** "Call Trace Remarks Report" > "Download" - the dates are already set to today. */
  async downloadCallTraceReport(): Promise<Download> {
    const card = this.page.getByText('Call Trace Remarks Report', { exact: true }).locator('xpath=ancestor::div[.//button][1]');
    const download = this.page.waitForEvent('download', { timeout: 60000 });
    await card.getByRole('button', { name: 'Download' }).click();
    await this.page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click(); // "Are you sure you want to proceed with this report?"
    return download;
  }
}
