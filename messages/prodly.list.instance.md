# summary

List the managed instances of a Prodly account.

# description

Prints the managed instances of the control org's Prodly account as a table. Use it to find the instance ID that other commands take with --instance-id. With --json the command returns the list as { items: [...] }.

# examples

- List the managed instances of the Prodly account, using the control org with the alias my-control-org:

  <%= config.bin %> <%= command.id %> --control-org my-control-org

- List the managed instances as JSON:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --json
