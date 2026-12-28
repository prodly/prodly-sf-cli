# summary

List the change types of a Prodly account.

# description

Prints the change types of the control org's Prodly account as a table. Use it to find the change type ID that "prodly get change-type" and "prodly create scratch-org" take with --change-type-id. Run "prodly get change-type" to see everything a change type sets up. With --json the command returns the list as { items: [...] }, with every field of each change type.

# examples

- List the change types of the Prodly account, using the control org with the alias my-control-org:

  <%= config.bin %> <%= command.id %> --control-org my-control-org

- List the change types as JSON:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --json
