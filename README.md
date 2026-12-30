# prodlysfcli

[![NPM](https://img.shields.io/npm/v/prodlysfcli.svg?label=prodlysfcli)](https://www.npmjs.com/package/prodlysfcli) [![Downloads/week](https://img.shields.io/npm/dw/prodlysfcli.svg)](https://npmjs.org/package/prodlysfcli)

## Install

```bash
sf plugins install prodlysfcli@x.y.z
```

## Issues

Please report any issues at https://github.com/prodly/prodly-sf-cli/issues

### Build

To build the plugin locally, make sure to have Node.js 22 or later installed and run the following commands:

```bash
# Clone the repository
git clone https://github.com/prodly/prodly-sf-cli.git

# Install the dependencies and compile
npm install && npm run build
```

```bash
# Run using local run file.
./bin/run.js prodly list instance --control-org <control-org-alias>
```

There should be no differences when running via the Salesforce CLI or using the local run file. However, it can be useful to link the plugin to do some additional testing or run your commands from anywhere on your machine.

```bash
# Link your plugin to the sf cli
sf plugins link .
# To verify
sf plugins
```

## Commands

<!-- commands -->

- [`sf prodly checkin`](#sf-prodly-checkin)
- [`sf prodly checkout`](#sf-prodly-checkout)
- [`sf prodly create scratch-org`](#sf-prodly-create-scratch-org)
- [`sf prodly deploy`](#sf-prodly-deploy)
- [`sf prodly deploy release`](#sf-prodly-deploy-release)
- [`sf prodly get change-type`](#sf-prodly-get-change-type)
- [`sf prodly get job`](#sf-prodly-get-job)
- [`sf prodly link branch`](#sf-prodly-link-branch)
- [`sf prodly list branch-folder`](#sf-prodly-list-branch-folder)
- [`sf prodly list change-type`](#sf-prodly-list-change-type)
- [`sf prodly list instance`](#sf-prodly-list-instance)
- [`sf prodly list release`](#sf-prodly-list-release)
- [`sf prodly manage instance`](#sf-prodly-manage-instance)
- [`sf prodly unlink branch`](#sf-prodly-unlink-branch)
- [`sf prodly unmanage instance`](#sf-prodly-unmanage-instance)

## `sf prodly checkin`

Commit data, metadata or both from a managed instance to a version control branch.

```
USAGE
  $ sf prodly checkin -c <value> -i <value> --commit-message <value> [--json] [--flags-dir <value>] [-b <value>] [-z
    <value>] [-q <value> [--data-set-id <value> | -p <value>]] [--data-folder-id <value>] [-m <value>... | -x <value>]
    [--metadata-folder-id <value>]

FLAGS
  -b, --branch=<value>          Version control branch to commit to; defaults to the managed instance's branch.
  -c, --control-org=<value>     (required) Username or alias of the Prodly control org.
  -i, --instance-id=<value>     (required) ID of the managed instance to commit from.
  -z, --notes=<value>           Notes for the check-in.
      --commit-message=<value>  (required) Message of the commit.

METADATA FLAGS
  -m, --metadata=<value>...         Metadata component to check in, in the form Type:Name.
  -x, --manifest=<value>            Manifest file (package.xml) that lists the metadata components to check in.
      --metadata-folder-id=<value>  ID of the branch folder to write metadata to. Run "prodly list branch-folder" to
                                    find it.

DATA FLAGS
  -p, --deployment-plan-id=<value>  Record ID of the deployment plan to check in.
  -q, --filter=<value>              Query filter that replaces the data set's own filter, sort order and record limit;
                                    an empty value removes all three.
      --data-folder-id=<value>      ID of the branch folder to write data to. Run "prodly list branch-folder" to find
                                    it.
      --data-set-id=<value>         Record ID of the data set to check in.

GLOBAL FLAGS
  --flags-dir=<value>  Import flag values from a directory.
  --json               Format output as json.

DESCRIPTION
  Commit data, metadata or both from a managed instance to a version control branch.

  Starts a check-in job in Prodly and prints its job ID and a link to its deployment result. The check-in commits a data
  set or a deployment plan, metadata components, or both, from the managed instance to the branch. Run "prodly list
  instance" to find the instance ID, and "prodly get job" to follow the job.

  The managed instance must belong to the Prodly account of the control org.

EXAMPLES
  Commit a data set to the managed instance's branch, using the control org with the alias my-control-org:

    $ sf prodly checkin --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 \
      --commit-message "Sprint 12 config" --data-set-id a0B5g00000AbCdEEAZ

  Commit two Apex classes to a named branch:

    $ sf prodly checkin --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 \
      --commit-message "Pricing service" --branch feature/pricing --metadata ApexClass:PricingService --metadata \
      ApexClass:PricingRules

  Commit the components of a manifest file to a chosen metadata folder:

    $ sf prodly checkin --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 \
      --commit-message "Release 12 metadata" --manifest manifest/package.xml --metadata-folder-id a3d5g00000BbBbBAAA

FLAG DESCRIPTIONS
  -m, --metadata=<value>...  Metadata component to check in, in the form Type:Name.

    Give the metadata type and the component's full name, such as ApexClass:MyClass or CustomObject:Invoice__c. Repeat
    the flag for each component.

  -x, --manifest=<value>  Manifest file (package.xml) that lists the metadata components to check in.

    Use it instead of --metadata. Every component must be listed by name; a wildcard (*) member isn't accepted. When the
    manifest lists no components and no data set or deployment plan is given, the command starts no check-in, prints
    "Nothing to check in" and exits with code 0.
```

_See code: [src/commands/prodly/checkin.ts](https://github.com/prodly/prodly-sf-cli/blob/v2.1.0/src/commands/prodly/checkin.ts)_

## `sf prodly checkout`

Deploy data, metadata or both from a version control branch to a managed instance.

```
USAGE
  $ sf prodly checkout -c <value> -i <value> -n <value> [--json] [--flags-dir <value>] [-b <value>] [-z <value>] [-e]
    [-q <value> [--data-set-id <value> | ]] [--data-folder-id <value>] [-m <value>... | -x <value>]
    [--destructive-changes-order Pre|Post [-d <value>... | --pre-destructive-changes <value> |
    --post-destructive-changes <value>]] [-t <value>... -l NoTestRun|RunLocalTests|RunAllTestsInOrg|RunSpecifiedTests]
    [--metadata-rollback-on-failure] [--metadata-folder-id <value>] [--fallback-to-standard-deployment [--validation-id
    <value> | [--validation | -p <value>]]] [-w]

FLAGS
  -b, --branch=<value>       Version control branch to deploy from; defaults to the managed instance's branch.
  -c, --control-org=<value>  (required) Username or alias of the Prodly control org.
  -i, --instance-id=<value>  (required) ID of the managed instance to deploy to.
  -n, --name=<value>         (required) Name of the deployment.
  -w, --wait                 Wait for the metadata deployment or validation to finish, and fail unless it succeeds.
  -z, --notes=<value>        Notes for the deployment.
      --validation           Run the deployment as a validation, which checks the data set and metadata without changing
                             the managed instance.

METADATA FLAGS
  -d, --metadata-to-delete=<value>...       Metadata component to delete from the org, in the form Type:Name.
  -l, --test-level=<option>                 Deployment Apex testing level.
                                            <options: NoTestRun|RunLocalTests|RunAllTestsInOrg|RunSpecifiedTests>
  -m, --metadata=<value>...                 Metadata component to deploy, in the form Type:Name.
  -t, --tests=<value>...                    Apex test class to run when --test-level is RunSpecifiedTests.
  -x, --manifest=<value>                    Manifest file (package.xml) that lists the metadata components to deploy.
      --destructive-changes-order=<option>  Delete the components before (Pre) or after (Post) deploying the other
                                            components; defaults to Pre.
                                            <options: Pre|Post>
      --fallback-to-standard-deployment     Deploy the components with their tests when Salesforce refuses the
                                            --validation-id.
      --metadata-folder-id=<value>          ID of the branch folder to read metadata from. Run "prodly list
                                            branch-folder" to find it.
      --[no-]metadata-rollback-on-failure   Roll back all metadata changes if any component fails to deploy.
      --post-destructive-changes=<value>    Manifest file (destructiveChanges.xml) that lists the metadata components to
                                            delete after the deployment.
      --pre-destructive-changes=<value>     Manifest file (destructiveChangesPre.xml or destructiveChanges.xml) that
                                            lists the metadata components to delete before the deployment.
      --validation-id=<value>               Salesforce ID (0Af...) of a finished validation whose metadata to deploy
                                            without running the Apex tests again.

DATA FLAGS
  -e, --deactivate-events           Deactivate all events while the data set or deployment plan is deployed.
  -p, --deployment-plan-id=<value>  Record ID of the deployment plan to deploy.
  -q, --filter=<value>              Query filter that replaces the data set's own filter, sort order and record limit;
                                    an empty value removes all three.
      --data-folder-id=<value>      ID of the branch folder to read data from. Run "prodly list branch-folder" to find
                                    it.
      --data-set-id=<value>         Record ID of the data set to deploy.

GLOBAL FLAGS
  --flags-dir=<value>  Import flag values from a directory.
  --json               Format output as json.

DESCRIPTION
  Deploy data, metadata or both from a version control branch to a managed instance.

  Starts a checkout job in Prodly and prints its job ID and a link to its deployment result. The checkout deploys a data
  set or a deployment plan, metadata components, or both, from the branch to the managed instance. Run "prodly list
  instance" to find the instance ID, and "prodly get job" to follow the job, or use --wait to wait for the metadata
  deployment.

  The managed instance must belong to the Prodly account of the control org.

EXAMPLES
  Deploy a data set from the managed instance's branch, using the control org with the alias my-control-org:

    $ sf prodly checkout --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name \
      "Sprint 12 config" --data-set-id a0B5g00000AbCdEEAZ

  Deploy a deployment plan from a named branch:

    $ sf prodly checkout --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name \
      "Release 12" --deployment-plan-id a0C5g00000XyZaBEAZ --branch release/12

  Deploy a data set with a query filter, and deactivate events during the deployment:

    $ sf prodly checkout --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name \
      "EMEA accounts" --data-set-id a0B5g00000AbCdEEAZ --filter "Region__c = 'EMEA'" --deactivate-events

  Deploy two Apex classes and run their test class:

    $ sf prodly checkout --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name \
      "Pricing service" --metadata ApexClass:PricingService --metadata ApexClass:PricingRules --test-level \
      RunSpecifiedTests --tests PricingServiceTest

  Delete an Apex class from the org after deploying any other components:

    $ sf prodly checkout --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name \
      "Remove old classes" --metadata-to-delete ApexClass:OldClass --destructive-changes-order Post

  Deploy an Apex class that an earlier validation checked, without running its tests again; if Salesforce refuses the
  validation ID, deploy the class with its test class instead:

    $ sf prodly checkout --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name \
      "Pricing service" --metadata ApexClass:PricingService --validation-id 0Af5g00000AbCdECAZ \
      --fallback-to-standard-deployment --test-level RunSpecifiedTests --tests PricingServiceTest

  Deploy the metadata changes that sfdx-git-delta wrote to the changes folder, deleting removed components after the
  deployment:

    $ sf prodly checkout --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name \
      "Pull request 128" --manifest changes/package/package.xml --post-destructive-changes \
      changes/destructiveChanges/destructiveChanges.xml --test-level RunLocalTests

  Validate the same changes in a pull request check, waiting for the result:

    $ sf prodly checkout --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name \
      "Pull request 128 check" --manifest changes/package/package.xml --post-destructive-changes \
      changes/destructiveChanges/destructiveChanges.xml --test-level RunLocalTests --validation --wait

FLAG DESCRIPTIONS
  -d, --metadata-to-delete=<value>...  Metadata component to delete from the org, in the form Type:Name.

    Uses the same form as --metadata; repeat the flag for each component. Components already missing from the org are
    skipped. The metadata destructive changes setting must be enabled in Prodly.

  -e, --deactivate-events  Deactivate all events while the data set or deployment plan is deployed.

    Needs --data-set-id or --deployment-plan-id: Prodly deactivates events only while it deploys data, not metadata.

  -l, --test-level=NoTestRun|RunLocalTests|RunAllTestsInOrg|RunSpecifiedTests  Deployment Apex testing level.

    When not given, Salesforce runs no tests, except for deployments of Apex classes or triggers to production, where it
    runs the local tests. Local tests are the tests that don't come from a managed package.

  -m, --metadata=<value>...  Metadata component to deploy, in the form Type:Name.

    Give the metadata type and the component's full name, such as ApexClass:MyClass or CustomObject:Invoice__c. Repeat
    the flag for each component.

  -p, --deployment-plan-id=<value>  Record ID of the deployment plan to deploy.

    Prodly can't validate a deployment plan, so this flag can't be used with --validation.

  -w, --wait  Wait for the metadata deployment or validation to finish, and fail unless it succeeds.

    Checks the job every 30 seconds and prints each change of status. The command exits with code 0 when the metadata
    result is Success, and otherwise with a non-zero code and Prodly's error, so that a pipeline step fails with the
    deployment. A validation prints its validation ID, for --validation-id in the deployment that follows.

    There's no time limit: set one in your pipeline, such as timeout-minutes in GitHub Actions. If the job can't be read
    20 times in a row, at least 10 minutes, the command fails; the deployment itself continues in Prodly. Only the metadata
    part is waited for: a checkout with data and metadata returns when the metadata is done, and a data-only checkout
    returns right away.

  -x, --manifest=<value>  Manifest file (package.xml) that lists the metadata components to deploy.

    Use it instead of --metadata, for example with the package.xml that sfdx-git-delta writes. Every component must be
    listed by name; a wildcard (*) member isn't accepted. When the manifest files list no components and no data set or
    deployment plan is given, the command starts no checkout, prints "Nothing to deploy" and exits with code 0.

  --fallback-to-standard-deployment  Deploy the components with their tests when Salesforce refuses the --validation-id.

    When Salesforce refuses the validation ID, for example because it was already used or the validation is older than
    10 days, Prodly deploys the components as a standard deployment and runs the tests given by --test-level and
    --tests. Without this flag, the deployment fails.

  --[no-]metadata-rollback-on-failure  Roll back all metadata changes if any component fails to deploy.

    On by default. Use --no-metadata-rollback-on-failure to keep the components that deployed. This works in sandboxes
    and scratch orgs only; deployments to production always roll back.

  --post-destructive-changes=<value>

    Manifest file (destructiveChanges.xml) that lists the metadata components to delete after the deployment.

    Use it instead of --metadata-to-delete, for example with the destructiveChanges.xml that sfdx-git-delta writes. The
    components are deleted after the other components are deployed. Components already missing from the org are skipped.
    The metadata destructive changes setting must be enabled in Prodly. Can't be used with --pre-destructive-changes.

  --pre-destructive-changes=<value>

    Manifest file (destructiveChangesPre.xml or destructiveChanges.xml) that lists the metadata components to delete
    before the deployment.

    Use it instead of --metadata-to-delete. The components are deleted before the other components are deployed.
    Components already missing from the org are skipped. The metadata destructive changes setting must be enabled in
    Prodly. Unlike "sf project deploy start", this flag can't be used with --post-destructive-changes: a checkout
    deletes its components either before or after the deployment, not both.

  --validation

    Run the deployment as a validation, which checks the data set and metadata without changing the managed instance.

    Prodly can't validate a deployment plan, so --validation can't be used with --deployment-plan-id: validate the
    metadata or a data set instead.

    To deploy the validated metadata later without running the Apex tests again, start another checkout with the same
    components and the validation's ID in --validation-id.

  --validation-id=<value>

    Salesforce ID (0Af...) of a finished validation whose metadata to deploy without running the Apex tests again.

    Deploys the metadata that an earlier checkout with --validation checked, without running the Apex tests again
    (Salesforce quick deploy). The validation prints the ID when you run it with --wait. Otherwise, find it with "prodly
    get job --json", in metadata.validationId. Pass the same --metadata and --metadata-to-delete components as in the
    validation: Salesforce deploys what was validated, and Prodly records the components you pass with the deployment.
    The deployment fails if Salesforce refuses the ID, for example because it was already used or the validation is
    older than 10 days, unless you also give --fallback-to-standard-deployment.
```

_See code: [src/commands/prodly/checkout.ts](https://github.com/prodly/prodly-sf-cli/blob/v2.1.0/src/commands/prodly/checkout.ts)_

## `sf prodly create scratch-org`

Create a scratch org from a change type.

```
USAGE
  $ sf prodly create scratch-org -c <value> --change-type-id <value> -n <value> --admin-email <value> [--json] [--flags-dir
    <value>]

FLAGS
  -c, --control-org=<value>     (required) Username or alias of the Prodly control org.
  -n, --name=<value>            (required) Name of the new scratch org.
      --admin-email=<value>     (required) Email address of the new scratch org's admin user. Salesforce chooses the
                                username.
      --change-type-id=<value>  (required) ID of the change type to create the scratch org from. Run "prodly list
                                change-type" to find it.

GLOBAL FLAGS
  --flags-dir=<value>  Import flag values from a directory.
  --json               Format output as json.

DESCRIPTION
  Create a scratch org from a change type.

  Starts a job that creates a scratch org from the change type given by --change-type-id, and prints its job ID. Run
  "prodly list change-type" to find the change type ID, and "prodly get job" to follow the job: once it has finished, it
  prints the scratch org's username and URL.

EXAMPLES
  Create a scratch org from a change type, using the control org with the alias my-control-org:

    $ sf prodly create scratch-org --control-org my-control-org --change-type-id a1h5g000000ChTyAAK --name "Pricing \
      feature" --admin-email pricing-admin@example.com
```

_See code: [src/commands/prodly/create/scratch-org.ts](https://github.com/prodly/prodly-sf-cli/blob/v2.1.0/src/commands/prodly/create/scratch-org.ts)_

## `sf prodly deploy`

Deploy data, metadata or both from one managed instance to another.

```
USAGE
  $ sf prodly deploy -c <value> --source-instance-id <value> --target-instance-id <value> -n <value> [--json]
    [--flags-dir <value>] [-z <value>] [--validation | -p <value>] [-e] [-q <value> [--data-set-id <value> | ]] [-m
    <value>... | -x <value>] [-t <value>... -l NoTestRun|RunLocalTests|RunAllTestsInOrg|RunSpecifiedTests]
    [--metadata-rollback-on-failure] [-w]

FLAGS
  -c, --control-org=<value>         (required) Username or alias of the Prodly control org.
  -n, --name=<value>                (required) Name of the deployment.
  -w, --wait                        Wait for the metadata deployment or validation to finish, and fail unless it
                                    succeeds.
  -z, --notes=<value>               Notes for the deployment.
      --source-instance-id=<value>  (required) ID of the managed instance to deploy from.
      --target-instance-id=<value>  (required) ID of the managed instance to deploy to.
      --validation                  Run the deployment as a validation, which checks the data set and metadata without
                                    changing the target managed instance.

DATA FLAGS
  -e, --deactivate-events           Deactivate all events while the data set or deployment plan is deployed.
  -p, --deployment-plan-id=<value>  Record ID of the deployment plan to deploy.
  -q, --filter=<value>              Query filter that replaces the data set's own filter, sort order and record limit;
                                    an empty value removes all three.
      --data-set-id=<value>         Record ID of the data set to deploy.

METADATA FLAGS
  -l, --test-level=<option>                Deployment Apex testing level.
                                           <options: NoTestRun|RunLocalTests|RunAllTestsInOrg|RunSpecifiedTests>
  -m, --metadata=<value>...                Metadata component to deploy, in the form Type:Name.
  -t, --tests=<value>...                   Apex test class to run when --test-level is RunSpecifiedTests.
  -x, --manifest=<value>                   Manifest file (package.xml) that lists the metadata components to deploy.
      --[no-]metadata-rollback-on-failure  Roll back all metadata changes if any component fails to deploy.

GLOBAL FLAGS
  --flags-dir=<value>  Import flag values from a directory.
  --json               Format output as json.

DESCRIPTION
  Deploy data, metadata or both from one managed instance to another.

  Starts a deployment job in Prodly and prints its job ID and a link to its deployment result. The deployment moves a
  data set or a deployment plan, metadata components, or both, from the source managed instance to the target managed
  instance. Run "prodly list instance" to find the instance IDs, and "prodly get job" to follow the job, or use --wait
  to wait for the metadata deployment.

  Both managed instances must belong to the Prodly account of the control org. Prodly deletes metadata only on a
  checkout: to delete components, use "prodly checkout".

EXAMPLES
  Deploy a data set from one managed instance to another, using the control org with the alias my-control-org:

    $ sf prodly deploy --control-org my-control-org --source-instance-id 3c8f2a71-6d4e-4b9a-9f15-2e7d0c4a8b13 \
      --target-instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name "Sprint 12 config" --data-set-id \
      a0B5g00000AbCdEEAZ

  Deploy a deployment plan, and deactivate events during the deployment:

    $ sf prodly deploy --control-org my-control-org --source-instance-id 3c8f2a71-6d4e-4b9a-9f15-2e7d0c4a8b13 \
      --target-instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name "Release 12" --deployment-plan-id \
      a0C5g00000XyZaBEAZ --deactivate-events

  Validate two Apex classes with their test class, waiting for the result:

    $ sf prodly deploy --control-org my-control-org --source-instance-id 3c8f2a71-6d4e-4b9a-9f15-2e7d0c4a8b13 \
      --target-instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name "Pricing service check" --metadata \
      ApexClass:PricingService --metadata ApexClass:PricingRules --test-level RunSpecifiedTests --tests \
      PricingServiceTest --validation --wait

  Deploy the components of a manifest file and wait for the result:

    $ sf prodly deploy --control-org my-control-org --source-instance-id 3c8f2a71-6d4e-4b9a-9f15-2e7d0c4a8b13 \
      --target-instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --name "Release 12 metadata" --manifest \
      manifest/package.xml --test-level RunLocalTests --wait

FLAG DESCRIPTIONS
  -e, --deactivate-events  Deactivate all events while the data set or deployment plan is deployed.

    Needs --data-set-id or --deployment-plan-id: Prodly deactivates events only while it deploys data, not metadata.

  -l, --test-level=NoTestRun|RunLocalTests|RunAllTestsInOrg|RunSpecifiedTests  Deployment Apex testing level.

    When not given, Salesforce runs no tests, except for deployments of Apex classes or triggers to production, where it
    runs the local tests. Local tests are the tests that don't come from a managed package.

  -m, --metadata=<value>...  Metadata component to deploy, in the form Type:Name.

    Give the metadata type and the component's full name, such as ApexClass:MyClass or CustomObject:Invoice__c. Repeat
    the flag for each component.

  -p, --deployment-plan-id=<value>  Record ID of the deployment plan to deploy.

    Prodly can't validate a deployment plan, so this flag can't be used with --validation.

  -w, --wait  Wait for the metadata deployment or validation to finish, and fail unless it succeeds.

    Checks the job every 30 seconds and prints each change of status. The command exits with code 0 when the metadata
    result is Success, and otherwise with a non-zero code and Prodly's error, so that a pipeline step fails with the
    deployment.

    There's no time limit: set one in your pipeline, such as timeout-minutes in GitHub Actions. If the job can't be read
    20 times in a row, at least 10 minutes, the command fails; the deployment itself continues in Prodly. Only the
    metadata part is waited for: a deployment with data and metadata returns when the metadata is done, and a data-only
    deployment returns right away.

  -x, --manifest=<value>  Manifest file (package.xml) that lists the metadata components to deploy.

    Use it instead of --metadata, for example with the package.xml that sfdx-git-delta writes. Every component must be
    listed by name; a wildcard (*) member isn't accepted. When the manifest lists no components and no data set or
    deployment plan is given, the command starts no deployment, prints "Nothing to deploy" and exits with code 0.

  --[no-]metadata-rollback-on-failure  Roll back all metadata changes if any component fails to deploy.

    On by default. Use --no-metadata-rollback-on-failure to keep the components that deployed. This works in sandboxes
    and scratch orgs only; deployments to production always roll back.

  --validation

    Run the deployment as a validation, which checks the data set and metadata without changing the target managed
    instance.

    Prodly can't validate a deployment plan, so --validation can't be used with --deployment-plan-id: validate the
    metadata or a data set instead.
```

_See code: [src/commands/prodly/deploy.ts](https://github.com/prodly/prodly-sf-cli/blob/v2.1.0/src/commands/prodly/deploy.ts)_

## `sf prodly deploy release`

Deploy a release to a managed instance.

```
USAGE
  $ sf prodly deploy release -c <value> -r <value> -i <value> [--json] [--flags-dir <value>] [--validation | -e]

FLAGS
  -c, --control-org=<value>  (required) Username or alias of the Prodly control org.
  -e, --deactivate-events    Deactivate all events while the release is deployed.
  -i, --instance-id=<value>  (required) ID of the managed instance to deploy the release to. Run "prodly list instance"
                             to find it.
  -r, --release-id=<value>   (required) ID of the release to deploy. Run "prodly list release" to find it.
      --validation           Run the release deployment as a validation.

GLOBAL FLAGS
  --flags-dir=<value>  Import flag values from a directory.
  --json               Format output as json.

DESCRIPTION
  Deploy a release to a managed instance.

  Starts the deployment of the release given by --release-id to the managed instance given by --instance-id, and prints
  the ID of the release deployment. Run "prodly list release" to find the release ID and "prodly list instance" to find
  the instance ID.

  The command doesn't wait for the deployment, and "prodly get job" can't follow it: the ID it prints is not a job ID.

EXAMPLES
  Deploy a release to an instance, using the control org with the alias my-control-org:

    $ sf prodly deploy release --control-org my-control-org --release-id a5H5g000000RelEAAS --instance-id \
      f50616b6-57b1-4941-802f-ee0e2506f217

  Validate the release deployment:

    $ sf prodly deploy release --control-org my-control-org --release-id a5H5g000000RelEAAS --instance-id \
      f50616b6-57b1-4941-802f-ee0e2506f217 --validation

  Deploy the release with all events deactivated:

    $ sf prodly deploy release --control-org my-control-org --release-id a5H5g000000RelEAAS --instance-id \
      f50616b6-57b1-4941-802f-ee0e2506f217 --deactivate-events

FLAG DESCRIPTIONS
  -e, --deactivate-events  Deactivate all events while the release is deployed.

    Can't be used with --validation.

  --validation  Run the release deployment as a validation.

    Can't be used with --deactivate-events.
```

_See code: [src/commands/prodly/deploy/release.ts](https://github.com/prodly/prodly-sf-cli/blob/v2.1.0/src/commands/prodly/deploy/release.ts)_

## `sf prodly get change-type`

Get a change type of a Prodly account.

```
USAGE
  $ sf prodly get change-type -c <value> --change-type-id <value> [--json] [--flags-dir <value>]

FLAGS
  -c, --control-org=<value>     (required) Username or alias of the Prodly control org.
      --change-type-id=<value>  (required) ID of the change type. Run "prodly list change-type" to find it.

GLOBAL FLAGS
  --flags-dir=<value>  Import flag values from a directory.
  --json               Format output as json.

DESCRIPTION
  Get a change type of a Prodly account.

  Prints the change type given by --change-type-id: its environment type, the managed instance it takes metadata and
  data from, the packages, scratch org features, metadata filter, data set and deployment plan it uses, and how many
  days its scratch orgs last. With --json the command returns every field of the change type.

EXAMPLES
  Get a change type, using the control org with the alias my-control-org:

    $ sf prodly get change-type --control-org my-control-org --change-type-id a1h5g000000ChTyAAK
```

_See code: [src/commands/prodly/get/change-type.ts](https://github.com/prodly/prodly-sf-cli/blob/v2.1.0/src/commands/prodly/get/change-type.ts)_

## `sf prodly get job`

Get the status of a Prodly job.

```
USAGE
  $ sf prodly get job -c <value> -i <value> [--json] [--flags-dir <value>]

FLAGS
  -c, --control-org=<value>  (required) Username or alias of the Prodly control org.
  -i, --job-id=<value>       (required) ID of the job.

GLOBAL FLAGS
  --flags-dir=<value>  Import flag values from a directory.
  --json               Format output as json.

DESCRIPTION
  Get the status of a Prodly job.

  Prints the job's status, its error when it has one, the username and URL of the scratch org a "prodly create
  scratch-org" job created, the IDs of its Deployment and Deployment Result records once Prodly has created them, the
  status and result of the whole deployment, and the Apex tests that failed in its metadata deployment or validation.
  The status is usually QUEUED, STARTED, COMPLETED, ABORTED or STOPPED, and the last three are end states; Prodly can
  add other statuses later. A COMPLETED job isn't necessarily successful, and its data may still be deploying: the
  deployment result tells whether the whole deployment, metadata and data, has finished and how it ended. With --json
  the command returns the whole job.

  Job IDs come from the commands that start a job, such as "prodly checkout".

EXAMPLES
  Get the status of a job, using the control org with the alias my-control-org:

    $ sf prodly get job --control-org my-control-org --job-id 7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f

  Get the whole job as JSON:

    $ sf prodly get job --control-org my-control-org --job-id 7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f --json
```

_See code: [src/commands/prodly/get/job.ts](https://github.com/prodly/prodly-sf-cli/blob/v2.1.0/src/commands/prodly/get/job.ts)_

## `sf prodly link branch`

Link a managed instance to a version control branch.

```
USAGE
  $ sf prodly link branch -c <value> -i <value> -s <value> [--json] [--flags-dir <value>] [--new-branch <value>]

FLAGS
  -c, --control-org=<value>    (required) Username or alias of the Prodly control org.
  -i, --instance-id=<value>    (required) ID of the managed instance to link. Run "prodly list instance" to find it.
  -s, --source-branch=<value>  (required) Branch to link the instance to, or with --new-branch, the branch to create the
                               new branch from.
      --new-branch=<value>     Name of a new branch to create from --source-branch and link the instance to.

GLOBAL FLAGS
  --flags-dir=<value>  Import flag values from a directory.
  --json               Format output as json.

DESCRIPTION
  Link a managed instance to a version control branch.

  Starts a job that links the managed instance given by --instance-id to a branch of the Prodly account's version
  control repository, and prints its job ID. Run "prodly get job" to follow the job.

  Without --new-branch, the instance is linked to --source-branch. With --new-branch, Prodly creates that branch from
  --source-branch and links the instance to it. To change the branch of an instance, unlink the current one first with
  "prodly unlink branch". If --source-branch doesn't exist, the job ends as ABORTED.

EXAMPLES
  Link an instance to the branch uat, using the control org with the alias my-control-org:

    $ sf prodly link branch --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 \
      --source-branch uat

  Create the branch feature/pricing from main and link an instance to it:

    $ sf prodly link branch --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 \
      --source-branch main --new-branch feature/pricing
```

_See code: [src/commands/prodly/link/branch.ts](https://github.com/prodly/prodly-sf-cli/blob/v2.1.0/src/commands/prodly/link/branch.ts)_

## `sf prodly list branch-folder`

List the branch folders of a Prodly account.

```
USAGE
  $ sf prodly list branch-folder -c <value> [--json] [--flags-dir <value>]

FLAGS
  -c, --control-org=<value>  (required) Username or alias of the Prodly control org.

GLOBAL FLAGS
  --flags-dir=<value>  Import flag values from a directory.
  --json               Format output as json.

DESCRIPTION
  List the branch folders of a Prodly account.

  Prints the version control branch folders of the control org's Prodly account as a table. Use it to find the folder ID
  that "prodly checkout" takes with --metadata-folder-id or --data-folder-id. A checkout without those flags uses the
  default folder of each type. With --json the command returns the list as { items: [...] }.

ALIASES
  $ sf prodly list branch-folders

EXAMPLES
  List the branch folders of the Prodly account, using the control org with the alias my-control-org:

    $ sf prodly list branch-folder --control-org my-control-org

  List the branch folders as JSON:

    $ sf prodly list branch-folder --control-org my-control-org --json
```

_See code: [src/commands/prodly/list/branch-folder.ts](https://github.com/prodly/prodly-sf-cli/blob/v2.1.0/src/commands/prodly/list/branch-folder.ts)_

## `sf prodly list change-type`

List the change types of a Prodly account.

```
USAGE
  $ sf prodly list change-type -c <value> [--json] [--flags-dir <value>]

FLAGS
  -c, --control-org=<value>  (required) Username or alias of the Prodly control org.

GLOBAL FLAGS
  --flags-dir=<value>  Import flag values from a directory.
  --json               Format output as json.

DESCRIPTION
  List the change types of a Prodly account.

  Prints the change types of the control org's Prodly account as a table. Use it to find the change type ID that "prodly
  get change-type" and "prodly create scratch-org" take with --change-type-id. Run "prodly get change-type" to see
  everything a change type sets up. With --json the command returns the list as { items: [...] }, with every field of
  each change type.

ALIASES
  $ sf prodly list change-types

EXAMPLES
  List the change types of the Prodly account, using the control org with the alias my-control-org:

    $ sf prodly list change-type --control-org my-control-org

  List the change types as JSON:

    $ sf prodly list change-type --control-org my-control-org --json
```

_See code: [src/commands/prodly/list/change-type.ts](https://github.com/prodly/prodly-sf-cli/blob/v2.1.0/src/commands/prodly/list/change-type.ts)_

## `sf prodly list instance`

List the managed instances of a Prodly account.

```
USAGE
  $ sf prodly list instance -c <value> [--json] [--flags-dir <value>]

FLAGS
  -c, --control-org=<value>  (required) Username or alias of the Prodly control org.

GLOBAL FLAGS
  --flags-dir=<value>  Import flag values from a directory.
  --json               Format output as json.

DESCRIPTION
  List the managed instances of a Prodly account.

  Prints the managed instances of the control org's Prodly account as a table. Use it to find the instance ID that other
  commands take with --instance-id. With --json the command returns the list as { items: [...] }.

ALIASES
  $ sf prodly list instances

EXAMPLES
  List the managed instances of the Prodly account, using the control org with the alias my-control-org:

    $ sf prodly list instance --control-org my-control-org

  List the managed instances as JSON:

    $ sf prodly list instance --control-org my-control-org --json
```

_See code: [src/commands/prodly/list/instance.ts](https://github.com/prodly/prodly-sf-cli/blob/v2.1.0/src/commands/prodly/list/instance.ts)_

## `sf prodly list release`

List the releases of a Prodly account.

```
USAGE
  $ sf prodly list release -c <value> [--json] [--flags-dir <value>]

FLAGS
  -c, --control-org=<value>  (required) Username or alias of the Prodly control org.

GLOBAL FLAGS
  --flags-dir=<value>  Import flag values from a directory.
  --json               Format output as json.

DESCRIPTION
  List the releases of a Prodly account.

  Prints the releases of the control org's Prodly account as a table. Use it to find the release ID that "prodly deploy
  release" takes with --release-id. With --json the command returns the list as { items: [...] }, with each release's
  description.

ALIASES
  $ sf prodly list releases

EXAMPLES
  List the releases of the Prodly account, using the control org with the alias my-control-org:

    $ sf prodly list release --control-org my-control-org

  List the releases as JSON:

    $ sf prodly list release --control-org my-control-org --json
```

_See code: [src/commands/prodly/list/release.ts](https://github.com/prodly/prodly-sf-cli/blob/v2.1.0/src/commands/prodly/list/release.ts)_

## `sf prodly manage instance`

Manage a Salesforce org in a Prodly account.

```
USAGE
  $ sf prodly manage instance -c <value> -o <value> --label <value> [--json] [--flags-dir <value>] [--connection-id
    <value>]

FLAGS
  -c, --control-org=<value>    (required) Username or alias of the Prodly control org.
  -o, --target-org=<value>     (required) Username or alias of the org to manage.
      --connection-id=<value>  Record ID of an existing Prodly connection to the org.
      --label=<value>          (required) Name of the managed instance in Prodly, unique in the account (up to 80
                               characters).

GLOBAL FLAGS
  --flags-dir=<value>  Import flag values from a directory.
  --json               Format output as json.

DESCRIPTION
  Manage a Salesforce org in a Prodly account.

  Starts a job that adds the org given by --target-org to the managed instances of the control org's Prodly account, and
  prints its job ID. Run "prodly get job" to follow the job and "prodly list instance" to find the new instance's ID.

  With --connection-id, Prodly manages the org through that existing connection. Without it, the command sends the org's
  ID, instance URL, username and type, and Prodly creates a connection named after --label that signs in as that
  username; the command never sends the org's access token.

  Prodly signs in to the org through the Prodly Deployment connected app, so the app must be approved in the org first:
  an admin pre-authorizes it, or someone signs in to the org once through Prodly. A connection given by --connection-id
  that already works needs nothing more.

  To link the new instance to a version control branch, run "prodly link branch" once the job has finished.

EXAMPLES
  Manage the org with the alias my-uat-sandbox as "UAT", using the control org with the alias my-control-org:

    $ sf prodly manage instance --control-org my-control-org --target-org my-uat-sandbox --label UAT

  Manage the org through an existing connection:

    $ sf prodly manage instance --control-org my-control-org --target-org my-uat-sandbox --label UAT --connection-id \
      a085g00000CoNnEAAV
```

_See code: [src/commands/prodly/manage/instance.ts](https://github.com/prodly/prodly-sf-cli/blob/v2.1.0/src/commands/prodly/manage/instance.ts)_

## `sf prodly unlink branch`

Unlink a managed instance from its version control branch.

```
USAGE
  $ sf prodly unlink branch -c <value> -i <value> [--json] [--flags-dir <value>]

FLAGS
  -c, --control-org=<value>  (required) Username or alias of the Prodly control org.
  -i, --instance-id=<value>  (required) ID of the managed instance to unlink. Run "prodly list instance" to find it.

GLOBAL FLAGS
  --flags-dir=<value>  Import flag values from a directory.
  --json               Format output as json.

DESCRIPTION
  Unlink a managed instance from its version control branch.

  Removes the link between the managed instance given by --instance-id and its version control branch in the control
  org's Prodly account. The branch itself stays in the repository.

EXAMPLES
  Unlink an instance from its branch, using the control org with the alias my-control-org:

    $ sf prodly unlink branch --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217
```

_See code: [src/commands/prodly/unlink/branch.ts](https://github.com/prodly/prodly-sf-cli/blob/v2.1.0/src/commands/prodly/unlink/branch.ts)_

## `sf prodly unmanage instance`

Stop managing an instance in a Prodly account.

```
USAGE
  $ sf prodly unmanage instance -c <value> -i <value> [--json] [--flags-dir <value>] [--no-prompt]

FLAGS
  -c, --control-org=<value>  (required) Username or alias of the Prodly control org.
  -i, --instance-id=<value>  (required) ID of the managed instance to stop managing. Run "prodly list instance" to find
                             it.
      --no-prompt            Don't ask for confirmation.

GLOBAL FLAGS
  --flags-dir=<value>  Import flag values from a directory.
  --json               Format output as json.

DESCRIPTION
  Stop managing an instance in a Prodly account.

  Removes the managed instance given by --instance-id from the control org's Prodly account. This can't be undone:
  Prodly also deletes the instance's record mappings. The connection to the org stays.

  The command asks you to type the instance ID to confirm. --no-prompt skips the question; it's required with --json and
  wherever the command can't ask, such as in a CI job.

EXAMPLES
  Unmanage an instance after typing its ID to confirm, using the control org with the alias my-control-org:

    $ sf prodly unmanage instance --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217

  Unmanage an instance without a question, as in a CI job:

    $ sf prodly unmanage instance --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 \
      --no-prompt
```

_See code: [src/commands/prodly/unmanage/instance.ts](https://github.com/prodly/prodly-sf-cli/blob/v2.1.0/src/commands/prodly/unmanage/instance.ts)_

<!-- commandsstop -->

<!-- debugging-your-plugin -->

# Debugging your plugin

We recommend using the Visual Studio Code (VS Code) IDE for your plugin development. Included in the `.vscode` directory of this plugin is a `launch.json` config file, which allows you to attach a debugger to the node process when running your commands.

To debug the `prodly list instance` command:

1. Start the inspector

Call your command using the `bin/run.js` script, set the `NODE_OPTIONS` environment variable to `--inspect-brk` when starting the debugger:

```sh-session
$ NODE_OPTIONS=--inspect-brk bin/run.js prodly list instance --control-org my-control-org
```

2. Set some breakpoints in your command code
3. Click on the Run and Debug icon in the Activity Bar on the side of VS Code to open up the Debug view.
4. In the upper left hand corner of VS Code, verify that the "Attach" launch configuration has been chosen.
5. Hit the green play button to the left of the "Attach" launch configuration window. The debugger should now be suspended on the first line of the program.
6. Hit the blue play button at the top middle of VS Code (this play button will be to the right of the play button that you clicked in step #5).
   <br><img src=".images/vscodeScreenshot.png" width="600" height="343"><br>
   Congrats, you are debugging!
