# summary

Deploy data, metadata or both from one managed instance to another.

# description

Starts a deployment job in Prodly and prints its job ID and a link to its deployment result. The deployment moves a data set or a deployment plan, metadata components, or both, from the source managed instance to the target managed instance. Run "prodly list instance" to find the instance IDs, and "prodly get job" to follow the job, or use --wait to wait for the metadata deployment.

Both managed instances must belong to the Prodly account of the control org. Prodly deletes metadata only on a checkout: to delete components, use "prodly checkout".

# flags.source-instance-id.summary

ID of the managed instance to deploy from.

# flags.target-instance-id.summary

ID of the managed instance to deploy to.

# flags.name.summary

Name of the deployment.

# flags.notes.summary

Notes for the deployment.

# flags.validation.summary

Run the deployment as a validation, which checks the data set and metadata without changing the target managed instance.

# flags.validation.description

Prodly can't validate a deployment plan, so --validation can't be used with --deployment-plan-id: validate the metadata or a data set instead.

# flags.deactivate-events.summary

Deactivate all events while the data set or deployment plan is deployed.

# flags.deactivate-events.description

Needs --data-set-id or --deployment-plan-id: Prodly deactivates events only while it deploys data, not metadata.

# flags.data-set-id.summary

Record ID of the data set to deploy.

# flags.deployment-plan-id.summary

Record ID of the deployment plan to deploy.

# flags.deployment-plan-id.description

Prodly can't validate a deployment plan, so this flag can't be used with --validation.

# flags.filter.summary

Query filter that replaces the data set's own filter, sort order and record limit; an empty value removes all three.

# flags.metadata.summary

Metadata component to deploy, in the form Type:Name.

# flags.metadata.description

Give the metadata type and the component's full name, such as ApexClass:MyClass or CustomObject:Invoice__c. Repeat the flag for each component.

# flags.manifest.summary

Manifest file (package.xml) that lists the metadata components to deploy.

# flags.manifest.description

Use it instead of --metadata, for example with the package.xml that sfdx-git-delta writes. Every component must be listed by name; a wildcard (*) member isn't accepted. When the manifest lists no components and no data set or deployment plan is given, the command starts no deployment, prints "Nothing to deploy" and exits with code 0.

# flags.test-level.summary

Deployment Apex testing level.

# flags.test-level.description

When not given, Salesforce runs no tests, except for deployments of Apex classes or triggers to production, where it runs the local tests. Local tests are the tests that don't come from a managed package.

# flags.tests.summary

Apex test class to run when --test-level is RunSpecifiedTests.

# flags.metadata-rollback-on-failure.summary

Roll back all metadata changes if any component fails to deploy.

# flags.metadata-rollback-on-failure.description

On by default. Use --no-metadata-rollback-on-failure to keep the components that deployed. This works in sandboxes and scratch orgs only; deployments to production always roll back.

# flags.wait.summary

Wait for the metadata deployment or validation to finish, and fail unless it succeeds.

# flags.wait.description

Checks the job every 30 seconds and prints each change of status. The command exits with code 0 when the metadata result is Success, and otherwise with a non-zero code and Prodly's error, so that a pipeline step fails with the deployment.

There's no time limit: set one in your pipeline, such as timeout-minutes in GitHub Actions. If the job can't be read 20 times in a row, at least 10 minutes, the command fails; the deployment itself continues in Prodly. Only the metadata part is waited for: a deployment with data and metadata returns when the metadata is done, and a data-only deployment returns right away.

# examples

- Deploy a data set from one managed instance to another, using the control org with the alias my-control-org:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --source-instance-id 3c8f2a71-6d4e-4b9a-9f15-2e7d0c4a8b13 --target-instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name "Sprint 12 config" --data-set-id a0B5g00000AbCdEEAZ

- Deploy a deployment plan, and deactivate events during the deployment:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --source-instance-id 3c8f2a71-6d4e-4b9a-9f15-2e7d0c4a8b13 --target-instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name "Release 12" --deployment-plan-id a0C5g00000XyZaBEAZ --deactivate-events

- Validate two Apex classes with their test class, waiting for the result:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --source-instance-id 3c8f2a71-6d4e-4b9a-9f15-2e7d0c4a8b13 --target-instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name "Pricing service check" --metadata ApexClass:PricingService --metadata ApexClass:PricingRules --test-level RunSpecifiedTests --tests PricingServiceTest --validation --wait

- Deploy the components of a manifest file and wait for the result:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --source-instance-id 3c8f2a71-6d4e-4b9a-9f15-2e7d0c4a8b13 --target-instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name "Release 12 metadata" --manifest manifest/package.xml --test-level RunLocalTests --wait

# info.JobStarted

Deployment started. Job ID: %s

# info.NothingToDeploy

Nothing to deploy. The manifest lists no components, and no data set or deployment plan was given.

# info.ResultLinkLookFailed

Couldn't look up the deployment result, but the deployment goes on. Run "prodly get job --control-org <control-org> --job-id %s" to find it later. The error: %s

# info.NoMetadataToWaitFor

Not waiting: --wait waits for metadata, and this deployment moves only data.

# error.WaitFailed.actions

- The deployment may still be running. Run "prodly get job --control-org <control-org> --job-id %s" to check it.
