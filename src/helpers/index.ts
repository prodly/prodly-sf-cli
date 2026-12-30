import { readFile } from 'node:fs/promises';
import { Messages } from '@salesforce/core';
import { parseStringPromise } from 'xml2js';
import { MetadataComponent, QueryFilter, TestLevel } from '../api/types.js';
import { RUN_SPECIFIED_TESTS } from '../constants/index.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'metadata-flags');

/** An empty filter clears the data set's own filter; any other value replaces it. */
const constructQueryFilter = (filter: string): QueryFilter =>
  filter.length === 0 ? { filter: null, limit: null, orderBy: null } : { filter };

/** Groups repeated "Type:Name" flag values, such as ApexClass:MyClass, into one component per metadata type. */
const parseMetadataComponents = (values: string[] | undefined, flagName: string): MetadataComponent[] | undefined => {
  if (!values?.length) return undefined;
  const namesByType = new Map<string, string[]>();
  for (const value of values) {
    const separator = value.indexOf(':');
    const type = value.slice(0, separator).trim();
    const name = value.slice(separator + 1).trim();
    if (separator < 0 || !type || !name) {
      throw messages.createError('error.InvalidMetadataComponent', [value], [flagName]);
    }
    namesByType.set(type, [...(namesByType.get(type) ?? []), name]);
  }
  return [...namesByType].map(([type, ids]) => ({ type, ids }));
};

type Manifest = { Package?: string | { types?: Array<{ name?: unknown[]; members?: unknown[] }> } } | null;

/**
 * Reads the components of a package.xml or destructiveChanges.xml manifest, grouped by type like
 * parseMetadataComponents. Returns undefined when the manifest lists no components.
 */
const readManifest = async (filePath: string): Promise<MetadataComponent[] | undefined> => {
  let manifest: Manifest;
  try {
    manifest = (await parseStringPromise(await readFile(filePath, 'utf8'), {
      trim: true,
      ignoreAttrs: true,
    })) as Manifest;
  } catch (error) {
    throw messages.createError('error.InvalidManifest', [
      filePath,
      error instanceof Error ? error.message : String(error),
    ]);
  }
  if (!manifest || !('Package' in manifest)) {
    throw messages.createError('error.InvalidManifest', [filePath, 'it has no Package element']);
  }

  const namesByType = new Map<string, Set<string>>();
  const types = typeof manifest.Package === 'object' ? manifest.Package.types ?? [] : [];
  for (const { name, members } of types) {
    const type = name?.[0];
    if (typeof type !== 'string' || !type) {
      if (!members) continue;
      throw messages.createError('error.InvalidManifest', [filePath, 'a types element has members but no name']);
    }
    for (const member of members ?? []) {
      if (typeof member !== 'string' || !member) continue;
      if (member === '*') throw messages.createError('error.WildcardMember', [filePath, type]);
      namesByType.set(type, (namesByType.get(type) ?? new Set()).add(member));
    }
  }
  return namesByType.size ? [...namesByType].map(([type, ids]) => ({ type, ids: [...ids] })) : undefined;
};

/** The --tests classes, which only RunSpecifiedTests uses and which it can't do without. */
const specifiedTests = (testLevel: TestLevel | undefined, tests: string[] | undefined): string[] | undefined => {
  if (testLevel !== RUN_SPECIFIED_TESTS) return undefined;
  if (!tests?.length) throw messages.createError('error.NoTestsSpecified');
  return tests;
};

export { constructQueryFilter, parseMetadataComponents, readManifest, specifiedTests };
