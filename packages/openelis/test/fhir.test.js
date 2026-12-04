import { expect } from 'chai';
import { enableMockClient } from '@openfn/language-common/util';
import { fhir } from '../src/index.js';

const baseUrl = 'https://fhir-tests.openelis-global.org';
const testServer = enableMockClient(baseUrl);
const jsonHeaders = { headers: { 'content-type': 'application/fhir+json' } };

const state = {
  configuration: {
    baseUrl,
    username: 'hello',
    password: 'there',
  },
};

const FHIR = '/api/OpenELIS-Global/fhir';

describe('fhir.get', () => {
  it('returns a single resource as-is', async () => {
    const patient = { resourceType: 'Patient', id: '123' };
    testServer
      .intercept({
        path: `${FHIR}/Patient/123`,
        method: 'GET',
        headers: {
          Authorization: 'Basic aGVsbG86dGhlcmU=',
          accept: 'application/fhir+json',
        },
      })
      .reply(200, patient, jsonHeaders);

    const finalState = await fhir.get('Patient/123')(state);

    expect(finalState.data).to.eql(patient);
    expect(finalState.response.statusCode).to.eql(200);
  });

  it('follows the next link and merges every page into one Bundle', async () => {
    const nextUrl = `${baseUrl}${FHIR}?_getpages=abc&_getpagesoffset=1&_count=1&_bundletype=searchset`;
    testServer
      .intercept({
        path: `${FHIR}/Patient`,
        query: { _count: 1 },
        method: 'GET',
      })
      .reply(
        200,
        {
          resourceType: 'Bundle',
          type: 'searchset',
          total: 2,
          link: [{ relation: 'next', url: nextUrl }],
          entry: [{ resource: { id: 'p1' } }],
        },
        jsonHeaders
      );
    testServer
      .intercept({
        path: `${FHIR}?_getpages=abc&_getpagesoffset=1&_count=1&_bundletype=searchset`,
        method: 'GET',
      })
      .reply(
        200,
        {
          resourceType: 'Bundle',
          type: 'searchset',
          total: 2,
          link: [{ relation: 'self', url: nextUrl }],
          entry: [{ resource: { id: 'p2' } }],
        },
        jsonHeaders
      );

    const finalState = await fhir.get('Patient', { _count: 1 })(state);

    expect(finalState.data).to.eql({
      resourceType: 'Bundle',
      type: 'searchset',
      total: 2,
      entry: [{ resource: { id: 'p1' } }, { resource: { id: 'p2' } }],
    });
    expect(finalState.response.statusCode).to.eql(200);
  });

  it('fetches a single page when _getpagesoffset is set', async () => {
    const page = {
      resourceType: 'Bundle',
      link: [{ relation: 'next', url: `${baseUrl}${FHIR}?_getpages=abc&_getpagesoffset=2` }],
      entry: [{ resource: { id: 'p2' } }],
    };
    testServer
      .intercept({
        path: `${FHIR}/Patient`,
        query: { _count: 1, _getpagesoffset: 1 },
        method: 'GET',
      })
      .reply(200, page, jsonHeaders);

    const finalState = await fhir.get('Patient', {
      _count: 1,
      _getpagesoffset: 1,
    })(state);

    expect(finalState.data).to.eql(page);
  });

  it('throws if a later page fails', async () => {
    testServer
      .intercept({ path: `${FHIR}/Observation`, method: 'GET' })
      .reply(
        200,
        {
          resourceType: 'Bundle',
          link: [{ relation: 'next', url: `${baseUrl}${FHIR}?_getpages=x&_getpagesoffset=1` }],
          entry: [{ resource: { id: 'o1' } }],
        },
        jsonHeaders
      );
    testServer
      .intercept({ path: `${FHIR}?_getpages=x&_getpagesoffset=1`, method: 'GET' })
      .reply(500, { resourceType: 'OperationOutcome' }, jsonHeaders);

    let error;
    try {
      await fhir.get('Observation')(state);
    } catch (e) {
      error = e;
    }
    expect(error).to.exist;
    expect(error.statusCode ?? error.code).to.not.be.undefined;
  });

  it('throws if a next link repeats', async () => {
    const loopUrl = `${baseUrl}${FHIR}?_getpages=loop&_getpagesoffset=1`;
    const page = {
      resourceType: 'Bundle',
      link: [{ relation: 'next', url: loopUrl }],
      entry: [{ resource: { id: 'x' } }],
    };
    testServer
      .intercept({ path: `${FHIR}/Encounter`, method: 'GET' })
      .reply(200, page, jsonHeaders);
    testServer
      .intercept({ path: `${FHIR}?_getpages=loop&_getpagesoffset=1`, method: 'GET' })
      .reply(200, page, jsonHeaders);

    let error;
    try {
      await fhir.get('Encounter')(state);
    } catch (e) {
      error = e;
    }
    expect(error?.message).to.match(/already followed/);
  });

  it('refuses a next link on another host', async () => {
    testServer
      .intercept({ path: `${FHIR}/Patient`, method: 'GET' })
      .reply(
        200,
        {
          resourceType: 'Bundle',
          link: [{ relation: 'next', url: 'https://evil.example.com/fhir?page=2' }],
          entry: [],
        },
        jsonHeaders
      );

    let error;
    try {
      await fhir.get('Patient')(state);
    } catch (e) {
      error = e;
    }
    expect(error?.message).to.match(/does not match the configured baseUrl/);
  });
});

describe('fhir.create', () => {
  it('POSTs a resource as application/fhir+json', async () => {
    const observation = { resourceType: 'Observation', status: 'final' };
    testServer
      .intercept({
        path: `${FHIR}/Observation`,
        method: 'POST',
        headers: { 'content-type': 'application/fhir+json' },
        body: JSON.stringify(observation),
      })
      .reply(201, { ...observation, id: 'o1' }, jsonHeaders);

    const finalState = await fhir.create(
      'Observation',
      s => s.data.observation
    )({ ...state, data: { observation } });

    expect(finalState.data.id).to.eql('o1');
    expect(finalState.response.statusCode).to.eql(201);
  });
});

describe('fhir.update', () => {
  it('PUTs a resource to its id path', async () => {
    const patient = { resourceType: 'Patient', id: '123', active: true };
    testServer
      .intercept({
        path: `${FHIR}/Patient/123`,
        method: 'PUT',
        body: JSON.stringify(patient),
      })
      .reply(200, patient, jsonHeaders);

    const finalState = await fhir.update('Patient/123', patient)(state);

    expect(finalState.data).to.eql(patient);
    expect(finalState.response.statusCode).to.eql(200);
  });
});

describe('fhir.request', () => {
  it('sends any method to the FHIR API', async () => {
    testServer
      .intercept({ path: `${FHIR}/Observation/o1`, method: 'DELETE' })
      .reply(204);

    const finalState = await fhir.request('DELETE', 'Observation/o1')(state);

    expect(finalState.response.statusCode).to.eql(204);
  });
});
