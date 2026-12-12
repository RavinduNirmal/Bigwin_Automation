import { TestMetadata, TestMetadataCollection } from '../../../utils/metadata-manager';

/**
 * Builder for the Call Center Agent Access metadata (release 2026-12, role CALL-CENTER), one file per area.
 * Written for readers who do not know the system. Requirement: scope tests TC-01 to TC-36 (tag "Scope-TCnn") and the Jira
 * bugs BQA-442 to BQA-462 (tags). A description line "Not automated yet: <reason>" marks the cases run by hand.
 * Plan: specs/call-center-test-plan.md.
 */
export interface CallCenterCase {
  story: string;
  severity: TestMetadata['severity'];
  tags: string[];
  description: string;
  preconditions: string;
  testData: string;
  steps: string[];
  expectedResult: string;
  /** Known app defect: what the app ACTUALLY does today (the test fails until it is fixed). */
  actualResult?: string;
  /** Title, shortest way to reproduce and expected result for the Bug Sheet. */
  bugSummary?: string;
  bugSteps?: string[];
  bugExpected?: string;
  postconditions?: string;
}

export function callCenterCases(feature: string, cases: Record<string, CallCenterCase>): TestMetadataCollection {
  const out: TestMetadataCollection = {};
  for (const [id, c] of Object.entries(cases)) {
    out[id] = {
      epic: 'Call Center Agent Access',
      owner: 'QA Team',
      feature: `Call Center - ${feature}`,
      tms: id,
      ...c,
      tags: ['Release', 'Call-Center', ...c.tags, ...(c.actualResult ? ['Known-Defect'] : [])],
      postconditions: c.postconditions ?? 'Nothing is created or changed in the system',
    };
  }
  return out;
}
