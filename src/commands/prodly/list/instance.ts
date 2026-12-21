import { Messages } from '@salesforce/core';
import { SfCommand } from '@salesforce/sf-plugins-core';
import { api } from '../../../api/client.js';
import { Instance, ItemList } from '../../../api/types.js';
import { controlOrgFlag } from '../../../flags/control-org.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'prodly.list.instance');

export type ProdlyListInstanceResult = ItemList<Instance>;

export default class ProdlyListInstance extends SfCommand<ProdlyListInstanceResult> {
  public static readonly summary = messages.getMessage('summary');
  public static readonly description = messages.getMessage('description');
  public static readonly examples = messages.getMessages('examples');
  public static readonly aliases = ['prodly:list:instances'];

  public static readonly flags = {
    'control-org': controlOrgFlag,
  };

  public async run(): Promise<ProdlyListInstanceResult> {
    const { flags } = await this.parse(ProdlyListInstance);

    const instances = await api.request<ItemList<Instance>>({
      org: flags['control-org'],
      method: 'GET',
      path: '/instances',
    });

    this.table({
      data: instances.items,
      columns: [
        { key: 'id', name: 'ID' },
        { key: 'name', name: 'Name' },
        { key: 'orgId', name: 'Org ID' },
        { key: 'type', name: 'Type' },
        { key: 'url', name: 'URL' },
        { key: 'connectionId', name: 'Connection ID' },
        { key: 'isControl', name: 'Control' },
      ],
    });
    return instances;
  }
}
