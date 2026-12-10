import { Messages, SfError } from '@salesforce/core';
import { MockTestOrgData, TestContext } from '@salesforce/core/testSetup';
import { AnyJson } from '@salesforce/ts-types';
import { expect } from 'chai';
import ProdlyDeploy from '../../../../src/commands/prodly/deploy.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const prodlyMessages = Messages.loadMessages('prodlysfcli', 'prodly');

describe('prodly:deploy', () => {
  const $$ = new TestContext();

  afterEach(() => {
    $$.restore();
  });

  it('should throw an error when target dev hub is not provided', async () => {
    try {
      await ProdlyDeploy.run(['--target-org', 'test']);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.include('No default dev hub found');
      }
    }
  });

  it('should throw an error when target org is not provided', async () => {
    try {
      await ProdlyDeploy.run(['--target-dev-hub', 'test']);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.include('No default environment found');
      }
    }
  });

  it('should throw an error when deployment name flag is not provided.', async () => {
    try {
      await ProdlyDeploy.run(['--target-org', 'test', '--target-dev-hub', 'test', '--dataset', 'test']);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.include('Missing required flag name');
      }
    }
  });

  it('should throw an error when data set or deployment flags are not provided.', async () => {
    try {
      await ProdlyDeploy.run(['--target-org', 'test', '--target-dev-hub', 'test', '--name', 'test']);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.include(prodlyMessages.getMessage('errorNoDatasetAndPlanFlags', []));
      }
    }
  });

  it('should throw an error when both data set and deployment flags are provided.', async () => {
    try {
      await ProdlyDeploy.run([
        '--target-org',
        'test',
        '--target-dev-hub',
        'test',
        '-t',
        'test',
        '-p',
        'test',
        '--name',
        'test',
      ]);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.include(prodlyMessages.getMessage('errorDatasetAndPlanFlags', []));
      }
    }
  });

  it('should throw an error when query filter flag is provided without a dataset flag', async () => {
    try {
      await ProdlyDeploy.run([
        '--target-org',
        'test',
        '--target-dev-hub',
        'test',
        '--plan',
        'test',
        '--filter',
        'test',
        '--name',
        'test',
      ]);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.include('All of the following must be provided when using --filter: --dataset');
      }
    }
  });

  it('should not require dataset or plan when metadata quick select components are provided.', async () => {
    try {
      await ProdlyDeploy.run([
        '--target-org',
        'test',
        '--target-dev-hub',
        'test',
        '--name',
        'test',
        '--metadata-quick-select-components',
        '[{"type":"Profile","ids":["Profile1"]}]',
      ]);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.not.include(prodlyMessages.getMessage('errorNoDatasetAndPlanFlags', []));
      }
    }
  });

  it('should throw an error when test-option flag is provided without metadata-quick-select-components', async () => {
    try {
      await ProdlyDeploy.run([
        '--target-org',
        'test',
        '--target-dev-hub',
        'test',
        '--name',
        'test',
        '--test-option',
        'RunLocalTests',
        '--dataset',
        'test',
      ]);
    } catch (error) {
      if (error instanceof SfError) {
        expect(error.message).to.include(
          'All of the following must be provided when using --test-option: --metadata-quick-select-components'
        );
      }
    }
  });

  it('should throw an error when validation-id flag is provided with the simulation flag', async () => {
    let caught: unknown;
    try {
      await ProdlyDeploy.run([
        '--target-org',
        'test',
        '--target-dev-hub',
        'test',
        '--name',
        'test',
        '--metadata-quick-select-components',
        '[{"type":"ApexClass","ids":["Foo"]}]',
        '--simulation',
        '--validation-id',
        '0Af5g00000ABCDEFGH',
      ]);
    } catch (error) {
      caught = error;
    }
    expect((caught as Error).message).to.include(
      '--simulation=true cannot also be provided when using --validation-id'
    );
  });

  describe('deploy request', () => {
    const testOrg = new MockTestOrgData();
    const hubOrg = new MockTestOrgData();
    hubOrg.makeDevHub();
    let deployBody:
      | {
          data?: unknown[];
          fallbackToStandardDeployment?: boolean;
          metadata: Record<string, unknown>;
          validationId?: string;
        }
      | undefined;

    const runDeploy = (flags: string[]): Promise<unknown> =>
      ProdlyDeploy.run([
        '--target-org',
        testOrg.username,
        '--target-dev-hub',
        hubOrg.username,
        '--source',
        'source-instance-id',
        '--destination',
        'destination-instance-id',
        '--name',
        'CI deployment',
        '--metadata-quick-select-components',
        '[{"type":"ApexClass","ids":["Foo"]}]',
        ...flags,
      ]);

    beforeEach(async () => {
      deployBody = undefined;
      await $$.stubAuths(testOrg, hubOrg);
      $$.fakeConnectionRequest = (request: AnyJson): Promise<AnyJson> => {
        const { body, url } = request as { body: string; url: string };
        if (url.endsWith('/services/apexrest/PDRI/v1/instances/destination-instance-id/deploy')) {
          deployBody = JSON.parse(body) as typeof deployBody;
          return Promise.resolve(JSON.stringify({ jobs: [{ id: 'job-1' }] }));
        }
        if (url.includes('/query')) {
          // Data set and deployment plan lookups by name
          return Promise.resolve({
            done: true,
            totalSize: 1,
            records: [{ Id: 'a0X000000000001AAA', Name: 'Accounts' }],
          });
        }
        return Promise.reject(new Error(`Unexpected request: ${url}`));
      };
    });

    it('asks for metadata rollback on failure by default', async () => {
      await runDeploy([]);

      expect(deployBody?.metadata).to.have.property('metadataRollbackOnFailure', true);
    });

    it('turns off metadata rollback on failure with --no-metadata-rollback-on-failure', async () => {
      await runDeploy(['--no-metadata-rollback-on-failure']);

      expect(deployBody?.metadata).to.have.property('metadataRollbackOnFailure', false);
    });

    it('does not send a validation ID when none is given', async () => {
      await runDeploy([]);

      expect(deployBody).to.not.have.property('validationId');
      expect(deployBody).to.not.have.property('fallbackToStandardDeployment');
    });

    it('sends the same request as before when the new flags are not given', async () => {
      await runDeploy(['--plan', 'Accounts']);

      expect(deployBody).to.deep.equal({
        deploymentName: 'CI deployment',
        data: [
          {
            deploymentPlanId: 'a0X000000000001AAA',
            simulation: false,
            eventControlOptions: { deactivateAll: false },
            queryFilter: {},
          },
        ],
        metadata: {
          metadataRollbackOnFailure: true,
          quickDeploymentComponents: [{ type: 'ApexClass', ids: ['Foo'] }],
          validation: false,
        },
        source: { managedInstanceId: 'source-instance-id' },
      });
    });

    it('deploys the deployment plan as usual next to the validation ID', async () => {
      await runDeploy(['--plan', 'Accounts', '--validation-id', '0Af5g00000ABCDEFGH']);

      expect(deployBody?.data).to.deep.equal([
        {
          deploymentPlanId: 'a0X000000000001AAA',
          simulation: false,
          eventControlOptions: { deactivateAll: false },
          queryFilter: {},
        },
      ]);
      expect(deployBody?.validationId).to.equal('0Af5g00000ABCDEFGH');
    });

    it('sends the validation ID at the top level of the request', async () => {
      const result = await runDeploy(['--validation-id', ' 0Af5g00000ABCDEFGH ']);

      expect(result).to.deep.equal({ jobId: 'job-1', message: 'Deployment launched' });
      expect(deployBody?.validationId).to.equal('0Af5g00000ABCDEFGH');
      expect(deployBody?.metadata).to.have.property('validation', false);
      expect(deployBody).to.not.have.property('fallbackToStandardDeployment');
    });

    it('asks for a fallback to a standard deployment with --fallback-to-standard-deployment', async () => {
      await runDeploy(['--validation-id', '0Af5g00000ABCDEFGH', '--fallback-to-standard-deployment']);

      expect(deployBody?.fallbackToStandardDeployment).to.equal(true);
    });

    it('rejects --fallback-to-standard-deployment without a validation ID', async () => {
      let caught: unknown;
      try {
        await runDeploy(['--fallback-to-standard-deployment']);
      } catch (error) {
        caught = error;
      }
      expect((caught as Error).message).to.include(
        'All of the following must be provided when using --fallback-to-standard-deployment: --validation-id'
      );
      expect(deployBody).to.equal(undefined);
    });

    it('rejects a validation ID that is not a Salesforce deployment ID', async () => {
      let caught: unknown;
      try {
        await runDeploy(['--validation-id', 'not-an-id']);
      } catch (error) {
        caught = error;
      }
      expect((caught as Error).message).to.include('Invalid format for validation-id flag');
      expect(deployBody).to.equal(undefined);
    });

    it('rejects a validation ID without metadata quick select components', async () => {
      let caught: unknown;
      try {
        await ProdlyDeploy.run([
          '--target-org',
          testOrg.username,
          '--target-dev-hub',
          hubOrg.username,
          '--name',
          'CI deployment',
          '--dataset',
          'test',
          '--validation-id',
          '0Af5g00000ABCDEFGH',
        ]);
      } catch (error) {
        caught = error;
      }
      expect((caught as Error).message).to.equal(
        'The validation-id flag requires the metadata quick select components that were validated.'
      );
      expect(deployBody).to.equal(undefined);
    });

    it('rejects a validation ID with an empty list of metadata quick select components', async () => {
      let caught: unknown;
      try {
        await ProdlyDeploy.run([
          '--target-org',
          testOrg.username,
          '--target-dev-hub',
          hubOrg.username,
          '--name',
          'CI deployment',
          '--dataset',
          'test',
          '--metadata-quick-select-components',
          '[]',
          '--validation-id',
          '0Af5g00000ABCDEFGH',
        ]);
      } catch (error) {
        caught = error;
      }
      expect((caught as Error).message).to.equal(
        'The validation-id flag requires the metadata quick select components that were validated.'
      );
      expect(deployBody).to.equal(undefined);
    });

    it('rejects a validation ID when the metadata quick select components hold no component IDs', async () => {
      let caught: unknown;
      try {
        await ProdlyDeploy.run([
          '--target-org',
          testOrg.username,
          '--target-dev-hub',
          hubOrg.username,
          '--name',
          'CI deployment',
          '--dataset',
          'test',
          '--metadata-quick-select-components',
          '[{"type":"ApexClass","ids":[]}]',
          '--validation-id',
          '0Af5g00000ABCDEFGH',
        ]);
      } catch (error) {
        caught = error;
      }
      expect((caught as Error).message).to.equal(
        'The validation-id flag requires the metadata quick select components that were validated.'
      );
      expect(deployBody).to.equal(undefined);
    });
  });
});
