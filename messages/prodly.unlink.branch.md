# summary

Unlink a managed instance from its version control branch.

# description

Removes the link between the managed instance given by --instance-id and its version control branch in the control org's Prodly account. The branch itself stays in the repository.

# flags.instance-id.summary

ID of the managed instance to unlink. Run "prodly list instance" to find it.

# examples

- Unlink an instance from its branch, using the control org with the alias my-control-org:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217

# info.Unlinked

Instance %s is no longer linked to a branch.
