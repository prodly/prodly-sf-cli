# Changelog

## [2.1.0] - Unreleased

`sf prodly deploy` and `sf prodly checkin` return on Prodly's public API, with the same conventions as the 2.0.0 commands. `prodly:manage` and `prodly:version` return as four commands that each do one thing, and `prodly:releases` and `prodly:change-types` as five. Every 1.x command now has a 2.x equivalent, except `prodly:manage --refresh`. Their 1.x command lines have to be updated; see "Migrating from 1.x" below.

### Added

- `sf prodly deploy` deploys a data set or a deployment plan, metadata components, or both, from the managed instance given by `--source-instance-id` to the one given by `--target-instance-id`. Both flags and `-n`/`--name` are required. It takes the same flags as `sf prodly checkout` for the notes, the data, the metadata, the tests, validation and events, including `-x`/`--manifest` and `-w`/`--wait`, with the same rules (`-e`/`--deactivate-events` only with `--data-set-id` or `--deployment-plan-id`), and like `sf prodly checkout` it prints the job ID and a link to the deployment result. It has no flags to delete metadata: Prodly deletes metadata only on a checkout. With `--json` it returns `{ "job": { "id", "status" }, "deploymentResultId", "deploymentResultUrl" }`, and `metadata` with `--wait`, as `sf prodly checkout` does.
- `sf prodly checkin` commits a data set or a deployment plan, metadata components, or both, from the managed instance given by `-i`/`--instance-id` to a branch, with the commit message given by `--commit-message`. Both flags are required. It takes `-b`/`--branch`, `-z`/`--notes`, `--data-set-id`, `-p`/`--deployment-plan-id`, `-q`/`--filter`, `--data-folder-id`, `--metadata-folder-id`, `-m`/`--metadata` and `-x`/`--manifest`, prints the job ID and the link to the check-in's deployment result in Prodly, and with `--json` returns `{ "job": { "id", "status" }, "deploymentResultId", "deploymentResultUrl" }`. It has no `--wait`.
- `sf prodly manage instance` starts a job that adds the org given by `-o`/`--target-org` to the control org's Prodly account under the name given by `--label`, and prints the job ID. With `--connection-id`, Prodly uses that existing connection. Without it, the command sends the org's ID, instance URL, username and type, and Prodly creates the connection; the org's access token is never sent. With `--json` it returns `{ "job": { "id", "status" } }`.
- `sf prodly unmanage instance` removes the managed instance given by `-i`/`--instance-id`. As in 1.x, it asks you to type the instance ID to confirm. `--no-prompt` skips the question; without it, the command fails instead of waiting with `--json` or when no terminal is attached. With `--json` it returns `{ "instanceId", "unmanaged" }`.
- `sf prodly link branch` starts a job that links the managed instance given by `-i`/`--instance-id` to `-s`/`--source-branch`, or with `--new-branch`, to a new branch created from `--source-branch`, and prints the job ID. With `--json` it returns `{ "job": { "id", "status" } }`.
- `sf prodly unlink branch` removes the link between the managed instance given by `-i`/`--instance-id` and its branch. With `--json` it returns `{ "instanceId" }`.
- `sf prodly list release` (alias `sf prodly list releases`) lists the releases of the control org's Prodly account with their name, ID, status, creation date and creator. With `--json` it returns `{ "items": [...] }`, with each release's description.
- `sf prodly deploy release` starts the deployment of the release given by `-r`/`--release-id` to the managed instance given by `-i`/`--instance-id`, both required, and prints the ID of the release deployment. It takes `--validation` or `-e`/`--deactivate-events`, not both. The ID isn't a job ID: `sf prodly get job` can't follow the release deployment, and the command has no `--wait`. With `--json` it returns `{ "id" }`.
- `sf prodly list change-type` (alias `sf prodly list change-types`) lists the change types of the control org's Prodly account with their name, ID, environment type, source instance and duration. With `--json` it returns `{ "items": [...] }`, with every field of each change type.
- `sf prodly get change-type` prints the change type given by `--change-type-id`: its environment type, source instance, packages, metadata filter, data set, deployment plan and duration. With `--json` it returns the change type.
- `sf prodly create scratch-org` starts a job that creates a scratch org from the change type given by `--change-type-id`, with the name given by `-n`/`--name` and the admin user's email address given by `--admin-email`, all required, and prints the job ID. Salesforce chooses the scratch org's username; once the job has finished, `sf prodly get job` prints it and the org's URL. With `--json` it returns `{ "job": { "id", "status" } }`.
- On `sf prodly deploy` and `sf prodly checkin`, a manifest that lists no components, with no data set or deployment plan, starts no job: the command prints "Nothing to deploy" or "Nothing to check in", exits with 0, and `.result.job` is null.

### Migrating from 1.x

`sf prodly deploy` no longer manages an org: both instances must already be managed, and `--source-instance-id` and `--target-instance-id` are required. 1.x took the control org as the source and the `--target-org` org as the destination when they were left out. `sf prodly checkin` requires `--instance-id`; 1.x took the instance of the `--target-org` org. Data sets and deployment plans are given by record ID only, and `--json` returns the job ID at `.result.job.id` instead of `.result.jobId`.

| 1.x                                                                            | 2.1.0                                                           |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| `-v`/`--target-dev-hub <control-org>`                                          | `-c`/`--control-org <control-org>`                              |
| `-o`/`--target-org`                                                            | Removed, except on `sf prodly manage instance`                  |
| deploy `-s`/`--source`                                                         | `--source-instance-id` (find it with `sf prodly list instance`) |
| deploy `-d`/`--destination`                                                    | `--target-instance-id` (find it with `sf prodly list instance`) |
| deploy `-b`/`--label`                                                          | Removed                                                         |
| deploy `-l`/`--simulation`                                                     | `--validation` (not with `--deployment-plan-id`)                |
| deploy `-e`/`--deactivate`                                                     | `-e`/`--deactivate-events` (only with a data set or plan)       |
| deploy `-r`/`--test-option`                                                    | `-l`/`--test-level`                                             |
| deploy `-a`/`--apex-test-classes A,B`                                          | `-t`/`--tests A --tests B`                                      |
| checkin `-i`/`--instance`                                                      | `-i`/`--instance-id`                                            |
| checkin `-c`/`--comment`                                                       | `--commit-message`                                              |
| checkin `-f`/`--data-folder`, `--metadata-folder`                              | `--data-folder-id`, `--metadata-folder-id`                      |
| `-t`/`--dataset`                                                               | `--data-set-id`                                                 |
| `-p`/`--plan`                                                                  | `-p`/`--deployment-plan-id`                                     |
| `-m`/`--metadata-quick-select-components '[{"type":"ApexClass","ids":["A"]}]'` | `-m`/`--metadata ApexClass:A`, repeated per component           |

`-n`/`--name`, `-b`/`--branch` on checkin, `-z`/`--notes`, `-q`/`--filter` and deploy's `--[no-]metadata-rollback-on-failure` (still true by default) are unchanged.

`prodly:manage` is split into one command per mode. Instances and connections are given by ID only. `sf prodly manage instance` and `sf prodly link branch` start a job and don't wait for it: follow it with `sf prodly get job`.

| 1.x                                           | 2.1.0                                                                      |
| --------------------------------------------- | -------------------------------------------------------------------------- |
| `prodly:manage -m -o <org> -b <label>`        | `sf prodly manage instance --target-org <org> --label <label>`             |
| `prodly:manage -m -n <connection name or ID>` | `sf prodly manage instance --connection-id <connection ID>`                |
| `prodly:manage -m -s`, `-c`/`--comment`       | `sf prodly link branch` once the instance is managed; the comment is gone  |
| `prodly:manage -x -i <instance>`              | `sf prodly unmanage instance --instance-id <instance>`                     |
| `prodly:manage -x -n <connection>`            | `sf prodly unmanage instance --instance-id` (find it with `list instance`) |
| `prodly:manage -r`                            | Removed                                                                    |

`prodly:version` is now `sf prodly link branch` and `sf prodly unlink branch`. Both require `-i`/`--instance-id`; 1.x took the instance of the `--target-org` org when it was left out.

| 1.x                                          | 2.1.0                                                                      |
| -------------------------------------------- | -------------------------------------------------------------------------- |
| `prodly:version -s <branch>`                 | `sf prodly link branch --source-branch <branch>`                           |
| `prodly:version -s <branch> -b <new branch>` | `sf prodly link branch --source-branch <branch> --new-branch <new branch>` |
| `prodly:version -x`                          | `sf prodly unlink branch`                                                  |
| `prodly:version -i <instance>`               | `-i`/`--instance-id <instance>`                                            |
| `prodly:version -o`/`--target-org`           | Removed                                                                    |

`prodly:releases` and `prodly:change-types` are split into one command per mode. Releases, instances and change types are given by ID only.

| 1.x                                                               | 2.1.0                                                                                                                                                       |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `prodly:releases -l`                                              | `sf prodly list release`                                                                                                                                    |
| `prodly:releases -d -r <release> -i <instance>`                   | `sf prodly deploy release --release-id <release> --instance-id <instance>`                                                                                  |
| `prodly:releases -n`/`--validation`                               | `--validation`                                                                                                                                              |
| `prodly:releases -a`/`--deactivate-all-events`                    | `-e`/`--deactivate-events` (not with `--validation`)                                                                                                        |
| `prodly:change-types -l`                                          | `sf prodly list change-type`                                                                                                                                |
| `prodly:change-types -l -t <change type>`                         | `sf prodly get change-type --change-type-id <change type>`                                                                                                  |
| `prodly:change-types -c -t <change type> -n <name> -u <username>` | `sf prodly create scratch-org --change-type-id <change type> --name <name> --admin-email <email>` (1.x already used `-u` as the admin user's email address) |

With `--json`, `sf prodly deploy release` returns the release deployment's ID at `.result.id` instead of `.result.jobId`, and `sf prodly create scratch-org` returns the job ID at `.result.job.id` instead of `.result.jobId`. `sf prodly list release` returns `.result.items[]` with `id`, `name`, `description`, `status`, `createdAt` and `createdBy` instead of the release records' Salesforce fields. `sf prodly list change-type` returns `.result.items[]` instead of a bare array, and both change type commands rename these fields:

| 1.x                        | 2.1.0                                                                                                |
| -------------------------- | ---------------------------------------------------------------------------------------------------- |
| `generatedEnvironmentType` | `environmentType`                                                                                    |
| `managedEnvironment`       | `source`, with `name`, `orgId`, `url`, `type` and `isControl`, and without the managed instance's ID |
| `dataset`                  | `dataSet`                                                                                            |
| `salesforcePackageIds`     | `packageIds`                                                                                         |

## [2.0.0] - Unreleased

2.0.0 is a breaking release. The commands now call Prodly's public API at `https://app-web.prodly.co` instead of the Prodly managed package's Apex REST endpoints, and they follow the Salesforce CLI's command and flag conventions. Scripts written for 1.x have to be updated; see "Migrating from 1.x" below. To keep using a removed command, stay on 1.8.0.

### Added

- `sf prodly list instance` (alias `sf prodly list instances`) lists the managed instances of the control org's Prodly account. It replaces `prodly:manage --list`.
- `sf prodly list branch-folder` (alias `sf prodly list branch-folders`) lists the branch folders of the control org's Prodly account, with the IDs that `sf prodly checkout` takes with `--metadata-folder-id` and `--data-folder-id`. It replaces `prodly:branch-folders --list`.
- `sf prodly checkout --validation-id <0Af…>` deploys the metadata of a finished validation without running the Apex tests again (Salesforce quick deploy). Pass the same components as in the validation; the validation prints the ID when you run it with `--wait`, and `sf prodly get job --json` returns it in `.result.metadata.validationId`. With `--fallback-to-standard-deployment`, the components are deployed normally with the tests from `--test-level` and `--tests` when Salesforce refuses the ID, for example because it was already used or the validation is older than 10 days; without it, the deployment fails. `--validation-id` can't be used with `--validation`.
- `sf prodly checkout --manifest <package.xml>` (`-x`) deploys the components of a manifest file, and `--post-destructive-changes <destructiveChanges.xml>` deletes the components of a destructive changes manifest after the deployment, as sfdx-git-delta writes them. When the files list no components and no data set or deployment plan is given, the command prints "Nothing to deploy", starts no checkout and exits with 0. Manifests with the wildcard `*` are refused. `--manifest` can't be used with `--metadata`, and `--post-destructive-changes` can't be used with `--metadata-to-delete` or `--destructive-changes-order`.
- `sf prodly checkout --pre-destructive-changes <destructiveChangesPre.xml>` deletes the components of a destructive changes manifest before the deployment. It follows the same rules as `--post-destructive-changes`. Unlike `sf project deploy start`, it can't be used together with `--post-destructive-changes`: a checkout deletes its components either before or after the deployment.
- `sf prodly checkout --wait` (`-w`) waits for the metadata deployment or validation to finish, printing each change of status, and exits with a non-zero code unless the result is `Success`, with Prodly's error and a link to the deployment result. When Apex tests failed, the error lists up to 10 of them as `Class.method: message` and says how many more failed. A validation prints its validation ID for `--validation-id`. Only the metadata part is waited for: a checkout with data and metadata returns when the metadata is done, and a data-only checkout returns right away. There's no time limit; set one in your pipeline. The command fails when it can't read the job 20 times in a row, at least 10 minutes.
- `sf prodly checkout` prints the ID of the job's Deployment Result record and a link to it in Prodly, once Prodly has created it, usually within about 10 seconds.
- `sf prodly get job` shows the IDs of the job's Deployment and Deployment Result records once Prodly has created them, lists the Apex tests that failed, and prints the status and result of the whole deployment, metadata and data, such as `Deployment result: Finished / Success`. Its `--json` output has a link to the Deployment Result and the result of a checkout's metadata part. A `COMPLETED` job isn't necessarily successful, and its data may still be deploying: `deploymentResult` tells whether the whole deployment has finished and how it ended, and `metadata.result` (`Success` when the metadata succeeded) holds the metadata outcome.
- API errors show Prodly's error code, the error's details and the request ID, for example `Error (NOT_FOUND): …` followed by `Request ID: …`. Give the request ID to Prodly support.

### Changed

- `prodly:jobs` is now `sf prodly get job` (also `sf prodly job get`), and `-j`/`--job` is now `-i`/`--job-id`.
- Every command now takes the Prodly control org with `-c`/`--control-org` instead of `-v`/`--target-dev-hub`. The control org no longer has to be a Dev Hub. The flag is required and has no default; it doesn't fall back to the `target-dev-hub` or `target-org` configuration variables.
- `sf prodly checkout` deploys to the managed instance given by `-i`/`--instance-id`, which is now required, as is `-n`/`--name`. It no longer takes the destination org with `-o`/`--target-org`.
- `sf prodly checkout` starts the job and returns without waiting for it, unless you pass `--wait`. Follow the job with `sf prodly get job`.
- `sf prodly checkout` refuses `--validation` together with `--deployment-plan-id`. Prodly can't validate deployment plans: with the validation flag, the plan's data was still deployed to the managed instance. Validate the metadata or a data set instead.
- `sf prodly checkout` takes `-e`/`--deactivate-events` only with `--data-set-id` or `--deployment-plan-id`. Prodly deactivates events only while it deploys data, so on a metadata-only checkout the flag deactivated nothing, though Prodly could still refuse the checkout because of it.
- `--json` output now matches the public API:
  - `sf prodly checkout` returns `{ "job": { "id", "status" }, "deploymentResultId", "deploymentResultUrl" }`, so the job ID is at `.result.job.id`. The deployment result fields are null when Prodly hadn't created the record yet, and `.result.job` is null when there was nothing to deploy. With `--wait`, `.result.metadata` holds the metadata result; when the command fails, the error's `data` holds `jobId`, `deploymentResultId`, `deploymentResultUrl` and `metadata`.
  - `sf prodly get job` returns the job itself: `.result.status`, `.result.error`, `.result.deploymentId`, `.result.deploymentResultId`, `.result.deploymentResultUrl`, and `.result.metadata` with `status`, `result`, `error`, `validationId`, `salesforceDeploymentId`, `testsFailed` and `failedTests` (up to 10 `{ className, methodName, message }`). `.result.deploymentResult` holds `status`, `result` and `error` of the whole deployment, or null until Prodly has a Deployment Result record. `metadata` is null for data-only checkouts and until Prodly has a record of the metadata deployment. The 1.x `currentStep` field is gone, and `metadata` has a new shape.
- A job's status is `QUEUED`, `STARTED`, `COMPLETED`, `ABORTED` or `STOPPED`, and the last three are end states. Prodly can add statuses later, so a script that waits for a job shouldn't assume that an unknown status means the job is still running.

### Removed

- `prodly:change-types`, `prodly:checkin`, `prodly:deploy`, `prodly:releases`, `prodly:version`, and `prodly:manage` with all its modes (manage, unmanage, refresh, list). They will return on the public API in later releases.

### Migrating from 1.x

| 1.x                                                                                         | 2.0.0                                                                |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `sf prodly:jobs -j <id> -v <control-org>`                                                   | `sf prodly get job --job-id <id> --control-org <control-org>`        |
| `sf prodly:manage --list -v <control-org>`                                                  | `sf prodly list instance --control-org <control-org>`                |
| `sf prodly:branch-folders -l -v <control-org>`                                              | `sf prodly list branch-folder --control-org <control-org>`           |
| `sf prodly:manage --list -p`/`--print`                                                      | `sf prodly list instance`, which always prints a table               |
| `--api-version`                                                                             | Removed                                                              |
| `-v`/`--target-dev-hub <control-org>`                                                       | `-c`/`--control-org <control-org>`                                   |
| checkout `-o`/`--target-org <destination>`                                                  | `-i`/`--instance-id <id>` (find it with `sf prodly list instance`)   |
| checkout `-i`/`--instance`                                                                  | `-i`/`--instance-id`                                                 |
| checkout `-t`/`--dataset`                                                                   | `--data-set-id`                                                      |
| checkout `-p`/`--plan`                                                                      | `-p`/`--deployment-plan-id`                                          |
| checkout `-f`/`--data-folder`                                                               | `--data-folder-id` (find it with `sf prodly list branch-folder`)     |
| checkout `--metadata-folder`                                                                | `--metadata-folder-id` (find it with `sf prodly list branch-folder`) |
| checkout `-e`/`--deactivate`                                                                | `-e`/`--deactivate-events` (only with a data set or plan)            |
| checkout `-l`/`--simulation`                                                                | `--validation` (not with `--deployment-plan-id`)                     |
| checkout `-m`/`--metadata-quick-select-components '[{"type":"ApexClass","ids":["A","B"]}]'` | `-m`/`--metadata ApexClass:A --metadata ApexClass:B`                 |
| checkout `-d`/`--metadata-quick-select-components-to-delete '<JSON>'`                       | `-d`/`--metadata-to-delete Type:Name`, repeated per component        |
| checkout `--destructive-changes-order pre` or `post`                                        | `--destructive-changes-order Pre` or `Post`                          |
| checkout `-r`/`--test-option`                                                               | `-l`/`--test-level`                                                  |
| checkout `-a`/`--apex-test-classes A,B`                                                     | `-t`/`--tests A --tests B`                                           |

`-b`/`--branch`, `-z`/`--notes`, `-q`/`--filter` and `--[no-]metadata-rollback-on-failure` (still true by default) are unchanged.

`sf prodly list instance --json` returns the instances at `.result.items[]` instead of `.result.instances[]`, and renames these fields:

| 1.x                  | 2.0.0       |
| -------------------- | ----------- |
| `instanceName`       | `name`      |
| `instanceUrl`        | `url`       |
| `platformInstanceId` | `orgId`     |
| `controlInstance`    | `isControl` |
| `instanceType`       | `type`      |

`id` and `connectionId` are unchanged. `name` and `url` now come from the instance itself instead of its connection record, so they're filled in even when the connection record has been deleted; 1.x showed them empty then.

`sf prodly list branch-folder --json` returns the folders at `.result.items[]` instead of a bare array at `.result[]`, and renames these fields:

| 1.x          | 2.0.0  |
| ------------ | ------ |
| `folderPath` | `path` |
| `folderType` | `type` |

`id` and `isDefault` are unchanged.

## [1.8.0] - 2026-10-20

### Added

- `prodly:checkout` now supports `--metadata-quick-select-components-to-delete` (`-d`) to delete metadata from the target org. It takes the same JSON format as `--metadata-quick-select-components`, and a checkout can delete metadata without a data set, deployment plan or components to deploy. Requires the metadata destructive changes setting to be enabled in Prodly.
- `prodly:checkout` now supports `--destructive-changes-order` (`pre` or `post`) to delete the components before or after deploying the others. Defaults to `pre`.
- `prodly:checkin` and `prodly:checkout` now support `--metadata-folder` to choose the repository's metadata folder by ID, like `--data-folder` does for data. `prodly:branch-folders -l` lists the folder IDs. Without it, the default metadata folder is used.
- `prodly:checkout` and `prodly:deploy` now support `--metadata-rollback-on-failure`. It defaults to true, as in the Prodly UI: if any metadata component fails to deploy, all metadata changes are rolled back. Use `--no-metadata-rollback-on-failure` to keep the components that deployed. This works only for sandboxes and scratch orgs; production deployments always roll back.

### Changed

- `prodly:checkout` `--test-option` (`-r`) and `--apex-test-classes` (`-a`) can now be used when only components to delete are given.

## [1.7.5] - 2026-10-02

### Changed

- Updated `@oclif/core` to v5.1.2
- Updated `@oclif/plugin-command-snapshot` to v6.0.2
- Updated `@salesforce/cli-plugins-testkit` to v5.3.67
- Updated `@salesforce/core` to v9.3.0
- Updated `@salesforce/dev-scripts` to v14.0.0
- Updated `@salesforce/sf-plugins-core` to v13.0.4
- Updated `eslint` to v10.11.0
- Updated `eslint-config-salesforce-typescript` to v7.0.0
- Updated `eslint-plugin-sf-plugin` to v3.0.1
- Updated `oclif` to v6.0.2
- Updated `typescript` to v6.0.3

## [1.7.4] - 2026-08-24

### Changed

- Node.js v22 or later is now required (`@salesforce/core` v9 and `@salesforce/sf-plugins-core` v13 dropped support for earlier versions)
- Updated `@oclif/core` to v4.14.0
- Updated `@oclif/plugin-command-snapshot` to v5.3.35
- Updated `@salesforce/cli-plugins-testkit` to v5.3.66
- Updated `@salesforce/core` to v9.1.5
- Updated `@salesforce/dev-scripts` to v13.0.2
- Updated `@salesforce/sf-plugins-core` to v13.0.3
- Updated `eslint-plugin-sf-plugin` to v3.0.0
- Updated `oclif` to v4.23.30
- Migrated linting to ESLint v10 flat config (`eslint.config.mjs` replaces `.eslintrc.cjs`)

## [1.7.2] - 2026-06-02

### Changed

- Updated `@oclif/core` to v4.11.4
- Updated `@salesforce/core` to v8.31.0
- Updated `@salesforce/sf-plugins-core` to v12.2.24
- Updated `@oclif/plugin-command-snapshot` to v5.3.23
- Updated `@salesforce/cli-plugins-testkit` to v5.3.58
- Updated `oclif` to v4.23.10

## [1.7.1] - 2026-05-11

### Changed

- Updated `@oclif/core` to v4.11.2
- Updated `@salesforce/core` to v8.29.1
- Updated `@salesforce/sf-plugins-core` to v12.2.16
- Updated `@oclif/plugin-command-snapshot` to v5.3.19
- Updated `@salesforce/cli-plugins-testkit` to v5.3.57

## [1.7.0] - 2026-05-08

### Added

- `prodly:checkout` now support `--simulation` (`-l`) flag.
- `prodly:deploy` and `prodly:checkout` now support `--test-option` (`-r`) and `apex-test-classes` (`-a`) flag.
- `prodly:checkout` now support `--metadata-quick-select-components` (`-m`) flag.

## [1.6.3] - 2026-04-29

### Changed

- Updated `@oclif/core` to v4.10.6
- Updated `@salesforce/core` to v8.28.4
- Updated `@salesforce/sf-plugins-core` to v12.2.10
- Updated `@oclif/plugin-command-snapshot` to v5.3.16
- Updated `@salesforce/cli-plugins-testkit` to v5.3.54
- Updated `oclif` to v4.23.0

## [1.6.2] - 2026-03-23

### Added

- `prodly:manage` now supports `--refresh` (`-r`) flag to refresh a managed instance's org ID after a sandbox refresh.

## [1.6.1] - 2025-12-09

### Changed

- Updated `@salesforce/core` to v8.24.0
- Updated `@salesforce/sf-plugins-core` to v12.2.6
- Updated `oclif` to v4.22.54

## [1.6.0] - 2025-12-03

### Added

- `prodly:deploy` and `prodly:checkin` now support `--metadata-quick-select-components` (`-m`) flag.

## [1.5.9] - 2025-11-19

### Changed

- Updated `@oclif/core` to v4.8.0
- Updated `@oclif/plugin-command-snapshot` to v5.3.8
- Updated `@salesforce/core` to v8.23.4
- Updated `@salesforce/sf-plugins-core` to v12.2.5
- Updated `oclif` to v4.22.47

## [1.5.8] - 2025-10-21

### Changed

- Updated `@oclif/core` to v4.6.0
- Updated `@oclif/plugin-command-snapshot` to v5.3.7
- Updated `oclif` to v4.22.32

## [1.5.7] - 2025-10-06

### Changed

- Updated `@oclif/core` to v4.5.4
- Updated `@oclif/plugin-command-snapshot` to v5.3.6
- Updated `@salesforce/core` to v8.23.2
- Updated `eslint-plugin-sf-plugin` to v1.20.33
- Updated `oclif` to v4.22.29
- Updated `typescript` to v5.9.3

## [1.5.6] - 2025-09-08

### Changed

- Updated `@salesforce/core` to v8.23.1
- Updated `@salesforce/dev-scripts` to v11.0.4
- Updated `@salesforce/sf-plugins-core` to v12.2.4
- Updated `eslint-plugin-sf-plugin` to v1.20.32
- Updated `oclif` to v4.22.18
- Updated `typescript` to v5.9.2
- Updated `@salesforce/cli-plugins-testkit` to v5.3.41

## [1.5.5] - 2025-07-14

### Changed

- Updated `@oclif/core` to v4.5.2
- Updated `@oclif/plugin-command-snapshot` to v5.3.5
- Updated `@salesforce/core` to v8.18.5
- Updated `eslint-plugin-sf-plugin` to v1.20.30
- Updated `oclif` to v4.22.5

## [1.5.4] - 2025-07-14

### Changed

- Updated `@oclif/core` to v4.5.0
- Updated `@oclif/plugin-command-snapshot` to v5.3.4
- Updated `@salesforce/core` to v8.18.1
- Updated `eslint-plugin-sf-plugin` to v1.20.27
- Updated `oclif` to v4.20.6

## [1.5.3] - 2025-06-30

### Changed

- Updated `@oclif/core` to v4.4.0
- Updated `@salesforce/core` to v8.15.0
- Updated `@salesforce/sf-plugins-core` to v12.2.3
- Updated `eslint-plugin-sf-plugin` to v1.20.26
- Updated `oclif` to v4.20.1

## [1.5.2] - 2025-06-16

### Changed

- Updated `@oclif/core` to v4.3.3
- Updated `@oclif/plugin-command-snapshot` to v5.3.2
- Updated `@salesforce/core` to v8.14.0
- Updated `eslint-plugin-sf-plugin` to v1.20.25
- Updated `oclif` to v4.18.4

## [1.5.1] - 2025-06-02

### Changed

- Updated `@salesforce/core` to v8.11.4
- Updated `@oclif/plugin-command-snapshot` to v5.2.40
- Updated `eslint-plugin-sf-plugin` to v1.20.24

## [1.5.0] - 2025-06-02

### Added

- New command `prodly:branch-folders` added. This command allows the user to list branch folders.
- `prodly:checkin` and `prodly:checkout` now support `--data-folder` (`-f`) flag.

## [1.4.2] - 2025-05-15

### Changed

- Updated `@oclif/core` to v4.3.0
- Updated `@salesforce/core` to v8.11.0
- Updated `@salesforce/sf-plugins-core` to v12.2.2
- Updated `@oclif/plugin-command-snapshot` to v5.2.39
- Updated `@salesforce/dev-scripts` to v11.0.2
- Updated `eslint-plugin-sf-plugin` to v1.20.23
- Updated `oclif` to v4.17.46

## [1.4.1] - 2025-04-16

### Changed

- Updated `@salesforce/core` to v8.9.1
- Updated `@salesforce/dev-scripts` to v11.0.1
- Updated `eslint-plugin-sf-plugin` to v1.20.19
- Updated `oclif` to v4.17.44
- Updated `typescript` to v5.8.3

## [1.4.0] - 2025-04-15

### Added

- New command `prodly:releases` added. This command allows the user to list releases and deploy a release.

## [1.3.3] - 2025-04-03

### Changed

- Updated `@oclif/core` to v4.2.10
- Updated `@salesforce/core` to v8.8.7
- Updated `@salesforce/sf-plugins-core` to v12.2.1
- Updated `@oclif/plugin-command-snapshot` to v5.2.38
- Updated `@salesforce/dev-scripts` to v10.2.12
- Updated `eslint-plugin-sf-plugin` to v1.20.18
- Updated `oclif` to v4.17.42
- Updated `typescript` to v5.8.2

## [1.3.2] - 2025-02-03

### Changed

- Updated `@oclif/core` to v4.2.6
- Updated `@salesforce/core` to v8.8.2
- Updated `@salesforce/sf-plugins-core` to v12.1.3
- Updated `@oclif/plugin-command-snapshot` to v5.2.31
- Updated `@salesforce/cli-plugins-testkit` to v5.3.39
- Updated `eslint-plugin-sf-plugin` to v1.20.14
- Updated `oclif` to v4.17.25
- Updated `typescript` to v5.7.3

## [1.3.1] - 2025-01-23

### Changed

- Name is now required in `prodly:deploy`

## [1.3.0] - 2024-11-27

### Added

- New command `prodly:change-types` added. This command allows the user to list change types and create scratch orgs from them.

## [1.2.4] - 2024-11-27

### Changed

- Updated `@oclif/core` to v4.0.33
- Updated `@salesforce/core` to v8.8.0
- Updated `@salesforce/sf-plugins-core` to v12.1.0
- Updated `@oclif/plugin-command-snapshot` to v5.2.22
- Updated `@salesforce/cli-plugins-testkit` to v5.3.38
- Updated `@salesforce/dev-scripts` to v10.2.11
- Updated `eslint-plugin-sf-plugin` to v1.20.13
- Updated `oclif` to v4.15.29
- Updated `typescript` to v5.7.2

## [1.2.3] - 2024-10-16

### Changed

- Updated `@oclif/core` to v4.0.29
- Updated `@salesforce/core` to v8.6.2
- Updated `@salesforce/sf-plugins-core` to v11.3.12
- Updated `@oclif/plugin-command-snapshot` to v5.2.18
- Updated `@salesforce/cli-plugins-testkit` to v5.3.34
- Updated `eslint-plugin-sf-plugin` to v1.20.9
- Updated `oclif` to v4.15.9
- Updated `typescript` to v5.6.3

## [1.2.2] - 2024-10-10

### Added

- `prodly:version` now supports `--unlink` (`-x`) flag.

## [1.2.1] - 2024-09-30

### Changed

- Updated `@oclif/core` to v4.0.23
- Updated `@salesforce/core` to v8.6.1
- Updated `@salesforce/sf-plugins-core` to v11.3.10
- Updated `@oclif/plugin-command-snapshot` to v5.2.17
- Updated `@salesforce/cli-plugins-testkit` to v5.3.33
- Updated `@salesforce/dev-scripts` to v10.2.10
- Updated `eslint-plugin-sf-plugin` to v1.20.8
- Updated `oclif` to v4.14.36
- Updated `typescript` to v5.6.2

## [1.2.0] - 2024-09-04

### Added

- New command `prodly:version` added. This command allows the user to add version control to a managed environment.

## [1.1.3] - 2024-09-03

### Changed

- Updated `@salesforce/core` to v8.5.3
- Updated `@salesforce/sf-plugins-core` to v11.3.7
- Updated `@oclif/plugin-command-snapshot` to v5.2.15
- Updated `@salesforce/cli-plugins-testkit` to v5.3.28
- Updated `eslint-plugin-sf-plugin` to v1.20.6
- Updated `oclif` to v4.14.29

## [1.1.2] - 2024-08-30

### Changed

- Updated `@oclif/core` to v4.0.19
- Updated `@salesforce/core` to v8.5.1
- Updated `@salesforce/sf-plugins-core` to v11.3.6
- Updated `@oclif/plugin-command-snapshot` to v5.2.14
- Updated `@salesforce/cli-plugins-testkit` to v5.3.26
- Updated `eslint-plugin-sf-plugin` to v1.20.5
- Updated `oclif` to v4.14.26

## [1.1.1] - 2024-08-08

### Fixed

- Fixed manage command when connection id is null.

### Changed

- Updated `@oclif/core` to v4.0.17
- Updated `@salesforce/core` to v8.2.8
- Updated `@salesforce/sf-plugins-core` to v11.2.8
- Updated `@oclif/plugin-command-snapshot` to v5.2.12
- Updated `@salesforce/cli-plugins-testkit` to v5.3.23
- Updated `@salesforce/dev-scripts` to v10.2.9
- Updated `eslint-plugin-sf-plugin` to v1.20.3
- Updated `oclif` to v4.14.15
- Updated `typescript` to v5.5.4

## [1.1.0] - 2024-03-22

### Added

- `prodly:checkin` and `prodly:checkout` now support `--filter` (`-q`) flag.

## [1.0.1] - 2024-03-08

### Fixed

- Fixed plugin build.

### Changed

- Updated `@oclif/core` to v3.23.0
- Updated `@salesforce/core` to v6.7.0
- Updated `@salesforce/sf-plugins-core` to v7.1.14
- Updated `@oclif/plugin-command-snapshot` to v5.1.1
- Updated `@salesforce/cli-plugins-testkit` to v5.1.10
- Updated `@salesforce/dev-scripts` to v8.4.2
- Updated `eslint-plugin-sf-plugin` to v1.17.4
- Updated `oclif` to v4.5.2
- Updated `typescript` to v5.4.2

## [1.0.0] - 2024-03-07

Initial release.
