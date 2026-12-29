import { SfError } from '@salesforce/core';
import { RUN_SPECIFIED_TESTS, TTestOption, VALIDATION_ID_REG_EXP } from '../constants/index.js';
import { QuickDeploymentComponent } from '../types/prodly.js';

const constructQueryFilter = (
  filterFlag: string | undefined
): { filter?: string | null; limit?: null; orderBy?: null } => {
  if (typeof filterFlag === 'string') {
    if (filterFlag.length === 0) {
      return {
        filter: null,
        limit: null,
        orderBy: null,
      };
    } else {
      return { filter: filterFlag };
    }
  }
  return {};
};

const constructApexTestClasses = (apexTestClassesFlag?: string, testLevel?: TTestOption): string[] | undefined => {
  if (!apexTestClassesFlag || testLevel !== RUN_SPECIFIED_TESTS) return undefined;
  try {
    const segments = apexTestClassesFlag.split(',');
    const trimmed = segments.map((testClass) => testClass.trim());
    const hasEmptySegment = trimmed.some((testClass) => testClass.length === 0);
    const parsed = trimmed.filter((testClass) => testClass.length > 0);

    if (parsed.length === 0) {
      throw new Error('Provide at least one Apex test class when RunSpecifiedTests is selected.');
    }
    if (hasEmptySegment) {
      throw new Error(
        'apex-test-classes cannot include empty entries (remove trailing commas, duplicate commas, or whitespace-only segments).'
      );
    }

    return parsed;
  } catch (error) {
    throw new SfError(
      `Invalid format for apex-test-classes flag: ${error instanceof Error ? error.message : String(error)}`
    );
  }
};

const constructQuickDeploymentComponents = (
  quickDeploymentComponents?: string,
  flagName = 'metadata-quick-select-components'
): QuickDeploymentComponent[] | undefined => {
  if (!quickDeploymentComponents) return undefined;
  try {
    const parse = JSON.parse(quickDeploymentComponents) as QuickDeploymentComponent[];
    const isValid =
      Array.isArray(parse) &&
      parse.every(
        (item) =>
          item &&
          typeof item === 'object' &&
          typeof item.type === 'string' &&
          Array.isArray(item.ids) &&
          item.ids.every((id) => typeof id === 'string')
      );
    if (!isValid) {
      throw new Error('Expected an array of objects: { type: string; ids: string[] }');
    }
    return parse;
  } catch (error) {
    throw new SfError(
      `Invalid JSON format for ${flagName} flag: ${error instanceof Error ? error.message : String(error)}`
    );
  }
};

// A blank flag or an empty list means there is nothing to delete
const constructQuickDeploymentComponentsToDelete = (
  quickDeploymentComponentsToDelete?: string
): QuickDeploymentComponent[] | undefined => {
  if (!quickDeploymentComponentsToDelete?.trim()) return undefined;
  const parsed = constructQuickDeploymentComponents(
    quickDeploymentComponentsToDelete,
    'metadata-quick-select-components-to-delete'
  );
  return parsed?.length ? parsed : undefined;
};

// The Salesforce ID of an earlier validation to quick deploy. A given flag must hold a valid ID, even when blank,
// so that a pipeline that meant to quick deploy does not silently run a full deployment with tests.
// The backend quick deploys it on the Quick Select path, so the request must carry the validated components:
// the parsed lists (to deploy or to delete) must hold at least one component ID between them.
const constructValidationId = (
  validationIdFlag: string | undefined,
  ...quickSelectComponentLists: Array<QuickDeploymentComponent[] | undefined>
): string | undefined => {
  if (validationIdFlag === undefined) return undefined;
  const validationId = validationIdFlag.trim();
  if (!VALIDATION_ID_REG_EXP.test(validationId)) {
    throw new SfError(
      `Invalid format for validation-id flag: '${validationIdFlag}' is not a Salesforce deployment ID. It starts with 0Af and has 15 or 18 characters.`
    );
  }
  if (!quickSelectComponentLists.some((components) => components?.some((component) => component.ids.length > 0))) {
    throw new SfError('The validation-id flag requires the metadata quick select components that were validated.');
  }
  return validationId;
};

export {
  constructApexTestClasses,
  constructQuickDeploymentComponents,
  constructQuickDeploymentComponentsToDelete,
  constructQueryFilter,
  constructValidationId,
};
