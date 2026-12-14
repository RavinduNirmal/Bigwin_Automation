import { Download, expect } from '@playwright/test';
import * as fs from 'fs';
import * as XLSX from 'xlsx';
import { CALL_CENTER_CUSTOMER } from '../../../data/factories/call-center-data.factory';
import { CustomerListPage } from '../../../pages/customer/customer-list.page';
import {
  CustomerDetailPage, DetailTable, DETAIL_TABLE, PHOTO_FIELDS, PhotoBlock, PhotoField, ProfileField, RemarkEntry,
} from '../../../pages/customer/customer-detail.page';

const PROFILE: ProfileField[] = ['First Name', 'Last Name', 'Phone', 'NIC Number', 'Email address', 'Created at', 'User ID'];

export async function readProfile(detail: CustomerDetailPage): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const field of PROFILE) out[field] = await detail.profileValue(field);
  return out;
}

/** The three photo blocks of "Profile Details" (NIC front / back, passbook). */
export async function readPhotos(detail: CustomerDetailPage): Promise<Record<PhotoField, PhotoBlock>> {
  const out = {} as Record<PhotoField, PhotoBlock>;
  for (const field of PHOTO_FIELDS) out[field] = await detail.readPhoto(field);
  return out;
}

/** Balances and every table row of the customer page, to compare what two users see. */
export async function readSections(detail: CustomerDetailPage): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = { balances: await detail.balances().allInnerTexts() };
  for (const name of Object.keys(DETAIL_TABLE) as DetailTable[]) {
    out[name] = (await detail.rows(name).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  }
  return out;
}

/** Waits until exactly one remark with this reason is listed and returns it. */
export async function expectRemarkListedOnce(detail: CustomerDetailPage, reason: string): Promise<RemarkEntry> {
  await expect.poll(async () => (await detail.remarksWithReason(reason)).length, { message: `"${reason}" should be listed once under Previous Remarks`, timeout: 20000 }).toBe(1);
  return (await detail.remarksWithReason(reason))[0];
}

export interface ListedCustomer {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  nic: string | null;
  status: string;
}

/**
 * Super-admin: walks through Customers > List (newest first, up to `maxPages` pages) and returns the first ACTIVE customer
 * whose NIC matches `nic` - read from the list the page loads. The caller confirms it on the customer page.
 */
export async function findCustomerByNic(list: CustomerListPage, nic: RegExp, maxPages = 10): Promise<ListedCustomer> {
  const answered = list.page.waitForResponse((r) => list.isSearchResponse(r), { timeout: 60000 });
  await list.goto();
  let response = await answered;
  for (let pageNo = 1; pageNo <= maxPages; pageNo++) {
    const body = (await response.json()) as { results?: { data?: ListedCustomer[] } };
    const found = (body.results?.data ?? []).find((c) => c.status === 'ACTIVE' && nic.test(c.nic ?? '') && c.firstName);
    if (found) return found;
    const next = list.page.waitForResponse((r) => list.isSearchResponse(r) && r.url().includes(`page=${pageNo}`), { timeout: 60000 });
    await list.nextPageButton().click();
    response = await next;
  }
  throw new Error(`No active customer with a NIC like ${nic} on the first ${maxPages} pages of Customers > List`);
}

/** "11/12/2026, 03:55:35 PM" -> Date (local time). */
export function remarkTime(dateTime: string): Date {
  const m = /^(\d{2})\/(\d{2})\/(\d{4}), (\d{2}):(\d{2}):(\d{2}) ([AP])M$/.exec(dateTime);
  if (!m) throw new Error(`Not a remark time (dd/MM/yyyy, hh:mm:ss AM/PM): "${dateTime}"`);
  const hour = (Number(m[4]) % 12) + (m[7] === 'P' ? 12 : 0);
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), hour, Number(m[5]), Number(m[6]));
}

/** Rows of a downloaded report as lines of text. The file holds data of other customers, so it is deleted after reading. */
export async function reportLines(download: Download, saveAs: string): Promise<string[]> {
  await download.saveAs(saveAs);
  const book = XLSX.readFile(saveAs);
  fs.rmSync(saveAs);
  return book.SheetNames.flatMap((s) => XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[s], { header: 1, raw: false }).map((r) => r.join(' | ')));
}

/** The remark carries the local (Sri Lanka) time of now. */
export function expectSavedNow(entry: RemarkEntry): void {
  const minutesAgo = Math.abs(Date.now() - remarkTime(entry.dateTime).getTime()) / 60000;
  expect(minutesAgo, `"${entry.dateTime}" should be the time of saving`).toBeLessThan(2);
}

/** Every customer search the page sends from now on (its query). */
export function countSearches(list: CustomerListPage): string[] {
  const searches: string[] = [];
  list.page.on('response', (r) => {
    if (list.isSearchResponse(r)) searches.push(decodeURIComponent(r.url().split('?')[1] ?? ''));
  });
  return searches;
}

/**
 * Texts the search must ignore: no customers are shown and nothing is sent to the server. A valid search afterwards proves
 * that the page had finished with the ignored text, so no fixed wait is needed.
 */
export async function expectSearchIgnored(list: CustomerListPage, texts: string[]): Promise<void> {
  const searches = countSearches(list);
  for (const text of texts) {
    await list.goto();
    searches.length = 0;
    await list.typeSearch(text);
    await expect(list.emptyMessage, `"${text}" should show no customers`).toBeVisible();
    await expect(list.rows(), `"${text}" should show no customers`).toHaveCount(0);
    await list.search(CALL_CENTER_CUSTOMER.phone);
    expect(searches, `"${text}" may not be sent to the server - only the valid search afterwards`).toHaveLength(1);
  }
}
