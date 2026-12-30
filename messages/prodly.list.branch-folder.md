# summary

List the branch folders of a Prodly account.

# description

Prints the version control branch folders of the control org's Prodly account as a table. Use it to find the folder ID that "prodly checkout" takes with --metadata-folder-id or --data-folder-id. A checkout without those flags uses the default folder of each type. With --json the command returns the list as { items: [...] }.

# examples

- List the branch folders of the Prodly account, using the control org with the alias my-control-org:

  <%= config.bin %> <%= command.id %> --control-org my-control-org

- List the branch folders as JSON:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --json
