import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SfError } from '@salesforce/core';
import { expect } from 'chai';
import {
  constructQuickDeploymentComponents,
  constructQuickDeploymentComponentsToDelete,
} from '../../src/helpers/index.js';

describe('constructQuickDeploymentComponents', () => {
  it('returns undefined when no components are given', () => {
    expect(constructQuickDeploymentComponents(undefined)).to.equal(undefined);
  });

  it('parses a JSON array of components', () => {
    expect(
      constructQuickDeploymentComponents(
        '[{"type":"ApexClass","ids":["Foo","Bar"]},{"type":"Profile","ids":["Admin"]}]'
      )
    ).to.deep.equal([
      { type: 'ApexClass', ids: ['Foo', 'Bar'] },
      { type: 'Profile', ids: ['Admin'] },
    ]);
  });

  it('rejects components that are not { type, ids } objects', () => {
    expect(() => constructQuickDeploymentComponents('[{"type":"ApexClass","ids":"Foo"}]')).to.throw(
      SfError,
      'Invalid JSON format for metadata-quick-select-components flag: Expected an array of objects: { type: string; ids: string[] }'
    );
  });
});

describe('constructQuickDeploymentComponentsToDelete', () => {
  it('parses a JSON array of components to delete', () => {
    expect(constructQuickDeploymentComponentsToDelete('[{"type":"ApexClass","ids":["OldClass"]}]')).to.deep.equal([
      { type: 'ApexClass', ids: ['OldClass'] },
    ]);
  });

  it('treats a missing, blank or empty list as no deletions', () => {
    expect(constructQuickDeploymentComponentsToDelete(undefined)).to.equal(undefined);
    expect(constructQuickDeploymentComponentsToDelete('  ')).to.equal(undefined);
    expect(constructQuickDeploymentComponentsToDelete('[]')).to.equal(undefined);
  });

  it('names the delete flag when the JSON is invalid', () => {
    expect(() => constructQuickDeploymentComponentsToDelete('{"type":"ApexClass"}')).to.throw(
      SfError,
      /^Invalid JSON format for metadata-quick-select-components-to-delete flag: /
    );
  });
});

describe('quick select components from a file', () => {
  let dir: string;
  const writeList = (name: string, content: string): string => {
    const path = join(dir, name);
    writeFileSync(path, content);
    return path;
  };

  before(() => {
    dir = mkdtempSync(join(tmpdir(), 'prodly-quick-select-'));
  });

  after(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('reads the components from a file when the value does not start with [', () => {
    const path = writeList('components.json', '[{"type":"ApexClass","ids":["Foo","FooTest"]}]\n');
    expect(constructQuickDeploymentComponents(path)).to.deep.equal([{ type: 'ApexClass', ids: ['Foo', 'FooTest'] }]);
  });

  it('reads a file larger than one command argument may be', () => {
    const ids = Array.from({ length: 5000 }, (_, index) => `Label_${String(index).padStart(5, '0')}_with_a_long_name`);
    const path = writeList('large.json', JSON.stringify([{ type: 'CustomLabel', ids }]));
    const components = constructQuickDeploymentComponents(path);
    expect(components?.[0].ids).to.have.length(5000);
  });

  it('ignores a byte order mark at the start of the file', () => {
    const path = writeList('bom.json', '\uFEFF[{"type":"ApexClass","ids":["Foo"]}]');
    expect(constructQuickDeploymentComponents(path)).to.deep.equal([{ type: 'ApexClass', ids: ['Foo'] }]);
  });

  it('returns an empty list for a file holding [], like the inline value', () => {
    const path = writeList('empty-list.json', '[]');
    expect(constructQuickDeploymentComponents(path)).to.deep.equal(constructQuickDeploymentComponents('[]'));
    expect(constructQuickDeploymentComponentsToDelete(path)).to.equal(undefined);
  });

  it('rejects a missing file', () => {
    const path = join(dir, 'missing.json');
    expect(() => constructQuickDeploymentComponents(path)).to.throw(
      SfError,
      `Invalid value for metadata-quick-select-components flag: "${path}": it is not a JSON array and no file exists at that path`
    );
  });

  it('rejects a path that cannot be read as a file', () => {
    expect(() => constructQuickDeploymentComponentsToDelete(dir)).to.throw(
      SfError,
      `Invalid value for metadata-quick-select-components-to-delete flag: "${dir}": the file could not be read: `
    );
  });

  it('rejects an empty or whitespace-only file', () => {
    const empty = writeList('zero.json', '');
    const blank = writeList('blank.json', ' \n');
    expect(() => constructQuickDeploymentComponents(empty)).to.throw(
      SfError,
      `Invalid value for metadata-quick-select-components flag: the file "${empty}" is empty`
    );
    expect(() => constructQuickDeploymentComponentsToDelete(blank)).to.throw(
      SfError,
      `Invalid value for metadata-quick-select-components-to-delete flag: the file "${blank}" is empty`
    );
  });

  it('names the file when its JSON is malformed', () => {
    const path = writeList('malformed.json', '[{"type":"ApexClass","ids":["Foo"]}');
    expect(() => constructQuickDeploymentComponents(path)).to.throw(
      SfError,
      `Invalid JSON format for metadata-quick-select-components flag in file "${path}": `
    );
  });

  it('names the file when its JSON is not a list of components', () => {
    const path = writeList('wrong-shape.json', '{"type":"ApexClass","ids":["Foo"]}');
    expect(() => constructQuickDeploymentComponentsToDelete(path)).to.throw(
      SfError,
      `Invalid JSON format for metadata-quick-select-components-to-delete flag in file "${path}": Expected an array of objects: { type: string; ids: string[] }`
    );
  });

  it('keeps reading a value that starts with { as inline JSON', () => {
    expect(() => constructQuickDeploymentComponents(' {"type":"ApexClass"}')).to.throw(
      SfError,
      'Invalid JSON format for metadata-quick-select-components flag: Expected an array of objects'
    );
  });
});
