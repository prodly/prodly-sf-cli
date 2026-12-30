// Written by hand from the API contract. To be replaced by types generated from the API's JSON schema file.

export type MetadataComponent = {
  type: string;
  ids: string[];
};

export type QueryFilter = {
  filter?: string | null;
  limit?: number | null;
  orderBy?: { field?: string; order?: string } | null;
};

export type TestLevel = 'NoTestRun' | 'RunLocalTests' | 'RunAllTestsInOrg' | 'RunSpecifiedTests';

export type CheckoutRequest = {
  instanceId: string;
  name: string;
  branch?: string;
  notes?: string;
  dataSetId?: string;
  deploymentPlanId?: string;
  queryFilter?: QueryFilter;
  dataFolder?: string;
  metadataFolder?: string;
  validation?: boolean;
  deactivateEvents?: boolean;
  metadata?: {
    components?: MetadataComponent[];
    componentsToDelete?: MetadataComponent[];
    destructiveChangesOrder?: 'pre' | 'post';
    testLevel?: TestLevel;
    apexTestClasses?: string[];
    rollbackOnFailure?: boolean;
    validationId?: string;
    fallbackToStandardDeployment?: boolean;
  };
};

export type DeploymentRequest = {
  sourceInstanceId: string;
  targetInstanceId: string;
  name: string;
  notes?: string;
  dataSetId?: string;
  deploymentPlanId?: string;
  queryFilter?: QueryFilter;
  validation?: boolean;
  deactivateEvents?: boolean;
  metadata?: {
    components?: MetadataComponent[];
    testLevel?: TestLevel;
    apexTestClasses?: string[];
    rollbackOnFailure?: boolean;
  };
};

export type CheckinRequest = {
  instanceId: string;
  commitMessage: string;
  branch?: string;
  notes?: string;
  dataSetId?: string;
  deploymentPlanId?: string;
  queryFilter?: QueryFilter;
  dataFolder?: string;
  metadataFolder?: string;
  metadata?: {
    components?: MetadataComponent[];
  };
};

export type OrgType = 'Production' | 'Sandbox' | 'Scratch Org';

/**
 * With connectionId, Prodly manages the org through that existing connection. Without it, Prodly creates the
 * connection from the org's details; the CLI never sends the org's token.
 */
export type ManageInstanceRequest =
  | { orgId: string; label: string; connectionId: string }
  | { orgId: string; label: string; instanceUrl: string; username: string; orgType: OrgType };

export type LinkBranchRequest = {
  sourceBranch: string;
  newBranch?: string;
};

// The API passes on statuses the backend adds later; `string & {}` keeps the known values in autocomplete.
export type DeployReleaseRequest = { targetInstanceId: string; validation?: boolean; deactivateEvents?: boolean };

/** The ID of the release deployment, which is not a job ID. */
export type ReleaseDeploymentStarted = { id: string };

export type CreateScratchOrgRequest = { changeTypeId: string; name: string; adminEmail: string };

export type JobStatus = 'QUEUED' | 'STARTED' | 'COMPLETED' | 'ABORTED' | 'STOPPED' | (string & {});

export type JobStarted = {
  job: {
    id: string;
    status: JobStatus;
  };
};

export type Job = {
  id: string;
  operation: string;
  status: JobStatus;
  orgId: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  error: string | null;
  deploymentId: string | null;
  deploymentResultId: string | null;
  deploymentResultUrl: string | null;
  /** The metadata part of a checkout, deployment or check-in. Null for other operations, runs without metadata, and until Prodly has a record. */
  metadata: JobMetadata | null;
  /** The outcome of the whole deployment, metadata and data. Null until Prodly has a Deployment Result record. */
  deploymentResult?: DeploymentResult | null;
  result: Record<string, unknown> | null;
};

export type DeploymentResult = {
  /** Such as Started or Finished. */
  status: string | null;
  /** Such as Success, Failure or SucceededPartial. */
  result: string | null;
  error: string | null;
};

export type JobMetadata = {
  status: string | null;
  /** Success when the deployment or validation succeeded. */
  result: string | null;
  error: string | null;
  validationId: string | null;
  salesforceDeploymentId: string | null;
  /** Number of Apex tests that failed. */
  testsFailed?: number | null;
  /** Up to 10 of the Apex tests that failed. Prodly saves them a moment after the result. */
  failedTests?: FailedTest[];
};

export type FailedTest = {
  className: string;
  methodName: string;
  message: string | null;
};

export type Instance = {
  id: string;
  orgId: string;
  name: string;
  url: string | null;
  type: string | null;
  connectionId: string | null;
  isControl: boolean;
};

export type BranchFolder = {
  id: string;
  path: string;
  // Data or Metadata today; the API passes on the backend's value.
  type: string;
  isDefault: boolean;
};

export type Release = {
  id: string;
  name: string | null;
  description: string | null;
  // Passed through as Prodly wrote it.
  status: string | null;
  createdAt: string | null;
  createdBy: string | null;
};

export type NamedRecord = { id: string; name: string | null };

export type ChangeType = {
  id: string;
  name: string | null;
  environmentType: string | null;
  durationDays: number | null;
  features: string | null;
  metadataRollbackOnFailure: boolean | null;
  skipDataOnMetadataFailure: boolean | null;
  /** The managed instance the new org gets its metadata and data from. */
  source: {
    orgId: string | null;
    name: string | null;
    url: string | null;
    type: string | null;
    isControl: boolean;
  } | null;
  dataSet: NamedRecord | null;
  deploymentPlan: NamedRecord | null;
  metadataFilter: NamedRecord | null;
  apexClass: string | null;
  packageIds: string[];
};

export type ItemList<T> = {
  items: T[];
};

export type ApiErrorBody = {
  code: string;
  error: string;
  details?: string[];
};
