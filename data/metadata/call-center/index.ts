/**
 * Call Center Agent Access metadata (Allure, keyed by test id). Specs call registerCallCenterMetadata() once; each test then
 * calls TestHelper.initTest('<TC-ID>', page).
 */
import { TestMetadataManager, TestMetadataCollection } from '../../../utils/metadata-manager';
import { CallCenterNavMetadata } from './nav.metadata';
import { CallCenterSearchMetadata } from './search.metadata';
import { CallCenterViewMetadata } from './view.metadata';
import { CallCenterRemarkMetadata } from './remark.metadata';
import { CallCenterAccountMetadata } from './account.metadata';
import { CallCenterApiMetadata } from './api.metadata';
import { CallCenterRegressionMetadata } from './regression.metadata';

export const CallCenterMetadata: TestMetadataCollection = {
  ...CallCenterNavMetadata,
  ...CallCenterSearchMetadata,
  ...CallCenterViewMetadata,
  ...CallCenterRemarkMetadata,
  ...CallCenterAccountMetadata,
  ...CallCenterApiMetadata,
  ...CallCenterRegressionMetadata,
};

export function registerCallCenterMetadata(): void {
  TestMetadataManager.registerTests(CallCenterMetadata);
  console.log(`✅ Registered ${Object.keys(CallCenterMetadata).length} Call Center Agent Access metadata entries`);
}

export { CallCenterNavMetadata, CallCenterSearchMetadata, CallCenterViewMetadata, CallCenterRemarkMetadata, CallCenterAccountMetadata, CallCenterApiMetadata, CallCenterRegressionMetadata };
export * from './base';
