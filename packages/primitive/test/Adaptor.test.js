import assert from 'node:assert/strict';
import { getGlobalDispatcher, MockAgent, setGlobalDispatcher } from 'undici';
import { getRun, submitJob } from '../src/Adaptor.js';

const projectId = 'prj_' + '1'.repeat(32);
const versionId = 'ver_' + '2'.repeat(32);
const id = 'run_' + '3'.repeat(32);
const job = 'inventory';
const config = {
  apiKey: 'fixture',
  projectId,
  job,
  versionId,
  allowSubmission: true,
};
const state = { configuration: config, data: { stock: 300 }, keep: true };
const key = 'stock/revision-7';
const receipt = { id, job, versionId, status: 'queued' };

describe('Primitive jobs', () => {
  let agent, original, api;

  beforeEach(() => {
    original = getGlobalDispatcher();
    agent = new MockAgent();
    agent.disableNetConnect();
    setGlobalDispatcher(agent);
    api = agent.get('https://primitivesystems.dev');
  });

  afterEach(async () => {
    setGlobalDispatcher(original);
    await agent.close();
  });

  function identity(scopes = ['read']) {
    api
      .intercept({
        path: '/v1/me',
        headers: { authorization: 'Bearer fixture' },
      })
      .reply(200, { projectId, scopes });
  }

  function prepare(activeVersionId = versionId) {
    identity(['read', 'run']);
    api
      .intercept({ path: '/v1/jobs' })
      .reply(200, { items: [{ name: job, activeVersionId }] });
  }

  const post = () =>
    api.intercept({
      path: '/v1/jobs/inventory/runs',
      method: 'POST',
      headers: { 'idempotency-key': key },
      body: JSON.stringify({ input: state.data }),
    });

  it('uses the same explicit key after a lost reply and returns only the receipt', async () => {
    const submit = submitJob(s => s.data, key);
    prepare();
    post().replyWithError(new Error('reply lost'));
    await assert.rejects(submit(state), /same input and key/);
    agent.assertNoPendingInterceptors();
    prepare();
    post().reply(202, { ...receipt, statusUrl: 'unused' });
    const next = await submit(state);
    assert.deepEqual(next.data, receipt);
    assert.equal(next.keep, true);
    assert.equal(state.data.stock, 300);
  });

  it('requires an enabled credential, a stable key and bounded object input', async () => {
    await assert.rejects(
      submitJob(
        {},
        key,
      )({ configuration: { ...config, allowSubmission: false } }),
      /enabled/,
    );
    await assert.rejects(submitJob({}, '')(state), /stable/);
    await assert.rejects(submitJob({ n: Infinity }, key)(state), /finite/);
    await assert.rejects(
      submitJob({ s: 'é'.repeat(131072) }, key)(state),
      /256 KiB/,
    );
    await assert.rejects(getRun('missing')(state), /receipt/);
  });

  it('stops before submission for missing scope or a stale version', async () => {
    identity();
    await assert.rejects(submitJob({}, key)(state), /scopes/);
    prepare('inactive');
    await assert.rejects(submitJob({}, key)(state), /active version/);
  });

  it('surfaces a rate limit without forwarding the upstream body', async () => {
    prepare();
    post().reply(429, { error: { message: 'private detail' } });
    await assert.rejects(
      submitJob(state.data, key)(state),
      err => /HTTP 429/.test(err.message) && !/private/.test(err.message),
    );
  });

  it('reads once and only exposes output after success', async () => {
    for (const status of ['running', 'failed', 'succeeded']) {
      identity();
      api
        .intercept({ path: '/v1/runs/' + id })
        .reply(200, { ...receipt, status, output: 0, message: 'private' });
      const next = await getRun(s => s.data.id)({
        configuration: { ...config, allowSubmission: false },
        data: receipt,
      });
      assert.deepEqual(next.data, {
        ...receipt,
        status,
        ...(status === 'succeeded' ? { output: 0 } : {}),
      });
    }
  });

  it('rejects mismatched receipts and missing results', async () => {
    for (const change of [
      { id: 'run_' + '0'.repeat(32) },
      { job: 'another' },
      { versionId: 'wrong' },
      { status: 'succeeded' },
    ]) {
      identity();
      api
        .intercept({ path: '/v1/runs/' + id })
        .reply(200, { ...receipt, ...change });
      await assert.rejects(getRun(id)(state), /receipt|output/);
    }
  });
});
