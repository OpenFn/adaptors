import { expandReferences } from '@openfn/language-common/util';
import querystring from 'node:querystring';
import * as util from './Utils.js';

/**
 * State object returned by FHIR operations
 * @typedef {Object} FhirState
 * @property data - the parsed response body. For an auto-paginated search, a single Bundle holding the entries of every page, with no `link`
 * @property response - the response from the FHIR server (headers, statusCode, etc), excluding the body. For a paginated search, the response of the last page
 * @property references - an array of all previous data objects used in the Job
 **/

/**
 * Options provided to a FHIR request
 * @typedef {Object} FhirRequestOptions
 * @public
 * @property {object} query - An object of query parameters to be encoded into the URL.
 * @property {object} headers - An object of headers to append to the request. Overrides the default `application/fhir+json` content-type and accept headers.
 * @property {string} parseAs - Parse the response body as json, text or stream. Defaults to json.
 */

const logPage = (page, bundle, merged) =>
  console.log(
    `Fetched page ${page}: ${bundle?.entry?.length ?? 0} entries (${
      merged.entry.length
    } total)`
  );

const nextLinkOf = bundle =>
  bundle?.link?.find(link => link.relation === 'next')?.url;

// Reuse only the path and query of a Next link, and send them to the
// configured baseUrl, so credentials never go to a host the link names (eg an
// internal or proxied hostname).
const parseNextLink = (nextUrl, baseUrl) => {
  const url = new URL(nextUrl, baseUrl);

  const fhirRoot = util.FHIR_PREFIX.replace(/\/$/, '');
  if (!url.pathname.startsWith(fhirRoot)) {
    throw new Error(`FHIR next link ${nextUrl} is outside ${fhirRoot}`);
  }

  return {
    path: url.pathname.slice(fhirRoot.length).replace(/^\//, ''),
    query: querystring.parse(url.searchParams.toString()),
  };
};

/**
 * Make a GET request to the OpenELIS FHIR API. Searches are auto-paginated:
 * every page is fetched by following the Bundle's `next` link, and all
 * entries are merged into a single Bundle in `state.data`. Pass
 * `_getpagesoffset` to fetch one specific page instead. Responses that are
 * not a Bundle (eg a single resource or `metadata`) are returned as-is.
 * @example <caption>Get all patients updated since a date</caption>
 * fhir.get('Patient', {
 *   _lastUpdated: 'gt2026-11-01T00:00:00Z',
 *   _sort: '_lastUpdated',
 *   _count: 50,
 * });
 * @example <caption>Get a single patient by id</caption>
 * fhir.get('Patient/123');
 * @example <caption>Get a single page of observations, without auto-pagination</caption>
 * fhir.get('Observation', { _count: 50, _getpagesoffset: 100 });
 * @function
 * @public
 * @param {string} path - Path to the resource, eg `Patient` or `Patient/123`
 * @param {object} [query] - {@link https://www.hl7.org/fhir/R4/search.html FHIR search parameters}, passed through as written
 * @returns {Operation}
 * @state {FhirState}
 */
export function get(path, query = {}) {
  return async state => {
    const [resolvedPath, resolvedQuery = {}] = expandReferences(
      state,
      path,
      query
    );
    const { configuration = {} } = state;

    const paginate = !('_getpagesoffset' in resolvedQuery);

    let response = await util.fhirRequest(configuration, 'GET', resolvedPath, {
      query: resolvedQuery,
    });

    const firstBody = response.body;
    if (!paginate || firstBody?.resourceType !== 'Bundle') {
      return util.prepareNextState(state, response);
    }

    const merged = { ...firstBody, entry: [...(firstBody.entry ?? [])] };
    let page = 1;
    logPage(page, firstBody, merged);

    const followed = new Set();
    let nextUrl = nextLinkOf(firstBody);

    while (nextUrl) {
      if (followed.has(nextUrl)) {
        throw new Error(
          `FHIR pagination loop: next link ${nextUrl} was already followed`
        );
      }
      followed.add(nextUrl);

      const next = parseNextLink(nextUrl, configuration.baseUrl);
      response = await util.fhirRequest(configuration, 'GET', next.path, {
        query: next.query,
      });

      merged.entry.push(...(response.body?.entry ?? []));
      logPage(++page, response.body, merged);
      nextUrl = nextLinkOf(response.body);
    }

    delete merged.link;

    return util.prepareNextState(state, { ...response, body: merged });
  };
}

/**
 * Create a resource with a POST request to the OpenELIS FHIR API.
 * @example <caption>Create an observation</caption>
 * fhir.create('Observation', state => state.data.observation);
 * @example <caption>Create an observation with a custom header</caption>
 * fhir.create('Observation', state => state.data.observation, {
 *   headers: { Prefer: 'return=representation' },
 * });
 * @function
 * @public
 * @param {string} path - Resource type, eg `Observation`
 * @param {object} resource - The FHIR resource to create
 * @param {FhirRequestOptions} [options] - Optional request options, eg extra headers
 * @returns {Operation}
 * @state {FhirState}
 */
export function create(path, resource, options = {}) {
  return async state => {
    const [resolvedPath, resolvedResource, resolvedOptions] =
      expandReferences(state, path, resource, options);

    const response = await util.fhirRequest(
      state.configuration,
      'POST',
      resolvedPath,
      { ...resolvedOptions, body: resolvedResource }
    );

    return util.prepareNextState(state, response);
  };
}

/**
 * Update a resource with a PUT request to the OpenELIS FHIR API. Include the
 * resource id in the path.
 * @example <caption>Update a patient</caption>
 * fhir.update('Patient/123', state => state.data.patient);
 * @example <caption>Update a patient with a custom header</caption>
 * fhir.update('Patient/123', state => state.data.patient, {
 *   headers: { 'If-Match': 'W/"1"' },
 * });
 * @function
 * @public
 * @param {string} path - Resource type and id, eg `Patient/123`
 * @param {object} resource - The full FHIR resource to save
 * @param {FhirRequestOptions} [options] - Optional request options, eg extra headers
 * @returns {Operation}
 * @state {FhirState}
 */
export function update(path, resource, options = {}) {
  return async state => {
    const [resolvedPath, resolvedResource, resolvedOptions] =
      expandReferences(state, path, resource, options);

    const response = await util.fhirRequest(
      state.configuration,
      'PUT',
      resolvedPath,
      { ...resolvedOptions, body: resolvedResource }
    );

    return util.prepareNextState(state, response);
  };
}

/**
 * Make any HTTP request to the OpenELIS FHIR API. Does not auto-paginate.
 * @example <caption>Delete an observation</caption>
 * fhir.request('DELETE', 'Observation/123');
 * @example <caption>Read the server's capability statement</caption>
 * fhir.request('GET', 'metadata');
 * @function
 * @public
 * @param {string} method - HTTP method to use
 * @param {string} path - Path to the resource
 * @param {object} [body] - Request body
 * @param {FhirRequestOptions} [options] - Optional request options
 * @returns {Operation}
 * @state {FhirState}
 */
export function request(method, path, body, options = {}) {
  return async state => {
    const [resolvedMethod, resolvedPath, resolvedBody, resolvedOptions] =
      expandReferences(state, method, path, body, options);

    const response = await util.fhirRequest(
      state.configuration,
      resolvedMethod,
      resolvedPath,
      { ...resolvedOptions, body: resolvedBody }
    );

    return util.prepareNextState(state, response);
  };
}
