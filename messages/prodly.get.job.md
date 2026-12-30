# summary

Get the status of a Prodly job.

# description

Prints the job's status, its error when it has one, the username and URL of the scratch org a "prodly create scratch-org" job created, the IDs of its Deployment and Deployment Result records once Prodly has created them, the status and result of the whole deployment, and the Apex tests that failed in its metadata deployment or validation. The status is usually QUEUED, STARTED, COMPLETED, ABORTED or STOPPED, and the last three are end states; Prodly can add other statuses later. A COMPLETED job isn't necessarily successful, and its data may still be deploying: the deployment result tells whether the whole deployment, metadata and data, has finished and how it ended. With --json the command returns the whole job.

Job IDs come from the commands that start a job, such as "prodly checkout".

# flags.job-id.summary

ID of the job.

# examples

- Get the status of a job, using the control org with the alias my-control-org:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --job-id 7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f

- Get the whole job as JSON:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --job-id 7c1d2e3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f --json

# info.JobStatus

Job %s: %s

# info.DeploymentId

Deployment ID: %s

# info.DeploymentResultId

Deployment result ID: %s

# info.DeploymentResult

Deployment result: %s

# info.ScratchOrgUsername

Scratch org username: %s

# info.ScratchOrgUrl

Scratch org URL: %s
