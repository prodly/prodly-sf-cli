# summary

Get a change type of a Prodly account.

# description

Prints the change type given by --change-type-id: its environment type, the managed instance it takes metadata and data from, the packages, scratch org features, metadata filter, data set and deployment plan it uses, and how many days its scratch orgs last. With --json the command returns every field of the change type.

# flags.change-type-id.summary

ID of the change type. Run "prodly list change-type" to find it.

# examples

- Get a change type, using the control org with the alias my-control-org:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --change-type-id a1h5g000000ChTyAAK
