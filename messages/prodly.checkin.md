# summary

Commit data, metadata or both from a managed instance to a version control branch.

# description

Starts a check-in job in Prodly and prints its job ID and a link to its deployment result. The check-in commits a data set or a deployment plan, metadata components, or both, from the managed instance to the branch. Run "prodly list instance" to find the instance ID, and "prodly get job" to follow the job.

The managed instance must belong to the Prodly account of the control org.

# flags.instance-id.summary

ID of the managed instance to commit from.

# flags.commit-message.summary

Message of the commit.

# flags.branch.summary

Version control branch to commit to; defaults to the managed instance's branch.

# flags.notes.summary

Notes for the check-in.

# flags.data-set-id.summary

Record ID of the data set to check in.

# flags.deployment-plan-id.summary

Record ID of the deployment plan to check in.

# flags.filter.summary

Query filter that replaces the data set's own filter, sort order and record limit; an empty value removes all three.

# flags.data-folder-id.summary

ID of the branch folder to write data to. Run "prodly list branch-folder" to find it.

# flags.metadata.summary

Metadata component to check in, in the form Type:Name.

# flags.metadata.description

Give the metadata type and the component's full name, such as ApexClass:MyClass or CustomObject:Invoice__c. Repeat the flag for each component.

# flags.manifest.summary

Manifest file (package.xml) that lists the metadata components to check in.

# flags.manifest.description

Use it instead of --metadata. Every component must be listed by name; a wildcard (*) member isn't accepted. When the manifest lists no components and no data set or deployment plan is given, the command starts no check-in, prints "Nothing to check in" and exits with code 0.

# flags.metadata-folder-id.summary

ID of the branch folder to write metadata to. Run "prodly list branch-folder" to find it.

# examples

- Commit a data set to the managed instance's branch, using the control org with the alias my-control-org:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --commit-message "Sprint 12 config" --data-set-id a0B5g00000AbCdEEAZ

- Commit two Apex classes to a named branch:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --commit-message "Pricing service" --branch feature/pricing --metadata ApexClass:PricingService --metadata ApexClass:PricingRules

- Commit the components of a manifest file to a chosen metadata folder:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --commit-message "Release 12 metadata" --manifest manifest/package.xml --metadata-folder-id a3d5g00000BbBbBAAA

# info.JobStarted

Check-in started. Job ID: %s

# info.ResultLinkLookFailed

Couldn't look up the deployment result, but the check-in goes on. Run "prodly get job --control-org <control-org> --job-id %s" to find it later. The error: %s

# info.NothingToCheckIn

Nothing to check in. The manifest lists no components, and no data set or deployment plan was given.
