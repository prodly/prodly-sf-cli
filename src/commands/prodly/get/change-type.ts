import { Messages } from '@salesforce/core';
import { Flags, SfCommand } from '@salesforce/sf-plugins-core';
import { api } from '../../../api/client.js';
import { ChangeType, NamedRecord } from '../../../api/types.js';
import { controlOrgFlag } from '../../../flags/control-org.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'prodly.get.change-type');

export type ProdlyGetChangeTypeResult = ChangeType;

const withId = (name: string | null, id: string | null): string =>
  [name, id ? `(${id})` : null].filter(Boolean).join(' ');
const record = (value: NamedRecord | null): string | null => (value ? withId(value.name, value.id) : null);

export default class ProdlyGetChangeType extends SfCommand<ProdlyGetChangeTypeResult> {
  public static readonly summary = messages.getMessage('summary');
  public static readonly description = messages.getMessage('description');
  public static readonly examples = messages.getMessages('examples');

  public static readonly flags = {
    'control-org': controlOrgFlag,
    'change-type-id': Flags.string({
      summary: messages.getMessage('flags.change-type-id.summary'),
      required: true,
    }),
  };

  public async run(): Promise<ProdlyGetChangeTypeResult> {
    const { flags } = await this.parse(ProdlyGetChangeType);

    const changeType = await api.request<ChangeType>({
      org: flags['control-org'],
      method: 'GET',
      path: `/change-types/${encodeURIComponent(flags['change-type-id'])}`,
    });

    const fields: Array<[string, string | number | null]> = [
      ['Name', changeType.name],
      ['ID', changeType.id],
      ['Environment Type', changeType.environmentType],
      ['Source', changeType.source ? withId(changeType.source.name, changeType.source.orgId) : null],
      ['Packages', changeType.packageIds.join(', ') || null],
      ['Features', changeType.features?.split(';').join(', ') ?? null],
      ['Metadata Filter', record(changeType.metadataFilter)],
      ['Data Set', record(changeType.dataSet)],
      ['Deployment Plan', record(changeType.deploymentPlan)],
      ['Duration (Days)', changeType.durationDays],
    ];
    this.styledObject(Object.fromEntries(fields.filter(([, value]) => value !== null && value !== '')));
    return changeType;
  }
}
