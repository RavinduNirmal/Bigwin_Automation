import { Page, expect } from '@playwright/test';
import * as crypto from 'crypto';
import { CustomerListPage, CUSTOMER_LIST_URL } from '../../../pages/customer/customer-list.page';

export type BrokenSession = 'time is over' | 'wrong token' | 'expired token';

/** The session the app keeps in localStorage (accesstoken, tokenExpiry, userId, primaryRole ...). */
export async function readSession(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k) ?? ''])));
}

/**
 * A token like the real one (same header and content) but expired an hour ago. The app signs with its own private key, which
 * the test does not have, so this token is signed with a key made here - the server must refuse it for both reasons.
 */
export function expiredTokenLike(token: string): string {
  const [header, payload] = token.split('.').slice(0, 2).map((p) => JSON.parse(Buffer.from(p, 'base64url').toString()));
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, iat: now - 9 * 3600, exp: now - 3600 };
  const encode = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${encode(header)}.${encode(body)}`;
  const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const signature = crypto.sign('sha256', Buffer.from(unsigned), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  return `${unsigned}.${signature}`;
}

/** localStorage values that make a valid session unusable in one way. */
export function brokenSession(kind: BrokenSession, saved: Record<string, string>): Record<string, string> {
  const inAnHour = String(Date.now() + 3600 * 1000);
  switch (kind) {
    case 'time is over': return { ...saved, tokenExpiry: String(Date.now() - 60 * 1000) }; // the 8 hours have passed
    case 'wrong token': return { ...saved, accesstoken: 'not-a-valid-session-token', tokenExpiry: inAnHour };
    case 'expired token': return { ...saved, accesstoken: expiredTokenLike(saved.accesstoken), tokenExpiry: inAnHour };
  }
}

/** Replaces the session in the open page (as if time had passed while the agent was away). */
export async function replaceSession(page: Page, values: Record<string, string>): Promise<void> {
  await page.evaluate((v) => Object.entries(v).forEach(([k, val]) => localStorage.setItem(k, val)), values);
}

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
