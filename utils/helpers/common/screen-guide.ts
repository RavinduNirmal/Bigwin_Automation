import { Locator, Page } from '@playwright/test';

/**
 * Explains a test on the screen so that its video can be understood without knowing the test: a caption bar at the bottom
 * ("Step 2: ...", "BUG: ...") and coloured frames around the things to look at.
 *
 *   const guide = new ScreenGuide(page);
 *   await guide.step('Step 1: Click "Add"', detail.addRemarkButton);
 *   await guide.showBug(copies > 1, { expected: 'One new remark', actual: 'Two new remarks' });
 *   expect(copies).toBe(1);          // the guide only explains - the assertion decides
 *
 * The bar lives in a closed shadow root and ignores the mouse, so it never matches a locator and never covers a click.
 * Each caption is held for some seconds: use it for tests of known defects, not for every test.
 */
type Caption = { kind: 'step' | 'bug'; title: string; lines: string[] };
const TAG = 'qa-screen-guide';

export class ScreenGuide {
  constructor(private readonly page: Page) {}

  /** Shows a caption, scrolls to the `look` elements and frames them in blue. */
  async step(title: string, look?: Locator, lines: string[] = [], seconds = 3): Promise<void> {
    await this.frame(look, '#1565c0');
    await this.caption({ kind: 'step', title, lines }, seconds);
  }

  /** When the defect is there: red caption with Expected / Actual, red frames around `look`. */
  async showBug(present: boolean, bug: { expected: string; actual: string; look?: Locator; lines?: string[] }): Promise<void> {
    if (!present) return;
    await this.frame(bug.look, '#d50000');
    await this.caption({ kind: 'bug', title: `BUG: ${bug.actual}`, lines: [`Expected: ${bug.expected}`, ...(bug.lines ?? [])] }, 7);
  }

  /** Last picture of a failed test that did not explain its defect itself. */
  async showFailure(testTitle: string, reason: string): Promise<void> {
    if ((await this.page.locator(`${TAG}[data-kind="bug"]`).count()) > 0) return;
    await this.caption({ kind: 'bug', title: `FAILED: ${reason}`, lines: [testTitle] }, 5);
  }

  private async frame(look: Locator | undefined, color: string): Promise<void> {
    await this.page.evaluate(() => document.querySelectorAll<HTMLElement>('[data-qa-frame]').forEach((e) => {
      e.style.outline = '';
      e.removeAttribute('data-qa-frame');
    }));
    if (!look) return;
    await look.first().evaluate((e) => {
      e.scrollIntoView({ block: 'center', inline: 'nearest' });
      window.scrollTo({ left: 0, top: window.scrollY }); // sideways, the side menu would cover the page
    });
    await look.evaluateAll((elements, c) => (elements as HTMLElement[]).forEach((e) => {
      e.setAttribute('data-qa-frame', '');
      e.style.outline = `4px solid ${c}`;
      e.style.outlineOffset = '-2px';
    }), color);
  }

  private async caption(caption: Caption, seconds: number): Promise<void> {
    await this.page.evaluate(async ({ c, tag, ms }) => {
      document.querySelectorAll(tag).forEach((e) => e.remove());
      const host = document.createElement(tag);
      host.setAttribute('data-kind', c.kind);
      host.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483647;pointer-events:none';
      const bar = document.createElement('div');
      bar.style.cssText = `font-family:Arial,sans-serif;color:#fff;padding:14px 24px;border-top:4px solid #fff;background:${c.kind === 'bug' ? '#b71c1c' : '#0d2a4d'}`;
      const add = (text: string, css: string) => {
        const line = document.createElement('div');
        line.textContent = text;
        line.style.cssText = css;
        bar.append(line);
      };
      add(c.title, 'font-size:24px;font-weight:bold;line-height:1.3');
      c.lines.forEach((l) => add(l, 'font-size:19px;line-height:1.45;margin-top:4px'));
      host.attachShadow({ mode: 'closed' }).append(bar);
      document.documentElement.append(host);
      await new Promise((done) => setTimeout(done, ms)); // time to read it in the video
    }, { c: caption, tag: TAG, ms: seconds * 1000 });
  }
}
