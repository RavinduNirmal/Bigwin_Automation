import { test, expect } from '../../../fixtures/call-center.fixture';
import { TestHelper } from '../../../utils/helpers/common';
import { registerCallCenterMetadata } from '../../../data/metadata/call-center';
import { ADMIN_MENU_LINKS, newCallReason } from '../../../data/factories/call-center-data.factory';
import { expandMenu, expectOpensForAdmin, expectRemarkListedOnce, expectSavedNow, menuLinks, reportLines } from '../../../utils/helpers/call-center';

registerCallCenterMetadata();
test.describe.configure({ mode: 'default', timeout: 300000 });

/** Call Center Agent Access: the release may not change anything for the super-admin. */
test.describe('Call Center - Super-admin regression', () => {
  test('TC-CC-REG-001: The super-admin still sees the full customer list and all menus', async ({ admin }) => {
    const { page, list } = admin;
    await TestHelper.initTest('TC-CC-REG-001', page);
    await list.goto();
    await expect(list.rows().first(), 'Customers are listed without a search').toBeVisible({ timeout: 45000 });
    const firstPage = await list.rows().allInnerTexts();
    await list.nextPageButton().click();
    await expect
      .poll(async () => (await list.rows().allInnerTexts()).filter((r) => firstPage.includes(r)).length, { message: 'Page 2 should show other customers than page 1', timeout: 30000 })
      .toBe(0);
    await expect(list.rows().first(), 'Page 2 should show customers').toBeVisible();
    await expandMenu(page);
    expect([...(await menuLinks(page))].sort(), 'Every menu is there').toEqual([...ADMIN_MENU_LINKS].sort());
    const addresses = await page.getByRole('navigation').getByRole('link').evaluateAll((links) => links.map((a) => a.getAttribute('href') ?? ''));
    for (const address of addresses) {
      await test.step(address, () => expectOpensForAdmin(page, address));
    }
    TestHelper.success(`Full list, paging and ${addresses.length} menus`);
  });

  test('TC-CC-REG-004: The super-admin can still add a remark and download the Call Trace report', { tag: '@saves' }, async ({ openTestCustomer, admin }, testInfo) => {
    await TestHelper.initTest('TC-CC-REG-004', admin.page);
    const customerId = await openTestCustomer();
    const reason = newCallReason('admin');
    await admin.detail.open(customerId);
    await admin.detail.addRemark(reason, 'Added by the super-admin');
    expectSavedNow(await expectRemarkListedOnce(admin.detail, reason));
    await admin.reports.goto();
    const download = await admin.reports.downloadCallTraceReport();
    const lines = (await reportLines(download, testInfo.outputPath(download.suggestedFilename()))).filter((l) => l.includes(reason));
    expect(lines, 'The report should contain the remark once').toHaveLength(1);
    TestHelper.success('Remark saved and in the report');
  });
});
