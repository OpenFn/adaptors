import { composeNextState } from '@openfn/language-common';
import {
  request as commonRequest,
  makeBasicAuthHeader,
} from '@openfn/language-common/util';
import nodepath from 'node:path';

export const REST_PREFIX = '/api/OpenELIS-Global/rest/';
export const FHIR_PREFIX = '/api/OpenELIS-Global/fhir/';

// Like common's logResponse, but still logs a request that took 0ms
// (common treats a duration of 0 as missing and skips it).
export const logResponse = response => {
  const { method, url, statusCode, duration, query } = response;

  if (method && url && statusCode && duration !== undefined) {
    const urlWithQuery = Object.keys(query || {}).length
      ? `${url}?${new URLSearchParams(query).toString()}`
      : url;
    console.log(`${method} ${urlWithQuery} - ${statusCode} in ${duration}ms`);
  }

  return response;
};

export const prepareNextState = (state, response) => {
  const { body, ...responseWithoutBody } = response;

  if (!state.references) {
    state.references = [];
  }

  return {
    ...composeNextState(state, response.body),
    response: responseWithoutBody,
  };
};

const send = (
  configuration = {},
  method,
  path,
  options = {},
  { prefix, contentType, defaultBody, keepUserHeaders }
) => {
  const { baseUrl, username, password } = configuration;
  let {
    body = defaultBody,
    query = {},
    headers = {},
    parseAs = 'json',
  } = options;

  if (username && password) {
    const auth = makeBasicAuthHeader(username, password);
    headers = keepUserHeaders ? { ...headers, ...auth } : auth;
  }

  const opts = {
    parseAs,
    baseUrl,
    body,
    query,
    headers: {
      'content-type': contentType,
      ...(contentType === 'application/fhir+json' && {
        accept: 'application/fhir+json',
      }),
      ...headers,
    },
  };
  const safePath = nodepath.join(`${prefix}${path ?? ''}`);

  return commonRequest(method, safePath, opts).then(logResponse);
};

/**
 * Send a request to the OpenELIS REST API.
 * @private
 */
export const restRequest = (configuration, method, path, options) =>
  send(configuration, method, path, options, {
    prefix: REST_PREFIX,
    contentType: 'application/json',
    defaultBody: {},
    keepUserHeaders: false,
  });

/**
 * Send a request to the OpenELIS FHIR API.
 * @private
 */
export const fhirRequest = (configuration, method, path, options) =>
  send(configuration, method, path, options, {
    prefix: path ? FHIR_PREFIX : FHIR_PREFIX.replace(/\/$/, ''),
    contentType: 'application/fhir+json',
    defaultBody: undefined,
    keepUserHeaders: true,
  });
