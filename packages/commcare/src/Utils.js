import { composeNextState } from '@openfn/language-common';
import {
  request as commonRequest,
  makeBasicAuthHeader,
  logResponse,
} from '@openfn/language-common/util';

export const buildUrl = (resource, domain, apiVersion, resourceId) => {
  if (resource.startsWith('/')) return resource;

  const base = `/a/${domain}/api/${resource}`;
  if (!apiVersion) return base;
  return resourceId
    ? `${base}/${apiVersion}/${resourceId}`
    : `${base}/${apiVersion}`;
};

export const configureAuth = (auth, headers = {}) => {
  if ('apiKey' in auth) {
    Object.assign(headers, {
      Authorization: `ApiKey ${auth.username}:${auth.apiKey}`,
    });
  } else if ('password' in auth) {
    Object.assign(headers, makeBasicAuthHeader(auth.username, auth.password));
  } else {
    throw new Error(
      'Invalid authorization credentials. Include an apiKey or password in state.configuration',
    );
  }

  return headers;
};

export const prepareNextState = (state, response, callback = s => s) => {
  const { body, ...responseWithoutBody } = response;
  const nextState = {
    ...composeNextState(state, body?.objects ?? body),
    response: { ...responseWithoutBody, ...{ meta: body?.meta } },
  };

  return callback(nextState);
};

export async function request(configuration, path, opts) {
  const { hostUrl } = configuration;

  const {
    method,
    data,
    params = {},
    headers: customHeaders = {},
    contentType,
    parseAs = 'json',
  } = opts;

  const headers = configureAuth(configuration, customHeaders);
  if (contentType) {
    headers['content-type'] = contentType;
  }

  const options = {
    body: data,
    headers,
    query: params,
    parseAs,
    maxRedirections: 1,
    baseUrl: hostUrl,
  };

  return commonRequest(method, path, options).then(logResponse);
}

export const DEFAULT_PAGE_SIZE = 1000;

const isPositiveNumber = (name, value) => {
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(
      `Invalid ${name}: expected a positive integer, got ${value}`,
    );
  }
};

export async function requestWithPagination(configuration, path, options = {}) {
  const { domain } = configuration;
  const {
    resultsKey,
    apiVersion = 'v2',
    limit,
    pageSize = DEFAULT_PAGE_SIZE,
    params = {},
    ...requestOptions
  } = options;

  if (limit !== undefined) isPositiveNumber('limit', limit);
  isPositiveNumber('pageSize', pageSize);

  const url = buildUrl(path, domain, apiVersion);

  let pageParams = {};
  const results = [];

  while (true) {
    const remaining = limit === undefined ? Infinity : limit - results.length;
    const nextPageSize = Math.min(pageSize, remaining);

    const { body = {} } = await request(configuration, url, {
      ...requestOptions,
      method: 'GET',
      params: { ...params, ...pageParams, limit: nextPageSize },
    });

    const key =
      resultsKey ?? Object.keys(body).find(key => Array.isArray(body[key]));
    if (key) results.push(...body[key]);

    if (limit !== undefined && results.length >= limit) {
      results.length = limit;
      break;
    }

    if (body.next) {
      const cursor = new URL(body.next).searchParams.get('cursor');
      pageParams = { cursor };
    } else if (body.meta?.next) {
      pageParams = { offset: body.meta.offset + body.meta.limit };
    } else {
      break;
    }
  }

  return results;
}
