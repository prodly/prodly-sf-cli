# summary

Deploy a release to a managed instance.

# description

Starts the deployment of the release given by --release-id to the managed instance given by --instance-id, and prints the ID of the release deployment. Run "prodly list release" to find the release ID and "prodly list instance" to find the instance ID.

The command doesn't wait for the deployment, and "prodly get job" can't follow it: the ID it prints is not a job ID.

# flags.release-id.summary

ID of the release to deploy. Run "prodly list release" to find it.

# flags.instance-id.summary

ID of the managed instance to deploy the release to. Run "prodly list instance" to find it.

# flags.validation.summary

Run the release deployment as a validation.

# flags.validation.description

Can't be used with --deactivate-events.

# flags.deactivate-events.summary

Deactivate all events while the release is deployed.

# flags.deactivate-events.description

Can't be used with --validation.

# examples

- Deploy a release to an instance, using the control org with the alias my-control-org:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --release-id a5H5g000000RelEAAS --instance-id f50616b6-57b1-4941-802f-ee0e2506f217

- Validate the release deployment:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --release-id a5H5g000000RelEAAS --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --validation

- Deploy the release with all events deactivated:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --release-id a5H5g000000RelEAAS --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --deactivate-events

# info.DeploymentStarted

Release deployment started. ID: %s
