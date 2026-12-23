# language-primitive <img src="./assets/square.png" width="30" height="30" alt="" />

Run a deployed JavaScript or TypeScript calculation from an OpenFn workflow. The
first step returns a receipt. A later step reads the result, so the workflow can
do other work while the job runs.

## Configure one job

Use a project where you have already deployed and reviewed the job. Check its
timeout, retry settings and project budget. The
[configuration schema](./configuration-schema.json) takes the project ID, job
name, version ID and a project key. Keep the key in an OpenFn credential. Use
`read` scope to check runs. Submissions also need `run` scope and
`allowSubmission` set to `true` in the credential. **Submitting can spend
project credit.**

The adaptor uses
[SDK 0.2.0](https://www.npmjs.com/package/@primitivesystemsdev/sdk/v/0.2.0),
which declares Node.js 24.20.0 or later in the 24.x line. The API origin is
fixed. Job code runs without outbound network access. Only send non-sensitive
JSON objects up to 256 KiB. Project credentials stay in OpenFn.

## Submit once

Suppose your job takes stock and simulation parameters. Save an immutable input
and request key for this specific stock revision before submitting.

```js
submitJob({ seed: 41, stock: 300, trials: 100000 }, 'inventory/revision-42');
```

Save `state.data` alongside that revision. It contains `id`, `job`, `versionId`
and `status`. Use a new key for new work. If the reply is lost, check the
project's runs first. A retry with the original key and input can still start a
job if the first request never arrived. Do not blindly retry the workflow. The
adaptor does no automatic HTTP retries.

## Read a saved receipt

Load the trusted receipt into `state.data` in a later step.

```js
getRun(state => state.data.id);
```

This reads the run once. Only `succeeded` adds `output` to `state.data`. Stop on
`failed`, `timed_out` or `cancelled`. For other statuses arrange a later check
with a deadline. Check that the saved revision still belongs to the intended
recipient before using any result.

The adaptor checks the active version before submitting and verifies the
returned version. Coordinate deployments with submissions. A version change
between these checks can still incur a charge.

## Development

From the adaptors workspace run `pnpm --filter @openfn/language-primitive test`.
The tests mock network requests and need no account or key.

The [Primitive mark](https://primitivesystems.dev/icon.svg) identifies the
connected service. No trademark rights are granted by the source code license.
