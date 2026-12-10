import { SfError } from '@salesforce/core';
import { expect } from 'chai';
import {
  constructQuickDeploymentComponents,
  constructQuickDeploymentComponentsToDelete,
  constructValidationId,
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

describe('constructValidationId', () => {
  const components = [{ type: 'ApexClass', ids: ['01p000000000001AAA'] }];

  it('returns undefined when no validation ID is given', () => {
    expect(constructValidationId(undefined)).to.equal(undefined);
  });

  it('accepts 15 and 18 character Salesforce deployment IDs and trims them', () => {
    expect(constructValidationId('0Af5g00000ABCDEFGH', components)).to.equal('0Af5g00000ABCDEFGH');
    expect(constructValidationId('0Af5g00000ABCDE', components)).to.equal('0Af5g00000ABCDE');
    expect(constructValidationId(' 0Af5g00000ABCDEFGH\n', components)).to.equal('0Af5g00000ABCDEFGH');
  });

  it('rejects a blank value or an ID that is not a deployment ID', () => {
    for (const value of ['', '  ', '0Af5g00000ABCD', '0Af5g00000ABCDEFG', '00D5g00000ABCDEFGH', '0Af5g00000ABCDEF-H']) {
      expect(() => constructValidationId(value, components), value).to.throw(
        SfError,
        /^Invalid format for validation-id flag: .* is not a Salesforce deployment ID/
      );
    }
  });

  it('rejects a validation ID without metadata quick select components', () => {
    const noIds = [{ type: 'ApexClass', ids: [] }];
    for (const lists of [
      [],
      [undefined],
      [[]],
      [[], undefined],
      [[], []],
      [noIds],
      [noIds, noIds],
      [undefined, noIds],
    ]) {
      expect(() => constructValidationId('0Af5g00000ABCDEFGH', ...lists), JSON.stringify(lists)).to.throw(
        SfError,
        'The validation-id flag requires the metadata quick select components that were validated.'
      );
    }
  });

  it('accepts a validation ID when any component list is nonempty', () => {
    expect(constructValidationId('0Af5g00000ABCDEFGH', [], components)).to.equal('0Af5g00000ABCDEFGH');
    expect(constructValidationId('0Af5g00000ABCDEFGH', undefined, components)).to.equal('0Af5g00000ABCDEFGH');
  });
});
