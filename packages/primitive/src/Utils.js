import { Jobs, JobsError } from '@primitivesystemsdev/sdk';

const statuses = new Set([
  'queued',
  'starting',
  'running',
  'retry_wait',
  'cancel_requested',
  'succeeded',
  'failed',
  'cancelled',
  'timed_out',
]);

// Keep response bodies, provider messages and request headers out of workflow errors.
async function call(operation, submitting = false) {
  try {
    return await operation();
  } catch (error) {
    const code =
      error instanceof JobsError && error.status
        ? ` (HTTP ${error.status})`
        : '';
    const hint = submitting
      ? ' Check Runs before retrying with the same input and key.'
      : '';
    throw new Error(`Primitive request failed${code}.${hint}`);
  }
}

export async function request(
  configuration = {},
  { input, idempotencyKey, runId },
) {
  const { apiKey, projectId, job, versionId, allowSubmission } = configuration;
  if (
    typeof apiKey !== 'string' ||
    !apiKey.trim() ||
    !/^prj_[0-9a-f]{32}$/.test(projectId) ||
    !/^ver_[0-9a-f]{32}$/.test(versionId) ||
    typeof job !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(job)
  ) {
    throw new Error('Configure a project key, project ID, job and version ID.');
  }
  if (!runId && allowSubmission !== true) {
    throw new Error('Job submission must be enabled in the credential.');
  }

  const jobs = new Jobs({
    apiKey,
    baseUrl: 'https://primitivesystems.dev',
    retries: 0,
    timeoutMs: 8000,
  });
  const me = await call(() => jobs.me());
  const scopes = me.scopes;
  if (
    me.projectId !== projectId ||
    !Array.isArray(scopes) ||
    !scopes.includes('read') ||
    (!runId && !scopes.includes('run'))
  ) {
    throw new Error('Check the project ID and key scopes.');
  }

  let run;
  if (runId) {
    run = await call(() => jobs.runs.get(runId));
  } else {
    const { items } = await call(() => jobs.jobs.list());
    if (
      !Array.isArray(items) ||
      !items.some(j => j.name === job && j.activeVersionId === versionId)
    ) {
      throw new Error('Check the active version of the configured job.');
    }
    run = await call(
      () => jobs.runs.create(job, { input, idempotencyKey }),
      true,
    );
  }

  const { id, status } = run;
  if (
    typeof id !== 'string' ||
    !/^run_[0-9a-f]{32}$/.test(id) ||
    (runId && id !== runId) ||
    run.job !== job ||
    run.versionId !== versionId ||
    !statuses.has(status)
  ) {
    throw new Error('Unexpected run receipt. Check Runs before continuing.');
  }
  const receipt = { id, job, versionId, status };
  if (runId && status === 'succeeded') {
    if (run.output === undefined) throw new Error('Missing run output.');
    receipt.output = run.output;
  }
  return receipt;
}
