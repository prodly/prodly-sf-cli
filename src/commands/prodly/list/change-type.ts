import { Messages } from '@salesforce/core';
import { SfCommand } from '@salesforce/sf-plugins-core';
import { api } from '../../../api/client.js';
import { ChangeType, ItemList } from '../../../api/types.js';
import { controlOrgFlag } from '../../../flags/control-org.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'prodly.list.change-type');

export type ProdlyListChangeTypeResult = ItemList<ChangeType>;

export default class ProdlyListChangeType extends SfCommand<ProdlyListChangeTypeResult> {
  public static readonly summary = messages.getMessage('summary');
  public static readonly description = messages.getMessage('description');
  public static readonly examples = messages.getMessages('examples');
  public static readonly aliases = ['prodly:list:change-types'];

  public static readonly flags = {
    'control-org': controlOrgFlag,
  };

  public async run(): Promise<ProdlyListChangeTypeResult> {
    const { flags } = await this.parse(ProdlyListChangeType);

    const changeTypes = await api.request<ItemList<ChangeType>>({
      org: flags['control-org'],
      method: 'GET',
      path: '/change-types',
    });

    this.table({
      data: changeTypes.items.map((changeType) => ({ ...changeType, sourceName: changeType.source?.name ?? null })),
      columns: [
        { key: 'name', name: 'Name' },
        { key: 'id', name: 'ID' },
        { key: 'environmentType', name: 'Environment Type' },
        { key: 'sourceName', name: 'Source' },
        { key: 'durationDays', name: 'Duration (Days)' },
      ],
    });
    return changeTypes;
  }
}
