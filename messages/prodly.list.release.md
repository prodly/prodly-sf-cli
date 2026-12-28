# summary

List the releases of a Prodly account.

# description

Prints the releases of the control org's Prodly account as a table. Use it to find the release ID that "prodly deploy release" takes with --release-id. With --json the command returns the list as { items: [...] }, with each release's description.

# examples

- List the releases of the Prodly account, using the control org with the alias my-control-org:

  <%= config.bin %> <%= command.id %> --control-org my-control-org

- List the releases as JSON:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --json
