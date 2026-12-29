# summary

Create a scratch org from a change type.

# description

Starts a job that creates a scratch org from the change type given by --change-type-id, and prints its job ID. Run "prodly list change-type" to find the change type ID, and "prodly get job" to follow the job: once it has finished, it prints the scratch org's username and URL.

# flags.change-type-id.summary

ID of the change type to create the scratch org from. Run "prodly list change-type" to find it.

# flags.name.summary

Name of the new scratch org.

# flags.admin-email.summary

Email address of the new scratch org's admin user. Salesforce chooses the username.

# examples

- Create a scratch org from a change type, using the control org with the alias my-control-org:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --change-type-id a1h5g000000ChTyAAK --name "Pricing feature" --admin-email pricing-admin@example.com

# info.JobStarted

Creating the scratch org started. Job ID: %s

# info.FollowJob

Run "prodly get job --control-org <control-org> --job-id %s" to follow it.
