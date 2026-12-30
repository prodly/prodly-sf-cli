import { Messages } from '@salesforce/core';
import { SfCommand } from '@salesforce/sf-plugins-core';
import { api } from '../../../api/client.js';
import { ItemList, Release } from '../../../api/types.js';
import { controlOrgFlag } from '../../../flags/control-org.js';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const messages = Messages.loadMessages('prodlysfcli', 'prodly.list.release');

export type ProdlyListReleaseResult = ItemList<Release>;

export default class ProdlyListRelease extends SfCommand<ProdlyListReleaseResult> {
  public static readonly summary = messages.getMessage('summary');
  public static readonly description = messages.getMessage('description');
  public static readonly examples = messages.getMessages('examples');
  public static readonly aliases = ['prodly:list:releases'];

  public static readonly flags = {
    'control-org': controlOrgFlag,
  };

  public async run(): Promise<ProdlyListReleaseResult> {
    const { flags } = await this.parse(ProdlyListRelease);

    const releases = await api.request<ItemList<Release>>({
      org: flags['control-org'],
      method: 'GET',
      path: '/releases',
    });

    this.table({
      data: releases.items,
      columns: [
        { key: 'name', name: 'Name' },
        { key: 'id', name: 'ID' },
        { key: 'status', name: 'Status' },
        { key: 'createdAt', name: 'Created At' },
        { key: 'createdBy', name: 'Created By' },
      ],
    });
    return releases;
  }
}
