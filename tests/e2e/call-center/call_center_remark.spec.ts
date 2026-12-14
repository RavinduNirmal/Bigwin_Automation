import { test, expect } from '../../../fixtures/call-center.fixture';
import { TestHelper } from '../../../utils/helpers/common';
import { registerCallCenterMetadata } from '../../../data/metadata/call-center';
import {
  CALL_CENTER_CUSTOMER as CUSTOMER, callDateText, earlierToday, newCallReason, REMARK_PREFIX, tomorrowAtTen, yesterdayAtTen,
} from '../../../data/factories/call-center-data.factory';
import { blockSaves, expectRemarkListedOnce, expectSavedNow, remarkTime, reportLines } from '../../../utils/helpers/call-center';

registerCallCenterMetadata();
test.describe.configure({ mode: 'default', timeout: 240000 });

const REMARK_API = /\/call-trace-remark/;
const FILL_ALL = 'Please fill all fields before submitting.';
// These tests save remarks that stay on the test customer for good (npm run test:call-center:readonly leaves them out)
const SAVES = { tag: '@saves' };

/** Call Center Agent Access: "Add Call Trace Remark" - the only thing an agent may write. */
test.describe('Call Center - Call trace remarks', () => {
  let customerId = '';

  test.beforeEach(async ({ openTestCustomer }) => {
    customerId = await openTestCustomer();
  });

  test('TC-CC-RMK-001: A call remark cannot be added with empty boxes', async ({ page, customerDetailPage: detail }) => {
    await TestHelper.initTest('TC-CC-RMK-001', page);
    const tried = await blockSaves(page, REMARK_API);
    const before = (await detail.remarks()).length;
    await detail.addRemarkButton.click();
    await detail.toast.verifyErrorToast(FILL_ALL);
    expect(tried, 'Nothing may be sent').toEqual([]);
    expect((await detail.remarks()).length, 'No new entry').toBe(before);
    TestHelper.success('Empty boxes refused');
  });

  test('TC-CC-RMK-002: Each box of a call remark is required on its own', SAVES, async ({ page, customerDetailPage: detail, guide }) => {
    await TestHelper.initTest('TC-CC-RMK-002', page);
    const tried = await blockSaves(page, REMARK_API); // an accepted remark could never be deleted
    const cases = [
      { name: 'Only "Call Reason" is filled', reason: REMARK_PREFIX, remark: '' },
      { name: 'Only "Remark" is filled', reason: '', remark: REMARK_PREFIX },
      { name: '"Call Date/Time" is empty', reason: REMARK_PREFIX, remark: REMARK_PREFIX, emptyDate: true },
    ];
    for (const c of cases) {
      await test.step(c.name, async () => {
        await detail.open(customerId);
        await detail.fillRemark(c.reason, c.remark);
        if (c.emptyDate) await detail.typeCallDate('');
        await detail.addRemarkButton.click();
        await detail.toast.verifyErrorToast(FILL_ALL);
        expect(tried, `${c.name}: the page should refuse the remark instead of sending it`).toEqual([]);
        await guide.step(`Check: ${c.name} - refused, correct`, detail.callReason, [], 2);
      });
    }

    await test.step('"Remark" holds only spaces', async () => {
      await page.unroute(REMARK_API); // really sent: the video has to show what an agent sees
      const reason = newCallReason('spaces');
      await detail.open(customerId);
      await detail.fillRemark(reason, '   ');
      await guide.step('Step 1: Fill "Call Reason". In "Remark" press only the space bar 3 times', detail.remark, ['The "Remark" box holds no text.'], 4);
      await guide.step('Step 2: Click "Add"', detail.addRemarkButton);
      await detail.addRemarkButton.click();
      const toast = detail.toast.getToast().filter({ hasText: /\S/ }).first();
      await expect(toast, 'A message should be shown').toBeVisible();
      const message = (await toast.innerText()).trim();
      await guide.step(`The page says: "${message}"`, undefined, [`It should say: "${FILL_ALL}"`]);
      await detail.reloadRemarks();
      const saved = await detail.remarksWithReason(reason);
      await guide.showBug(saved.length > 0, {
        actual: 'a remark without any text was saved', expected: `"${FILL_ALL}" is shown and nothing is saved`,
        look: detail.remarkCards(reason), lines: ['After a refresh, "Previous Remarks" shows the new entry: date and Call Reason only, no remark text.'],
      });
      expect(saved, 'A remark that holds only spaces should not be saved').toEqual([]);
      expect(message, 'The page should ask for the missing text').toBe(FILL_ALL);
    });
    TestHelper.success('Every box is required');
  });

  test('TC-CC-RMK-003: A valid call remark is saved and stays after a refresh', SAVES, async ({ page, customerDetailPage: detail }) => {
    await TestHelper.initTest('TC-CC-RMK-003', page);
    const reason = newCallReason();
    await detail.addRemark(reason, 'Customer asked about a ticket');
    const entry = await expectRemarkListedOnce(detail, reason);
    expectSavedNow(entry);
    expect(entry.remark, 'Text of the remark').toBe('Customer asked about a ticket');
    await expect(detail.callReason, '"Call Reason" is empty again').toHaveValue('');
    await expect(detail.remark, '"Remark" is empty again').toHaveValue('');
    await page.reload();
    await detail.verifyLoaded();
    expect(await expectRemarkListedOnce(detail, reason), 'The same entry after a refresh').toEqual(entry);
    TestHelper.success('Saved once and still there');
  });

  test('TC-CC-RMK-004: A past date cannot be picked for a call remark', async ({ page, customerDetailPage: detail }) => {
    await TestHelper.initTest('TC-CC-RMK-004', page);
    await detail.openCalendar();
    const today = new Date().getDate();
    for (let day = 1; day < today; day++) {
      await expect(detail.calendarDay(day), `Day ${day} is in the past`).toBeDisabled();
    }
    await expect(detail.calendarDay(today), 'Today can be picked').toBeEnabled();
    await expect(detail.previousMonthButton(), 'The previous month cannot be opened').toBeDisabled();
    TestHelper.success('Past days locked');
  });

  test('TC-CC-RMK-005: A past date typed with the keyboard is refused', async ({ page, customerDetailPage: detail }) => {
    await TestHelper.initTest('TC-CC-RMK-005', page);
    const tried = await blockSaves(page, REMARK_API);
    await detail.fillRemark(REMARK_PREFIX, REMARK_PREFIX);
    await detail.typeCallDate(yesterdayAtTen());
    await detail.addRemarkButton.click();
    await detail.toast.verifyErrorToast('Call date cannot be in the past.');
    expect(tried, 'The remark may not be sent').toEqual([]);
    TestHelper.success('Past date refused');
  });

  test('TC-CC-RMK-006: An earlier time today is accepted and a future date is refused', SAVES, async ({ page, customerDetailPage: detail, guide }) => {
    await TestHelper.initTest('TC-CC-RMK-006', page);
    await test.step('Earlier today: accepted', async () => {
      const reason = newCallReason('earlier-today');
      await detail.fillRemark(reason, 'Call earlier today');
      await detail.typeCallDate(callDateText(earlierToday()));
      await detail.addRemarkButton.click();
      await detail.toast.verifySuccessToast('Remark added successfully!');
      await detail.reloadRemarks();
      await expectRemarkListedOnce(detail, reason);
    });

    await test.step('Tomorrow: refused', async () => {
      const reason = newCallReason('future');
      await detail.fillRemark(reason, 'Call tomorrow');
      await detail.typeCallDate(callDateText(tomorrowAtTen()));
      await detail.addRemarkButton.click();
      const toast = detail.toast.getToast().filter({ hasText: /\S/ }).first();
      await expect(toast, 'A message should be shown').toBeVisible();
      const message = (await toast.innerText()).trim();
      await guide.step(`The page says: "${message}"`, undefined, ['Step 3: Refresh the page and look for this Call Reason in "Previous Remarks"']);
      await detail.reloadRemarks();
      const saved = await detail.remarksWithReason(reason);
      await guide.showBug(saved.length > 0, {
        actual: 'a remark with tomorrow\'s date was saved', expected: 'a message says the call date cannot be in the future, nothing is saved',
        look: detail.remarkCards(reason), lines: saved.map((e) => `Saved: ${e.dateTime}   |   ${e.reason}`),
      });
      expect(saved, 'A remark with a future date may not be saved').toEqual([]);
      expect(message, 'The message should say that the date may not be in the future').toMatch(/future/i);
    });
    TestHelper.success('Earlier today accepted, tomorrow refused');
  });

  test('TC-CC-RMK-008: Previous remarks are listed newest first', async ({ page, customerDetailPage: detail, guide }) => {
    await TestHelper.initTest('TC-CC-RMK-008', page);
    await detail.reloadRemarks();
    const shown = (await detail.remarks()).map((r) => r.dateTime);
    expect(shown.length, 'The customer should have at least 3 remarks').toBeGreaterThanOrEqual(3);
    const newestFirst = [...shown].sort((a, b) => remarkTime(b).getTime() - remarkTime(a).getTime());
    const firstWrong = shown.findIndex((t, i) => t !== newestFirst[i]);
    await guide.step('Step 1: Read the date and time of every entry under "Previous Remarks"', detail.remarkCards().first(),
      shown.slice(0, 4).map((t, i) => `Entry ${i + 1}: ${t}`), 4);
    await guide.showBug(firstWrong >= 0, {
      actual: 'the remarks are not in order of time', expected: 'the newest remark is listed first, then older ones',
      look: detail.remarkCards().nth(Math.max(firstWrong, 0)),
      lines: [`Entry ${firstWrong + 1} is ${shown[firstWrong] ?? ''}`, `but the entry at this place should be ${newestFirst[firstWrong] ?? ''}`],
    });
    expect(shown, 'Previous Remarks should be listed newest first').toEqual(newestFirst);
    TestHelper.success(`${shown.length} remarks, newest first`);
  });

  test('TC-CC-RMK-007:The agent and the admin see the same date and time of a remark', SAVES, async ({ page, customerDetailPage: detail, admin }) => {
    await TestHelper.initTest('TC-CC-RMK-007', page);
    const reason = newCallReason('time');
    await detail.addRemark(reason, 'Time shown to agent and admin');
    const asAgent = await expectRemarkListedOnce(detail, reason);
    expectSavedNow(asAgent);
    await admin.detail.open(customerId);
    expect(await expectRemarkListedOnce(admin.detail, reason), 'The super-admin should see the same date, time and text').toEqual(asAgent);
    TestHelper.success(`Both see ${asAgent.dateTime}`);
  });

  test('TC-CC-RMK-009: Long text and code typed into a remark are handled safely', SAVES, async ({ page, customerDetailPage: detail }) => {
    await TestHelper.initTest('TC-CC-RMK-009', page);
    const popups: string[] = [];
    page.on('dialog', async (d) => { popups.push(d.message()); await d.dismiss(); });
    const longReason = newCallReason('long');
    const codeReason = newCallReason('code');
    const code = '<b>test</b><script>alert(1)</script>';
    await detail.addRemark(longReason, 'x'.repeat(1000));
    await page.reload();
    await detail.verifyLoaded();
    await detail.addRemark(codeReason, code);
    await page.reload();
    await detail.verifyLoaded();
    expect((await expectRemarkListedOnce(detail, longReason)).remark.length, 'The long text is saved completely').toBe(1000);
    expect((await expectRemarkListedOnce(detail, codeReason)).remark, 'Code is shown as plain text').toBe(code);
    expect(popups, 'Nothing pops up').toEqual([]);
    TestHelper.success('Long text and code are safe');
  });

  test('TC-CC-RMK-010: Clicking "Add" twice saves the remark only once', SAVES, async ({ page, customerDetailPage: detail, guide }) => {
    await TestHelper.initTest('TC-CC-RMK-010', page);
    const reason = newCallReason('twice');
    await detail.fillRemark(reason, 'Saved with a double-click');
    await guide.step('Step 1: Fill "Call Reason" and "Remark"', detail.callReason, [`Call Reason: ${reason}`], 4);
    await guide.step('Step 2: Double-click "Add"', detail.addRemarkButton);
    await detail.addRemarkButton.dblclick();
    await detail.toast.verifySuccessToast('Remark added successfully!');
    await guide.step('The page says: "Remark added successfully!"', undefined, ['Step 3: Refresh the page and look for this Call Reason in "Previous Remarks"']);
    await detail.reloadRemarks();
    const entries = await detail.remarksWithReason(reason);
    for (const [i, entry] of entries.entries()) {
      await guide.step(`Found entry ${i + 1} of ${entries.length}`, detail.remarkCards(reason).nth(i), [`${entry.dateTime}   |   ${entry.reason}`], 4);
    }
    await guide.showBug(entries.length > 1, {
      actual: `one double-click saved the same remark ${entries.length} times`, expected: 'the remark is listed once',
      look: detail.remarkCards(reason), lines: entries.map((e, i) => `Entry ${i + 1}: ${e.dateTime}   |   ${e.reason}`),
    });
    await expectRemarkListedOnce(detail, reason);
    TestHelper.success('Saved once');
  });

  test('TC-CC-RMK-011: The remark of the agent appears for the super-admin and in the Call Trace report', SAVES, async ({ page, customerDetailPage: detail, admin }, testInfo) => {
    await TestHelper.initTest('TC-CC-RMK-011', page);
    const reason = newCallReason('report');
    await detail.addRemark(reason, 'Customer asked about a ticket');
    await admin.detail.open(customerId);
    await expectRemarkListedOnce(admin.detail, reason);
    await admin.reports.goto();
    const download = await admin.reports.downloadCallTraceReport();
    const lines = (await reportLines(download, testInfo.outputPath(download.suggestedFilename()))).filter((l) => l.includes(reason));
    expect(lines, 'The report should contain the remark once').toHaveLength(1);
    expect(lines[0], 'Text of the remark').toContain('Customer asked about a ticket');
    expect(lines[0], 'Mobile number of the customer').toContain(CUSTOMER.phone);
    TestHelper.success('In the admin view and in the report');
  });
});
