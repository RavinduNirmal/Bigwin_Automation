import { Page, Locator, Response, expect } from '@playwright/test';
import { BasePage } from '../base.page';

/**
 * Customers > List (/dashboard/customers).
 *
 * Call center agent: the table stays empty ("Resources are not available") until a search of at least 4 characters is
 * sent with Enter; only the first 10 matches are shown and there is no paging. Status tabs All / Active / Deleted.
 * Super-admin: the same page lists every customer with paging; the search box then says "Search...".
 * The row menu button ("...") has no accessible name.
 */
export const CUSTOMER_LIST_URL = /\/dashboard\/customers\/?$/;
const SEARCH_RESPONSE = /\/client\/users/;

export class CustomerListPage extends BasePage {
  readonly searchBox: Locator;
  readonly clearButton: Locator;
  readonly emptyMessage: Locator;

  constructor(page: Page) {
    super(page);
    this.searchBox = page.getByRole('textbox', { name: /^Search/ }).first();
    this.clearButton = page.getByRole('button', { name: 'clear' });
    this.emptyMessage = page.getByText('Resources are not available', { exact: true });
  }

  async goto(): Promise<void> {
    await this.page.goto('/dashboard/customers', { waitUntil: 'domcontentloaded' });
    await this.verifyLoaded();
  }

  async verifyLoaded(): Promise<void> {
    await expect(this.page, 'The Customers list should be open').toHaveURL(CUSTOMER_LIST_URL, { timeout: 30000 });
    await expect(this.searchBox, 'The customer search box should be visible').toBeVisible({ timeout: 30000 });
  }

  rows(): Locator {
    return this.page.getByRole('row').filter({ has: this.page.getByRole('cell') });
  }

  rowFor(text: string): Locator {
    return this.rows().filter({ hasText: text });
  }

  tab(name: 'All' | 'Active' | 'Deleted'): Locator {
    return this.page.getByRole('tab', { name, exact: true });
  }

  /** The button inside a column heading that sorts the table. */
  sortButton(column: 'Name' | 'Phone' | 'Email' | 'Created'): Locator {
    return this.page.getByRole('columnheader', { name: column }).getByRole('button');
  }

  /** "Page 1 of n" / "rows per page" below the table (never shown to an agent). */
  pagingText(): Locator {
    return this.page.getByText(/rows per page|^Page/i);
  }

  nextPageButton(): Locator {
    return this.pagingText().first().locator('xpath=ancestor::div[.//button][1]').getByRole('button').last();
  }

  isSearchResponse(response: Response): boolean {
    return SEARCH_RESPONSE.test(response.url());
  }

  /** Types a text and presses Enter (does not wait - short texts send no request). */
  async typeSearch(text: string): Promise<void> {
    await this.searchBox.fill(text);
    await this.searchBox.press('Enter');
  }

  /** Searches for a text of 4+ characters and waits until the answer is shown. */
  async search(text: string): Promise<void> {
    const answered = this.page.waitForResponse((r) => this.isSearchResponse(r), { timeout: 60000 });
    await this.typeSearch(text);
    expect((await answered).status(), `Search for "${text}" should be answered`).toBeLessThan(400);
    await expect(this.rows().first().or(this.emptyMessage).first(), 'The search result should be shown').toBeVisible({ timeout: 15000 });
    this.logger.info(`🔍 Searched customers for "${text}"`);
  }

  async openRowMenu(text: string): Promise<string[]> {
    await this.rowFor(text).first().getByRole('button').last().click();
    const items = this.page.getByRole('menuitem');
    await expect(items.first(), 'The row menu should open').toBeVisible();
    return (await items.allInnerTexts()).map((t) => t.trim());
  }

  /** Search > "..." > "View". */
  async openCustomer(phone: string): Promise<void> {
    await this.search(phone);
    await this.openRowMenu(phone);
    await this.page.getByRole('menuitem', { name: 'View', exact: true }).click();
  }
}
