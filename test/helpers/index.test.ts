import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SfError } from '@salesforce/core';
import { expect } from 'chai';
import { constructQueryFilter, parseMetadataComponents, readManifest } from '../../src/helpers/index.js';
import { expectError } from '../expect-error.js';

describe('constructQueryFilter', () => {
  it('replaces the filter with a non-empty value', () => {
    expect(constructQueryFilter("Region__c = 'EMEA'")).to.deep.equal({ filter: "Region__c = 'EMEA'" });
  });

  it('clears the filter, limit and order with an empty value', () => {
    expect(constructQueryFilter('')).to.deep.equal({ filter: null, limit: null, orderBy: null });
  });
});

describe('parseMetadataComponents', () => {
  it('returns undefined when the flag is not given', () => {
    expect(parseMetadataComponents(undefined, 'metadata')).to.equal(undefined);
  });

  it('groups Type:Name values by type, in the order given', () => {
    expect(
      parseMetadataComponents(['ApexClass:Foo', 'CustomObject:Invoice__c', 'ApexClass:Bar'], 'metadata')
    ).to.deep.equal([
      { type: 'ApexClass', ids: ['Foo', 'Bar'] },
      { type: 'CustomObject', ids: ['Invoice__c'] },
    ]);
  });

  it('keeps colons after the first one in the name', () => {
    expect(parseMetadataComponents(['CustomMetadata:Setting.Name:Part'], 'metadata')).to.deep.equal([
      { type: 'CustomMetadata', ids: ['Setting.Name:Part'] },
    ]);
  });

  for (const value of ['ApexClass', 'ApexClass:', ':Foo']) {
    it(`refuses "${value}" and names the flag in the action`, () => {
      try {
        parseMetadataComponents([value], 'metadata-to-delete');
      } catch (error) {
        expect(error).to.be.instanceOf(SfError);
        expect((error as SfError).message).to.equal(`"${value}" isn't a metadata component in the form Type:Name.`);
        expect((error as SfError).actions?.[0]).to.include('--metadata-to-delete ApexClass:MyClass');
        return;
      }
      expect.fail('no error was thrown');
    });
  }
});

describe('readManifest', () => {
  let dir: string;

  const manifest = async (xml: string): Promise<string> => {
    const file = join(dir, 'package.xml');
    await writeFile(file, xml);
    return file;
  };

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'prodly-manifest-'));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('groups the members by type, without duplicates, and decodes XML entities', async () => {
    const file = await manifest(`<?xml version="1.0" encoding="UTF-8"?>
<Package xmlns="http://soap.sforce.com/2006/04/metadata">
  <types>
    <members>PricingService</members>
    <members>PricingRules</members>
    <name>ApexClass</name>
  </types>
  <types>
    <members>Invoice__c.Amount__c</members>
    <name>CustomField</name>
  </types>
  <types>
    <members>PricingService</members>
    <name>ApexClass</name>
  </types>
  <types>
    <members>Terms &amp; Conditions</members>
    <name>Layout</name>
  </types>
  <version>62.0</version>
</Package>`);

    expect(await readManifest(file)).to.deep.equal([
      { type: 'ApexClass', ids: ['PricingService', 'PricingRules'] },
      { type: 'CustomField', ids: ['Invoice__c.Amount__c'] },
      { type: 'Layout', ids: ['Terms & Conditions'] },
    ]);
  });

  it('returns undefined for a manifest without components, as sfdx-git-delta writes when nothing changed', async () => {
    const file = await manifest(
      '<?xml version="1.0" encoding="UTF-8"?>\n<Package xmlns="http://soap.sforce.com/2006/04/metadata"><version>62.0</version></Package>'
    );

    expect(await readManifest(file)).to.equal(undefined);
  });

  it('reads elements that have attributes', async () => {
    const file = await manifest(
      '<Package><types><members note="x">PricingService</members><name note="y">ApexClass</name></types></Package>'
    );

    expect(await readManifest(file)).to.deep.equal([{ type: 'ApexClass', ids: ['PricingService'] }]);
  });

  it('refuses members without a type name', async () => {
    const file = await manifest('<Package><types><members>PricingService</members></types></Package>');

    const error = await expectError(() => readManifest(file));

    expect(error.message).to.equal(`${file} isn't a valid manifest: a types element has members but no name`);
  });

  it('refuses a wildcard member and names the file and type', async () => {
    const file = await manifest('<Package><types><members>*</members><name>ApexClass</name></types></Package>');

    const error = await expectError(() => readManifest(file));

    expect(error.message).to.equal(
      `${file} lists the ApexClass components with the wildcard "*", which Prodly can't deploy.`
    );
  });

  it('refuses a file that is not XML and names the file', async () => {
    const file = await manifest('ApexClass:PricingService');

    const error = await expectError(() => readManifest(file));

    expect(error.message).to.include(`${file} isn't a valid manifest: `);
  });

  it('refuses XML without a Package element', async () => {
    const file = await manifest('<CustomObject><label>Invoice</label></CustomObject>');

    const error = await expectError(() => readManifest(file));

    expect(error.message).to.equal(`${file} isn't a valid manifest: it has no Package element`);
  });
});
