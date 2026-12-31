export const FHIR_ROOT = '/api/OpenELIS-Global/fhir';
export const jsonHeaders = {
  headers: { 'content-type': 'application/fhir+json' },
};

let searchCount = 0;

const pageUrl = (baseUrl, pagesId, offset, count) =>
  `${baseUrl}${FHIR_ROOT}?_getpages=${pagesId}&_getpagesoffset=${offset}&_count=${count}&_bundletype=searchset`;

/**
 * Build `n` search entries holding resources of the given type.
 */
export const entriesOf = (resourceType, n) =>
  Array.from({ length: n }, (_, i) => ({
    resource: { resourceType, id: `${resourceType.toLowerCase()}-${i + 1}` },
  }));

/**
 * Fake an OpenELIS (HAPI) paged search. Returns the Search Bundle for the
 * page that `query` asks for, out of `entries`. Pages are chained with HAPI
 * style next links on the FHIR root, under the search's `pagesId`.
 *
 * Options to make a misbehaving server:
 * - `nextBaseUrl`: host the next link points to (defaults to `baseUrl`)
 * - `repeatNextLink`: after the first page, the next link points back to
 *   the current page
 */
export function bundleWithPagination(
  entries,
  query = {},
  { baseUrl, pagesId, nextBaseUrl = baseUrl, repeatNextLink = false }
) {
  const count = Number(query._count ?? entries.length);
  const offset = Number(query._getpagesoffset ?? 0);
  const nextOffset = offset + count;
  const nextLinkOffset = repeatNextLink && offset > 0 ? offset : nextOffset;

  const link = [
    { relation: 'self', url: pageUrl(baseUrl, pagesId, offset, count) },
  ];
  if (nextOffset < entries.length) {
    link.push({
      relation: 'next',
      url: pageUrl(nextBaseUrl, pagesId, nextLinkOffset, count),
    });
  }

  return {
    resourceType: 'Bundle',
    type: 'searchset',
    total: entries.length,
    link,
    entry: entries.slice(offset, nextOffset),
  };
}

/**
 * Serve `entries` as a paged FHIR search on `testServer`, and record every
 * request it answers.
 *
 * The first page only matches a GET to `path` with exactly `query`. Later
 * pages only match next links carrying this search's own `_getpages` id, so
 * unused pages can't answer requests from other tests.
 *
 * Options: `baseUrl`, `nextBaseUrl` and `repeatNextLink` as for
 * `bundleWithPagination`, plus
 * - `path`: resource path of the search, eg `Patient` (required)
 * - `query`: query the first request must carry (default none)
 * - `pages`: number of requests to answer (default 1)
 * - `failOnPage`: 1-based request number that gets a 500 OperationOutcome
 */
export function mockSearchServer(
  testServer,
  entries,
  { path, query = {}, pages = 1, failOnPage, ...bundleOptions }
) {
  const pagesId = `search-${++searchCount}`;
  const requests = [];

  const reply = req => {
    requests.push(req);

    if (requests.length === failOnPage) {
      return {
        statusCode: 500,
        data: { resourceType: 'OperationOutcome' },
        responseOptions: jsonHeaders,
      };
    }

    return {
      statusCode: 200,
      data: bundleWithPagination(entries, req.query, {
        ...bundleOptions,
        pagesId,
      }),
      responseOptions: jsonHeaders,
    };
  };

  testServer
    .intercept({ path: `${FHIR_ROOT}/${path}`, query, method: 'GET' })
    .reply(reply);

  if (pages > 1) {
    testServer
      .intercept({
        path: p => {
          const [root, search] = p.split('?');
          return (
            root === FHIR_ROOT &&
            new URLSearchParams(search).get('_getpages') === pagesId
          );
        },
        method: 'GET',
      })
      .reply(reply)
      .times(pages - 1);
  }

  return requests;
}
