import { composeNextState } from '@openfn/language-common';
import { expandReferences } from '@openfn/language-common/util';
import { request } from './Utils.js';

function operation(method, path, query, body) {
  return async state => {
    const [resolvedPath, resolvedQuery, resolvedBody] = expandReferences(state, path, query, body);
    const response = await request(state.configuration, method, resolvedPath, {
      query: resolvedQuery,
      body: resolvedBody,
    });
    const { body: result, ...metadata } = response;
    return { ...composeNextState(state, result), response: metadata };
  };
}

/** Search structured drug references.
 * @public
 * @param {string} query - Drug name to search
 * @returns {Operation}
 */
export function searchDrugs(query) {
  return operation('GET', '/drugs/search', { q: query });
}

/** Retrieve a structured drug reference.
 * @public
 * @param {string} slug - Drug identifier
 * @returns {Operation}
 */
export function getDrug(slug) {
  return state => {
    const [resolved] = expandReferences(state, slug);
    return operation('GET', `/drugs/${encodeURIComponent(resolved)}`)(state);
  };
}

/** Look up a pair of drugs in the interaction reference.
 * @public
 * @param {string} drug1 - First drug
 * @param {string} drug2 - Second drug
 * @returns {Operation}
 */
export function checkInteraction(drug1, drug2) {
  return operation('GET', '/drugs/interactions', { drug1, drug2 });
}

/** Search clinical guidelines.
 * @public
 * @param {string} query - Guideline search text
 * @returns {Operation}
 */
export function searchGuidelines(query) {
  return operation('GET', '/guidelines', { q: query });
}

/** Compute a supported calculator using its input schema.
 * @public
 * @param {string} calculator - Calculator identifier
 * @param {object} inputs - Inputs matching the calculator definition
 * @returns {Operation}
 */
export function computeCalculator(calculator, inputs) {
  return operation('POST', '/calculators/compute', undefined, { calculator, inputs });
}

export { as, combine, cursor, dataPath, dataValue, dateFns, each, field, fields,
  fn, fnIf, group, lastReferenceValue, log, map, merge, scrubEmojis, source,
  sourceValue, util } from '@openfn/language-common';
