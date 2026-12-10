import { readFileSync } from 'node:fs';
import { SfError } from '@salesforce/core';
import { RUN_SPECIFIED_TESTS, TTestOption } from '../constants/index.js';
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

const readQuickDeploymentComponentsFile = (path: string, flagName: string): string => {
  let content: string;
  try {
    content = readFileSync(path, 'utf8');
  } catch (error) {
    const reason =
      (error as NodeJS.ErrnoException).code === 'ENOENT'
        ? 'it is not a JSON array and no file exists at that path'
        : `the file could not be read: ${error instanceof Error ? error.message : String(error)}`;
    throw new SfError(`Invalid value for ${flagName} flag: "${path}": ${reason}`);
  }
  // Drop a byte order mark, which some editors and PowerShell write and JSON.parse rejects
  content = content.replace(/^\uFEFF/, '');
  if (!content.trim()) {
    throw new SfError(`Invalid value for ${flagName} flag: the file "${path}" is empty`);
  }
  return content;
};

const constructQuickDeploymentComponents = (
  quickDeploymentComponents?: string,
  flagName = 'metadata-quick-select-components'
): QuickDeploymentComponent[] | undefined => {
  if (!quickDeploymentComponents) return undefined;
  // A value that starts with "[" is the JSON list ("{" too, so a single object still gets the JSON error).
  // Any other value is the path to a file holding the list, for lists too long for one command argument.
  const trimmed = quickDeploymentComponents.trim();
  const isFile = trimmed.length > 0 && !trimmed.startsWith('[') && !trimmed.startsWith('{');
  const json = isFile ? readQuickDeploymentComponentsFile(quickDeploymentComponents, flagName) : quickDeploymentComponents;
  try {
    const parse = JSON.parse(json) as QuickDeploymentComponent[];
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
    const source = isFile ? ` in file "${quickDeploymentComponents}"` : '';
    throw new SfError(
      `Invalid JSON format for ${flagName} flag${source}: ${error instanceof Error ? error.message : String(error)}`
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

export {
  constructApexTestClasses,
  constructQuickDeploymentComponents,
  constructQuickDeploymentComponentsToDelete,
  constructQueryFilter,
};
