import { Messages } from '@salesforce/core';
import { SfCommand } from '@salesforce/sf-plugins-core';
import { api } from '../../../api/client.js';
import { BranchFolder, ItemList } from '../../../api/types.js';
import { controlOrgFlag } from '../../../flags/control-org.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'prodly.list.branch-folder');

export type ProdlyListBranchFolderResult = ItemList<BranchFolder>;

export default class ProdlyListBranchFolder extends SfCommand<ProdlyListBranchFolderResult> {
  public static readonly summary = messages.getMessage('summary');
  public static readonly description = messages.getMessage('description');
  public static readonly examples = messages.getMessages('examples');
  public static readonly aliases = ['prodly:list:branch-folders'];

  public static readonly flags = {
    'control-org': controlOrgFlag,
  };

  public async run(): Promise<ProdlyListBranchFolderResult> {
    const { flags } = await this.parse(ProdlyListBranchFolder);

    const folders = await api.request<ItemList<BranchFolder>>({
      org: flags['control-org'],
      method: 'GET',
      path: '/branch-folders',
    });

    this.table({
      data: folders.items,
      columns: [
        { key: 'id', name: 'ID' },
        { key: 'path', name: 'Path' },
        { key: 'type', name: 'Type' },
        { key: 'isDefault', name: 'Default' },
      ],
    });
    return folders;
  }
}
