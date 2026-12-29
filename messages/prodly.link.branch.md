# summary

Link a managed instance to a version control branch.

# description

Starts a job that links the managed instance given by --instance-id to a branch of the Prodly account's version control repository, and prints its job ID. Run "prodly get job" to follow the job.

Without --new-branch, the instance is linked to --source-branch. With --new-branch, Prodly creates that branch from --source-branch and links the instance to it. To change the branch of an instance, unlink the current one first with "prodly unlink branch". If --source-branch doesn't exist, the job ends as ABORTED.

# flags.instance-id.summary

ID of the managed instance to link. Run "prodly list instance" to find it.

# flags.source-branch.summary

Branch to link the instance to, or with --new-branch, the branch to create the new branch from.

# flags.new-branch.summary

Name of a new branch to create from --source-branch and link the instance to.

# examples

- Link an instance to the branch uat, using the control org with the alias my-control-org:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --source-branch uat

- Create the branch feature/pricing from main and link an instance to it:

  <%= config.bin %> <%= command.id %> --control-org my-control-org --instance-id f50616b6-57b1-4941-802f-ee0e2506f217 --source-branch main --new-branch feature/pricing

# info.JobStarted

Linking the branch started. Job ID: %s

# info.FollowJob

Run "prodly get job --control-org <control-org> --job-id %s" to follow it.
