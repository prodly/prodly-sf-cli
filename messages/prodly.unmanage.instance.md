# summary

Stop managing an instance in a Prodly account.

# description

Removes the managed instance given by --instance-id from the control org's Prodly account. This can't be undone: Prodly also deletes the instance's record mappings. The connection to the org stays.

The command asks you to type the instance ID to confirm. --no-prompt skips the question; it's required with --json and wherever the command can't ask, such as in a CI job.

# flags.instance-id.summary

ID of the managed instance to stop managing. Run "prodly list instance" to find it.

# flags.no-prompt.summary

Don't ask for confirmation.

# examples

- Unmanage an instance after typing its ID to confirm, using the control org with the alias my-control-org:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217

- Unmanage an instance without a question, as in a CI job:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --no-prompt

# prompt.Confirm

Unmanaging instance %s can't be undone: Prodly also deletes its record mappings. Type the instance ID to confirm:

# info.Unmanaged

Instance %s is no longer managed.

# info.NotConfirmed

Not unmanaged: what you typed doesn't match the instance ID.

# error.ConfirmationNeeded

Unmanaging needs a confirmation, which the command can't ask for with --json or without a terminal. Give --no-prompt to unmanage without one.

# error.ConfirmationNeeded.actions

- Run the command again with --no-prompt: "prodly unmanage instance --control-org <control-org> --instance-id %s --no-prompt".
