/**
 * App-wide helpers (not tied to one feature):
 *
 *   import { TestHelper, Helpers, successToast } from '../../../utils/helpers/common';
 *
 *   test-helper.ts    TestHelper - per-test Allure metadata, steps, attachments (initTest, step, attachText, ...)
 *   helpers.ts        Helpers - generic utilities (unique names/emails/contacts, dates, ...)
 *   toast.helpers.ts  successToast, waitForToastsToClear
 *   screen-guide.ts   ScreenGuide - captions and frames on the screen, so that the video of a defect explains itself
 */
export * from './test-helper';
export * from './screen-guide';
export * from './helpers';
export * from './toast.helpers';
