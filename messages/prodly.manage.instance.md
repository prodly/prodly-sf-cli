# summary

Manage a Salesforce org in a Prodly account.

# description

Starts a job that adds the org given by --target-org to the managed instances of the control org's Prodly account, and prints its job ID. Run "prodly get job" to follow the job and "prodly list instance" to find the new instance's ID.

With --connection-id, Prodly manages the org through that existing connection. Without it, the command sends the org's ID, instance URL, username and type, and Prodly creates a connection named after --label that signs in as that username; the command never sends the org's access token.

Prodly signs in to the org through the Prodly Deployment connected app, so the app must be approved in the org first: an admin pre-authorizes it, or someone signs in to the org once through Prodly. A connection given by --connection-id that already works needs nothing more.

To link the new instance to a version control branch, run "prodly link branch" once the job has finished.

# flags.target-org.summary

Username or alias of the org to manage.

# flags.label.summary

Name of the managed instance in Prodly, unique in the account (up to 80 characters).

# flags.connection-id.summary

Record ID of an existing Prodly connection to the org.

# examples

- Manage the org with the alias my-uat-sandbox as "UAT", using the control org with the alias my-control-org:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --target-org my-uat-sandbox --label UAT

- Manage the org through an existing connection:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --target-org my-uat-sandbox --label UAT --connection-id a085g00000CoNnEAAV

# info.JobStarted

Managing the org started. Job ID: %s

# info.FollowJob

Run "sf prodly get job --control-org %s --job-id %s" to follow it, then "sf prodly list instance --control-org %s" to find the new instance's ID.
