import { MetadataComponent, QueryFilter, TestLevel } from '../api/types.js';
import { RUN_SPECIFIED_TESTS } from '../constants/index.js';
import { constructQueryFilter, parseMetadataComponents, readManifest } from './index.js';

// The request fields that checkout, deploy and checkin build the same way from the same flags.

type DataFlags = { 'data-set-id'?: string; 'deployment-plan-id'?: string; filter?: string };

export const dataFields = (
  flags: DataFlags
): { dataSetId?: string; deploymentPlanId?: string; queryFilter?: QueryFilter } => ({
  dataSetId: flags['data-set-id'],
  deploymentPlanId: flags['deployment-plan-id'],
  queryFilter: flags.filter === undefined ? undefined : constructQueryFilter(flags.filter),
});

export const readComponents = async (flags: {
  manifest?: string;
  metadata?: string[];
}): Promise<MetadataComponent[] | undefined> =>
  flags.manifest ? readManifest(flags.manifest) : parseMetadataComponents(flags.metadata, 'metadata');

type TestFlags = { 'test-level'?: TestLevel; tests?: string[]; 'metadata-rollback-on-failure': boolean };

export const testFields = (
  flags: TestFlags
): { testLevel?: TestLevel; apexTestClasses?: string[]; rollbackOnFailure: boolean } => ({
  testLevel: flags['test-level'],
  apexTestClasses: flags['test-level'] === RUN_SPECIFIED_TESTS ? flags.tests : undefined,
  rollbackOnFailure: flags['metadata-rollback-on-failure'],
});

/**
 * True when manifest files were given but list no components, and no data set or plan was given either. Empty files,
 * as sfdx-git-delta writes when nothing changed, must not start a job.
 */
export const leavesNothing = (
  files: Array<string | undefined>,
  components: Array<MetadataComponent[] | undefined>,
  flags: DataFlags
): boolean =>
  files.some((file) => file !== undefined) &&
  components.every((list) => !list) &&
  !flags['data-set-id'] &&
  !flags['deployment-plan-id'];
