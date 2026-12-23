import { expandReferences } from '@openfn/language-common/util';
import { request } from './Utils.js';

/**
 * @typedef {Object} RunState
 * @property {object} data - Run ID, job, version ID and status. A successful read also includes output.
 */

/**
 * Submit the job selected in the credential. Reuse the same key and immutable input
 * if the original response is lost. This operation can spend project credit.
 * @example
 * submitJob({ seed: 41, stock: 300, trials: 100000 }, 'inventory/revision-42');
 * @function
 * @public
 * @param {object} input - Non-sensitive JSON object, at most 256 KiB.
 * @param {string} key - Stable request key for this revision, saved before submission.
 * @returns {Operation}
 * @state {RunState}
 */
export function submitJob(input, key) {
  return async state => {
    const [payload, idempotencyKey] = expandReferences(state, input, key);
    if (
      typeof idempotencyKey !== 'string' ||
      !/^[\w.:/-]{1,128}$/.test(idempotencyKey)
    ) {
      throw new Error(
        'Supply a stable request key of 1 to 128 plain characters.',
      );
    }
    const json = JSON.stringify(payload, (_, value) => {
      if (typeof value === 'number' && !Number.isFinite(value)) {
        throw new Error('Use finite numbers in job input.');
      }
      return value;
    });
    if (
      !json?.startsWith('{') ||
      typeof payload !== 'object' ||
      Array.isArray(payload) ||
      Buffer.byteLength(json) > 256 * 1024
    ) {
      throw new Error('Supply a JSON object of at most 256 KiB.');
    }
    const data = await request(state.configuration, {
      input: JSON.parse(json),
      idempotencyKey,
    });
    return { ...state, data };
  };
}

/**
 * Read a saved run once. A pending run can be checked again in a later step.
 * @example
 * getRun(state => state.data.id);
 * @function
 * @public
 * @param {string} runId - ID from a saved receipt.
 * @returns {Operation}
 * @state {RunState}
 */
export function getRun(runId) {
  return async state => {
    const [id] = expandReferences(state, runId);
    if (typeof id !== 'string' || !/^run_[0-9a-f]{32}$/.test(id)) {
      throw new Error('Supply the run ID from the receipt.');
    }
    const data = await request(state.configuration, { runId: id });
    return { ...state, data };
  };
}

export {
  as,
  combine,
  cursor,
  dataPath,
  dataValue,
  dateFns,
  each,
  field,
  fields,
  fn,
  fnIf,
  group,
  lastReferenceValue,
  log,
  map,
  merge,
  scrubEmojis,
  sourceValue,
  util,
} from '@openfn/language-common';
