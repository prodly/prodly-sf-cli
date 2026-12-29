# summary

Deploy data, metadata or both from a version control branch to a managed instance.

# description

Starts a checkout job in Prodly and prints its job ID and a link to its deployment result. The checkout deploys a data set or a deployment plan, metadata components, or both, from the branch to the managed instance. Run "prodly list instance" to find the instance ID, and "prodly get job" to follow the job, or use --wait to wait for the metadata deployment.

The managed instance must belong to the Prodly account of the control org.

# flags.instance-id.summary

ID of the managed instance to deploy to.

# flags.name.summary

Name of the deployment.

# flags.branch.summary

Version control branch to deploy from; defaults to the managed instance's branch.

# flags.notes.summary

Notes for the deployment.

# flags.validation.summary

Run the deployment as a validation, which checks the data set and metadata without changing the managed instance.

# flags.validation.description

Prodly can't validate a deployment plan, so --validation can't be used with --deployment-plan-id: validate the metadata or a data set instead.

To deploy the validated metadata later without running the Apex tests again, start another checkout with the same components and the validation's ID in --validation-id.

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

# flags.data-folder-id.summary

ID of the branch folder to read data from. Run "prodly list branch-folder" to find it.

# flags.metadata.summary

Metadata component to deploy, in the form Type:Name.

# flags.metadata.description

Give the metadata type and the component's full name, such as ApexClass:MyClass or CustomObject:Invoice__c. Repeat the flag for each component.

# flags.manifest.summary

Manifest file (package.xml) that lists the metadata components to deploy.

# flags.manifest.description

Use it instead of --metadata, for example with the package.xml that sfdx-git-delta writes. Every component must be listed by name; a wildcard (*) member isn't accepted. When the manifest files list no components and no data set or deployment plan is given, the command starts no checkout, prints "Nothing to deploy" and exits with code 0.

# flags.metadata-to-delete.summary

Metadata component to delete from the org, in the form Type:Name.

# flags.metadata-to-delete.description

Uses the same form as --metadata; repeat the flag for each component. Components already missing from the org are skipped. The metadata destructive changes setting must be enabled in Prodly.

# flags.pre-destructive-changes.summary

Manifest file (destructiveChangesPre.xml or destructiveChanges.xml) that lists the metadata components to delete before the deployment.

# flags.pre-destructive-changes.description

Use it instead of --metadata-to-delete. The components are deleted before the other components are deployed. Components already missing from the org are skipped. The metadata destructive changes setting must be enabled in Prodly. Unlike "sf project deploy start", this flag can't be used with --post-destructive-changes: a checkout deletes its components either before or after the deployment, not both.

# flags.post-destructive-changes.summary

Manifest file (destructiveChanges.xml) that lists the metadata components to delete after the deployment.

# flags.post-destructive-changes.description

Use it instead of --metadata-to-delete, for example with the destructiveChanges.xml that sfdx-git-delta writes. The components are deleted after the other components are deployed. Components already missing from the org are skipped. The metadata destructive changes setting must be enabled in Prodly. Can't be used with --pre-destructive-changes.

# flags.destructive-changes-order.summary

Delete the components before (Pre) or after (Post) deploying the other components; defaults to Pre.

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

# flags.metadata-folder-id.summary

ID of the branch folder to read metadata from. Run "prodly list branch-folder" to find it.

# flags.validation-id.summary

Salesforce ID (0Af...) of a finished validation whose metadata to deploy without running the Apex tests again.

# flags.validation-id.description

Deploys the metadata that an earlier checkout with --validation checked, without running the Apex tests again (Salesforce quick deploy). The validation prints the ID when you run it with --wait. Otherwise, find it with "prodly get job --json", in metadata.validationId. Pass the same --metadata and --metadata-to-delete components as in the validation: Salesforce deploys what was validated, and Prodly records the components you pass with the deployment. The deployment fails if Salesforce refuses the ID, for example because it was already used or the validation is older than 10 days, unless you also give --fallback-to-standard-deployment.

# flags.fallback-to-standard-deployment.summary

Deploy the components with their tests when Salesforce refuses the --validation-id.

# flags.fallback-to-standard-deployment.description

When Salesforce refuses the validation ID, for example because it was already used or the validation is older than 10 days, Prodly deploys the components as a standard deployment and runs the tests given by --test-level and --tests. Without this flag, the deployment fails.

# flags.wait.summary

Wait for the metadata deployment or validation to finish, and fail unless it succeeds.

# flags.wait.description

Checks the job every 30 seconds and prints each change of status. The command exits with code 0 when the metadata result is Success, and otherwise with a non-zero code and Prodly's error, so that a pipeline step fails with the deployment. A validation prints its validation ID, for --validation-id in the deployment that follows.

There's no time limit: set one in your pipeline, such as timeout-minutes in GitHub Actions. If the job can't be read 20 times in a row, at least 10 minutes, the command fails; the deployment itself continues in Prodly. Only the metadata part is waited for: a checkout with data and metadata returns when the metadata is done, and a data-only checkout returns right away.

# examples

- Deploy a data set from the managed instance's branch, using the control org with the alias my-control-org:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name "Sprint 12 config" --data-set-id a0B5g00000AbCdEEAZ

- Deploy a deployment plan from a named branch:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name "Release 12" --deployment-plan-id a0C5g00000XyZaBEAZ --branch release/12

- Deploy a data set with a query filter, and deactivate events during the deployment:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name "EMEA accounts" --data-set-id a0B5g00000AbCdEEAZ --filter "Region__c = 'EMEA'" --deactivate-events

- Deploy two Apex classes and run their test class:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name "Pricing service" --metadata ApexClass:PricingService --metadata ApexClass:PricingRules --test-level RunSpecifiedTests --tests PricingServiceTest

- Delete an Apex class from the org after deploying any other components:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name "Remove old classes" --metadata-to-delete ApexClass:OldClass --destructive-changes-order Post

- Deploy an Apex class that an earlier validation checked, without running its tests again; if Salesforce refuses the validation ID, deploy the class with its test class instead:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name "Pricing service" --metadata ApexClass:PricingService --validation-id 0Af5g00000AbCdECAZ --fallback-to-standard-deployment --test-level RunSpecifiedTests --tests PricingServiceTest

- Deploy the metadata changes that sfdx-git-delta wrote to the changes folder, deleting removed components after the deployment:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name "Pull request 128" --manifest changes/package/package.xml --post-destructive-changes changes/destructiveChanges/destructiveChanges.xml --test-level RunLocalTests

- Validate the same changes in a pull request check, waiting for the result:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name "Pull request 128 check" --manifest changes/package/package.xml --post-destructive-changes changes/destructiveChanges/destructiveChanges.xml --test-level RunLocalTests --validation --wait

# info.CheckoutStarted

Checkout started. Job ID: %s

# info.NothingToDeploy

Nothing to deploy. The manifest files list no components, and no data set or deployment plan was given.

# info.DeploymentResult

Deployment result ID: %s

# info.DeploymentResultUrl

See it in Prodly: %s

# info.ResultLinkLookFailed

Couldn't look up the deployment result, but the checkout goes on. Run "prodly get job --control-org <control-org> --job-id %s" to find it later. The error: %s

# info.NoResultLinkYet

Prodly hasn't created the deployment result yet. Run "prodly get job --control-org <control-org> --job-id %s" to find it later.

# info.NoMetadataToWaitFor

Not waiting: --wait waits for metadata, and this checkout deploys only data.

# info.Waiting

Waiting for the metadata to finish. Checking every %s seconds.

# info.LookFailed

Couldn't read the job, trying again: %s

# info.Status

Job %s, metadata %s.

# info.NotStartedYet

not started yet

# info.DeploymentSucceeded

The metadata deployment succeeded.

# info.ValidationSucceeded

The metadata validation succeeded.

# info.ValidationId

Validation ID: %s

# error.DeploymentFailed

The metadata deployment finished with the result %s.

# error.ValidationFailed

The metadata validation finished with the result %s.

# error.OutcomeUnknown

The job ended with the status %s, but Prodly has no metadata result for it, so the outcome is unknown.

# error.Metadata.actions.url

- See the deployment result in Prodly: %s

# error.Metadata.actions.job

- Run "prodly get job --control-org <control-org> --job-id %s" for the job's details.

# error.WaitFailed

Stopped waiting after %s failed attempts in a row to read the job: %s

# error.WaitFailed.actions

- The checkout may still be running. Run "prodly get job --control-org <control-org> --job-id %s" to check it.
