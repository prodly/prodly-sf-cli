import { Interfaces } from '@oclif/core';
import { ConfigAggregator, Messages, Org, OrgConfigProperties, SfError } from '@salesforce/core';
import { Flags } from '@salesforce/sf-plugins-core';

Messages.importMessagesDirectoryFromMetaUrl(import.meta.url);
const prodlyMessages = Messages.loadMessages('prodlysfcli', 'prodly');

const getDefaultControlOrg = async (): Promise<string | undefined> => {
  const config = await ConfigAggregator.create();
  const aliasOrUsername = config.getInfo(OrgConfigProperties.TARGET_DEV_HUB)?.value;
  return typeof aliasOrUsername === 'string' && aliasOrUsername.length > 0 ? aliasOrUsername : undefined;
};

/**
 * The Prodly control org.
 *
 * Keeps the `--target-dev-hub` / `-v` flag and its `target-dev-hub` config default,
 * but accepts any authorized org: the control org does not have to be a Dev Hub.
 * `--control-org` is an alias for the same flag.
 *
 * @param summary help text to use instead of the default, for a command with extra requirements
 */
export const controlOrgFlag = (
  summary = prodlyMessages.getMessage('controlOrgFlagSummary')
): Interfaces.OptionFlag<Org> =>
  Flags.requiredOrg({
    char: 'v',
    aliases: ['control-org'],
    summary,
    default: async () => {
      const aliasOrUsername = await getDefaultControlOrg();
      if (!aliasOrUsername) {
        throw new SfError(prodlyMessages.getMessage('errorNoDefaultControlOrg'), 'NoDefaultDevHubError');
      }
      return Org.create({ aliasOrUsername });
    },
    defaultHelp: async () => getDefaultControlOrg(),
  });
