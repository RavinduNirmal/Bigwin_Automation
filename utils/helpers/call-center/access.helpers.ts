import { Page, expect } from '@playwright/test';
import { CustomerListPage, CUSTOMER_LIST_URL } from '../../../pages/customer/customer-list.page';

/** Requests every page sends for the logged-in user (own profile, notification bell) - not data of a page. */
const OWN_REQUESTS = /notification|\/admin-users\/|\/auth\//;
const API = /\/api\/|-service\//;
/** Headings an agent is allowed to see while an address is loading. */
const AGENT_HEADINGS = ['Bigwin Admin Portal', 'Customers', 'Call Center'];

const pathOf = (url: string) => url.replace(/^https?:\/\/[^/]+/, '');

/** Collects the data requests of a page from now on ("METHOD /path"). */
export function watchDataRequests(page: Page): string[] {
  const seen: string[] = [];
  page.on('request', (r) => {
    if (API.test(r.url()) && !OWN_REQUESTS.test(r.url())) seen.push(`${r.method()} ${pathOf(r.url())}`);
  });
  return seen;
}

/** Remembers every heading that appears, even for a moment (a "flash" of a blocked page). Call before the first goto. */
export async function recordHeadings(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const seen = new Set<string>();
    (window as unknown as { __headings: Set<string> }).__headings = seen;
    const scan = () => document.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach((h) => {
      const text = (h as HTMLElement).innerText?.trim();
      if (text) seen.add(text);
    });
    new MutationObserver(scan).observe(document, { childList: true, subtree: true, characterData: true });
  });
  return () => page.evaluate(() => [...(window as unknown as { __headings: Set<string> }).__headings]);
}

/** Types an address of the portal and expects to land on Customers > List. */
export async function expectSentToCustomerList(page: Page, address: string): Promise<void> {
  await page.goto(address, { waitUntil: 'domcontentloaded' });
  await expect(page, `${address} should send the agent to Customers > List`).toHaveURL(CUSTOMER_LIST_URL, { timeout: 20000 });
  await expect(new CustomerListPage(page).searchBox, `${address} should end on the customer search`).toBeVisible({ timeout: 20000 });
}

/** expectSentToCustomerList + nothing of the blocked page was shown or requested. */
export async function expectAddressBlocked(page: Page, address: string, requests: string[], headings: () => Promise<string[]>): Promise<void> {
  requests.length = 0;
  await expectSentToCustomerList(page, address);
  expect((await headings()).filter((h) => !AGENT_HEADINGS.includes(h)), `${address}: no heading of another page may appear`).toEqual([]);
  expect(requests, `${address}: no data of another page may be requested`).toEqual([]);
}

/** Names of the side menu links. */
export async function menuLinks(page: Page): Promise<string[]> {
  return (await page.getByRole('navigation').getByRole('link').allInnerTexts()).map((t) => t.trim());
}

/** Logs out from the user panel at the top left. */
export async function logOut(page: Page, userName: string): Promise<void> {
  await page.getByText(userName, { exact: true }).first().click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page, 'Logging out should open the login page').toHaveURL(/\/auth\/jwt\/login/, { timeout: 30000 });
}

/**
 * Stops every save of the matching address before it reaches the server and returns what the page tried to send.
 * Used where the PAGE must refuse a value: if the check is missing, the test fails but the shared account / customer stays intact.
 */
export async function blockSaves(page: Page, address: RegExp): Promise<string[]> {
  const tried: string[] = [];
  await page.route(address, async (route) => {
    const method = route.request().method();
    if (method === 'GET' || method === 'OPTIONS') return route.fallback();
    tried.push(`${method} ${pathOf(route.request().url())}`);
    return route.abort();
  });
  return tried;
}

/** Opens every group of the side menu so that all links are listed. */
export async function expandMenu(page: Page): Promise<void> {
  const menu = page.getByRole('navigation');
  for (const group of ['Lottery Draws', 'Lottery', 'Symbol Management', 'Customers', 'System Logs', 'Administration', 'Settings', 'Promotions']) {
    const button = menu.getByRole('button', { name: group, exact: true });
    const linksBefore = await menu.getByRole('link').count();
    if ((await button.getAttribute('aria-expanded')) === 'true' || (group === 'Customers' && (await menu.getByRole('link', { name: 'Claims' }).count()) > 0)) continue;
    await button.click();
    await expect.poll(() => menu.getByRole('link').count(), { message: `Menu group "${group}" should open` }).toBeGreaterThan(linksBefore);
  }
}

/** A menu page opens for the super-admin: the portal is shown and the address stays. */
export async function expectOpensForAdmin(page: Page, address: string): Promise<void> {
  await page.goto(address, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Home', exact: true }), `${address} should open for the super-admin`).toBeVisible({ timeout: 45000 });
  expect(new URL(page.url()).pathname.replace(/\/$/, ''), `${address} should not redirect`).toBe(address.replace(/\/$/, ''));
  await expect(page.getByText('Nothing here!'), `${address} should exist`).toHaveCount(0);
}
