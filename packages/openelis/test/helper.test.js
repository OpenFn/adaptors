import { expect } from 'chai';
import { enableMockClient } from '@openfn/language-common/util';
import { fhir } from '../src/index.js';
import { bundleWithPagination, entriesOf, mockSearchServer } from './helper.js';

const baseUrl = 'https://helper-tests.openelis-global.org';
const entries = entriesOf('Patient', 5);
const options = { baseUrl, pagesId: 'abc' };
const nextOf = bundle => bundle.link.find(l => l.relation === 'next')?.url;

describe('bundleWithPagination', () => {
  it('slices entries by _count and _getpagesoffset', () => {
    const query = { _count: '2', _getpagesoffset: '2' };
    const bundle = bundleWithPagination(entries, query, options);

    expect(bundle.entry).to.eql(entries.slice(2, 4));
  });

  it('adds a HAPI style next link while more entries remain', () => {
    const bundle = bundleWithPagination(entries, { _count: 2 }, options);

    expect(nextOf(bundle)).to.eql(
      `${baseUrl}/api/OpenELIS-Global/fhir?_getpages=abc&_getpagesoffset=2&_count=2&_bundletype=searchset`
    );
  });

  it('has no next link on the last page', () => {
    const query = { _count: 2, _getpagesoffset: 4 };
    const bundle = bundleWithPagination(entries, query, options);

    expect(bundle.entry).to.eql([entries[4]]);
    expect(nextOf(bundle)).to.be.undefined;
  });

  it('returns everything on one page without _count, with the full total', () => {
    const bundle = bundleWithPagination(entries, {}, options);

    expect(bundle.entry).to.eql(entries);
    expect(bundle.total).to.eql(5);
    expect(nextOf(bundle)).to.be.undefined;
  });
});

describe('mockSearchServer', () => {
  const testServer = enableMockClient(baseUrl);
  const state = { configuration: { baseUrl } };
  const getPage = (path, query) =>
    fhir.request('GET', path, undefined, { query })(state);

  it('serves each page in turn and records every request', async () => {
    const requests = mockSearchServer(testServer, entries, {
      baseUrl,
      path: 'Patient',
      query: { _count: 2 },
      pages: 2,
    });

    const first = await getPage('Patient', { _count: 2 });
    const next = new URL(nextOf(first.data));
    const second = await getPage('', Object.fromEntries(next.searchParams));

    expect(first.data.entry).to.eql(entries.slice(0, 2));
    expect(second.data.entry).to.eql(entries.slice(2, 4));
    expect(requests.length).to.eql(2);
  });

  it('fails the request named by failOnPage', async () => {
    mockSearchServer(testServer, entries, {
      baseUrl,
      path: 'Patient',
      query: { _count: 5 },
      failOnPage: 1,
    });

    let error;
    try {
      await getPage('Patient', { _count: 5 });
    } catch (e) {
      error = e;
    }
    expect(error?.statusCode).to.eql(500);
  });

  it('does not answer a request to another resource path', async () => {
    const requests = mockSearchServer(testServer, entries, {
      baseUrl,
      path: 'Patient',
      query: { _count: 3 },
    });

    let error;
    try {
      await getPage('Observation', { _count: 3 });
    } catch (e) {
      error = e;
    }
    expect(error).to.exist;
    expect(requests.length).to.eql(0);
  });
});
