import { test, expect } from '../../../fixtures/call-center.fixture';
import { TestHelper } from '../../../utils/helpers/common';
import { registerCallCenterMetadata } from '../../../data/metadata/call-center';
import { CALL_CENTER_CUSTOMER as CUSTOMER, OLD_NIC } from '../../../data/factories/call-center-data.factory';
import { countSearches, expectSearchIgnored, findCustomerByNic } from '../../../utils/helpers/call-center';

registerCallCenterMetadata();
test.describe.configure({ mode: 'default', timeout: 180000 });

/** Call Center Agent Access: Customers > List. Searches run on the shared dev data - only the own test customer is asserted. */
test.describe('Call Center - Customer search', () => {
  test.beforeEach(async ({ customerListPage }) => {
    await customerListPage.goto();
  });

  test('TC-CC-SRCH-001: The Customers list is empty until the agent searches', async ({ page, customerListPage: list }) => {
    await TestHelper.initTest('TC-CC-SRCH-001', page);
    const searches = countSearches(list);
    await page.reload();
    await list.verifyLoaded();
    await expect(list.emptyMessage, 'The table should say that nothing is shown').toBeVisible();
    await expect(list.rows(), 'No customers without a search').toHaveCount(0);
    await expect(list.searchBox).toHaveAttribute('placeholder', 'Search by mobile number, name or NIC (min 4 characters)');
    await list.search(CUSTOMER.phone);
    expect(searches, 'The first request for customers may only be this search').toHaveLength(1);
    TestHelper.success('Empty until a search');
  });

  test('TC-CC-SRCH-002: Searching the full mobile number finds the customer', async ({ page, customerListPage: list }) => {
    await TestHelper.initTest('TC-CC-SRCH-002', page);
    await list.search(CUSTOMER.phone);
    await expect(list.rows(), 'Exactly one customer').toHaveCount(1);
    for (const text of [CUSTOMER.firstName, CUSTOMER.lastName, CUSTOMER.phone, 'CLIENT_USER', 'ACTIVE']) {
      await expect(list.rows().first(), 'The row of the test customer').toContainText(text);
    }
    TestHelper.success('Found by mobile number');
  });

  test('TC-CC-SRCH-003: Searching a part of the mobile number finds the customer', async ({ page, customerListPage: list }) => {
    await TestHelper.initTest('TC-CC-SRCH-003', page);
    const part = CUSTOMER.phone.slice(0, 9);
    await list.search(part);
    await expect(list.rowFor(CUSTOMER.phone), 'The test customer should be in the result').toHaveCount(1);
    expect((await list.rows().allInnerTexts()).filter((t) => !t.includes(part)), 'Rows without the typed digits').toEqual([]);
    TestHelper.success('Found by a part of the number');
  });

  test('TC-CC-SRCH-004: Exactly 4 characters are enough to search, 3 are not', async ({ page, customerListPage: list }) => {
    await TestHelper.initTest('TC-CC-SRCH-004', page);
    await expectSearchIgnored(list, ['071']);
    await list.search('0716');
    const count = await list.rows().count();
    expect(count, '0716 should show customers').toBeGreaterThan(0);
    expect(count, '0716 should show at most 10 customers').toBeLessThanOrEqual(10);
    TestHelper.success('4 characters is the limit');
  });

  test('TC-CC-SRCH-005: Searching the first name finds the customer', async ({ page, customerListPage: list }) => {
    await TestHelper.initTest('TC-CC-SRCH-005', page);
    await list.search(CUSTOMER.firstName);
    const rows = await list.rows().allInnerTexts();
    expect(rows.length, 'Customers should be found').toBeGreaterThan(0);
    expect(rows.filter((t) => !t.toLowerCase().includes(CUSTOMER.firstName.toLowerCase())), 'Rows without the first name').toEqual([]);
    TestHelper.success('Found by first name');
  });

  test('TC-CC-SRCH-006: Searching the last name finds the customer', async ({ page, customerListPage: list }) => {
    await TestHelper.initTest('TC-CC-SRCH-006', page);
    await list.search(CUSTOMER.lastName);
    const rows = await list.rows().allInnerTexts();
    expect(rows.length, 'Customers should be found').toBeGreaterThan(0);
    expect(rows.filter((t) => !t.toLowerCase().includes(CUSTOMER.lastName.toLowerCase())), 'Rows without the last name').toEqual([]);
    TestHelper.success('Found by last name');
  });

  test('TC-CC-SRCH-007: Searching the full name finds the customer', async ({ page, customerListPage: list }) => {
    await TestHelper.initTest('TC-CC-SRCH-007', page);
    await list.search(`${CUSTOMER.firstName} ${CUSTOMER.lastName}`);
    await expect(list.rowFor(CUSTOMER.phone), 'The test customer should be found by full name').toHaveCount(1);
    TestHelper.success('Found by full name');
  });

  test('TC-CC-SRCH-008: The full name is found with extra spaces and with the last name first', async ({ page, customerListPage: list }) => {
    await TestHelper.initTest('TC-CC-SRCH-008', page);
    for (const text of [`${CUSTOMER.lastName} ${CUSTOMER.firstName}`, `  ${CUSTOMER.firstName}   ${CUSTOMER.lastName} `]) {
      await list.goto();
      await list.search(text);
      await expect(list.rowFor(CUSTOMER.phone), `"${text}" should find the test customer`).toHaveCount(1);
    }
    TestHelper.success('Found both times');
  });

  test('TC-CC-SRCH-009: Searching a new-format NIC (12 digits) finds the customer', async ({ page, customerListPage: list }) => {
    await TestHelper.initTest('TC-CC-SRCH-009', page);
    await list.search(CUSTOMER.nic);
    await expect(list.rowFor(CUSTOMER.phone), 'The test customer should be found by NIC').toHaveCount(1);
    TestHelper.success('Found by NIC');
  });

  test('TC-CC-SRCH-010: Searching an old-format NIC (9 digits + V) finds the customer', async ({ page, customerListPage: list, admin }) => {
    await TestHelper.initTest('TC-CC-SRCH-010', page);
    // the test customer has a new-format NIC: the super-admin looks for any customer with an old-format one
    const customer = await test.step('Super-admin: find a customer with an old-format NIC', async () => {
      const found = await findCustomerByNic(admin.list, OLD_NIC);
      await admin.detail.openProfile(found.id);
      expect(await admin.detail.profileValue('NIC Number'), 'The customer page shows the old-format NIC').toMatch(OLD_NIC);
      return found;
    });
    const name = `${customer.firstName} ${customer.lastName}`.trim();
    const digits = customer.nic!.slice(0, 9);
    const letter = customer.nic!.slice(9).toUpperCase();
    for (const nic of [`${digits}${letter}`, `${digits}${letter.toLowerCase()}`]) {
      await test.step(`Agent: search ${nic}`, async () => {
        await list.goto();
        await list.search(nic);
        const row = list.rowFor(name);
        await expect(row, `${nic} should find ${name}`).toHaveCount(1);
        if (customer.email) await expect(row, 'The row of the same customer').toContainText(customer.email);
      });
    }
    TestHelper.success(`Found ${name} by ${digits}${letter} and ${digits}${letter.toLowerCase()}`);
  });

  test('TC-CC-SRCH-011:Searching with fewer than 4 characters shows no customers', async ({ page, customerListPage: list }) => {
    await TestHelper.initTest('TC-CC-SRCH-011', page);
    await expectSearchIgnored(list, ['07', 'ab', '071']);
    TestHelper.success('Short texts ignored');
  });

  test('TC-CC-SRCH-012: Spaces and special signs do not count as a valid search', async ({ page, customerListPage: list }) => {
    await TestHelper.initTest('TC-CC-SRCH-012', page);
    await expectSearchIgnored(list, ['    ', '07  ']);
    for (const text of ['%%%%', '____']) {
      await list.goto();
      // today the app asks the server; a fixed app may send nothing, so a missing answer is fine
      const answered = page.waitForResponse((r) => list.isSearchResponse(r), { timeout: 8000 }).catch(() => null);
      await list.typeSearch(text);
      await answered;
      await expect(list.rows(), `"${text}" should show no customers`).toHaveCount(0);
    }
    TestHelper.success('Spaces and signs find nobody');
  });

  test('TC-CC-SRCH-013: A search without a match shows an empty table', async ({ page, customerListPage: list }) => {
    await TestHelper.initTest('TC-CC-SRCH-013', page);
    await list.search('zzzzqqqq9');
    await expect(list.emptyMessage, 'The table should say that nothing was found').toBeVisible();
    await expect(list.rows(), 'No customers').toHaveCount(0);
    await expect(page.getByRole('status').filter({ hasText: /error|wrong|fail/i }), 'No error message').toHaveCount(0);
    TestHelper.success('Empty table');
  });

  test('TC-CC-SRCH-014: Clearing the search empties the list again', async ({ page, customerListPage: list }) => {
    await TestHelper.initTest('TC-CC-SRCH-014', page);
    await list.search(CUSTOMER.phone);
    await expect(list.rows()).toHaveCount(1);
    await list.clearButton.click();
    await expect(list.rows(), 'The "clear" button should empty the list').toHaveCount(0);
    await list.search(CUSTOMER.phone);
    await expect(list.rows()).toHaveCount(1);
    await list.searchBox.press('Control+A');
    await list.searchBox.press('Delete');
    await list.searchBox.press('Enter');
    await expect(list.rows(), 'Deleting the text should empty the list').toHaveCount(0);
    TestHelper.success('Cleared both ways');
  });

  test('TC-CC-SRCH-015: A search with many matches shows only the first 10 and no page buttons', async ({ page, customerListPage: list }) => {
    await TestHelper.initTest('TC-CC-SRCH-015', page);
    await list.search('0716');
    await expect(list.rows(), 'Only the first 10 matches').toHaveCount(10);
    await expect(list.pagingText(), 'No page buttons and no "rows per page"').toHaveCount(0);
    TestHelper.success('10 rows, no paging');
  });

  test('TC-CC-SRCH-016: Status tabs and sorting do not show customers without a search', async ({ page, customerListPage: list }) => {
    await TestHelper.initTest('TC-CC-SRCH-016', page);
    const searches = countSearches(list);
    for (const tab of ['Active', 'Deleted', 'All'] as const) {
      await list.tab(tab).click();
      await expect(list.tab(tab)).toHaveAttribute('aria-selected', 'true');
      await expect(list.rows(), `Tab "${tab}" without a search`).toHaveCount(0);
    }
    for (const column of ['Name', 'Phone', 'Email', 'Created'] as const) {
      await expect(list.sortButton(column), `Sorting by "${column}" should be locked while the list is empty`).toBeDisabled();
    }
    await list.search(CUSTOMER.phone);
    expect(searches, 'Only the search itself may ask for customers').toHaveLength(1);
    TestHelper.success('No customers without a search');
  });

  test('TC-CC-SRCH-017: Status tabs filter the search result', async ({ page, customerListPage: list }) => {
    await TestHelper.initTest('TC-CC-SRCH-017', page);
    await list.search(CUSTOMER.phone);
    await expect(list.rowFor(CUSTOMER.phone), 'Tab "All"').toHaveCount(1);
    await list.tab('Deleted').click();
    await expect(list.rowFor(CUSTOMER.phone), 'Tab "Deleted"').toHaveCount(0);
    await list.tab('Active').click();
    await expect(list.rowFor(CUSTOMER.phone), 'Tab "Active"').toHaveCount(1);
    TestHelper.success('Tabs filter the result');
  });

  test('TC-CC-SRCH-018: The menu of a search result offers only "View"', async ({ page, customerListPage: list }) => {
    await TestHelper.initTest('TC-CC-SRCH-018', page);
    await list.search(CUSTOMER.phone);
    expect(await list.openRowMenu(CUSTOMER.phone), 'Entries of the row menu').toEqual(['View']);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menuitem'), 'The menu should close').toHaveCount(0);
    await expect(page.getByRole('checkbox'), 'There is no box to select a customer').toHaveCount(0);
    await expect(page.getByRole('button', { name: /delete|top ?up/i }), 'No "Delete" and no "Top Up"').toHaveCount(0);
    TestHelper.success('Only "View"');
  });
});
