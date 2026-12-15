import { expect } from 'chai';
import { enableMockClient } from '@openfn/language-common/util';
import { fhir } from '../src/index.js';
import {
  FHIR_ROOT as FHIR,
  entriesOf,
  jsonHeaders,
  mockSearchServer,
} from './helper.js';

const baseUrl = 'https://fhir-tests.openelis-global.org';
const testServer = enableMockClient(baseUrl);

const state = {
  configuration: {
    baseUrl,
    username: 'hello',
    password: 'there',
  },
};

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

  it('follows next links and merges every page into one Bundle', async () => {
    const entries = entriesOf('Patient', 25);
    const requests = mockSearchServer(testServer, entries, {
      baseUrl,
      path: 'Patient',
      query: { _count: 10 },
      pages: 3,
    });

    const finalState = await fhir.get('Patient', { _count: 10 })(state);

    expect(requests.length).to.eql(3);
    expect(finalState.data.entry).to.eql(entries);
    expect(finalState.data.total).to.eql(25);
    expect(finalState.data.link).to.be.undefined;
    expect(finalState.response.statusCode).to.eql(200);
  });

  it('makes one request when the results fit on one page', async () => {
    const entries = entriesOf('Patient', 5);
    const requests = mockSearchServer(testServer, entries, {
      baseUrl,
      path: 'Patient',
      query: { _count: 10 },
    });

    const finalState = await fhir.get('Patient', { _count: 10 })(state);

    expect(requests.length).to.eql(1);
    expect(finalState.data.entry).to.eql(entries);
  });

  it('fetches a single page when _getpagesoffset is set', async () => {
    const entries = entriesOf('Patient', 3);
    const query = { _count: 1, _getpagesoffset: 1 };
    const requests = mockSearchServer(testServer, entries, {
      baseUrl,
      path: 'Patient',
      query,
    });

    const finalState = await fhir.get('Patient', query)(state);

    expect(requests.length).to.eql(1);
    expect(finalState.data.entry).to.eql([entries[1]]);
    expect(finalState.data.link.find(l => l.relation === 'next')).to.exist;
  });

  it('throws if a later page fails', async () => {
    const requests = mockSearchServer(
      testServer,
      entriesOf('Observation', 3),
      {
        baseUrl,
        path: 'Observation',
        query: { _count: 1 },
        pages: 2,
        failOnPage: 2,
      }
    );

    let error;
    try {
      await fhir.get('Observation', { _count: 1 })(state);
    } catch (e) {
      error = e;
    }
    expect(requests.length).to.eql(2);
    expect(error?.statusCode).to.eql(500);
  });

  it('throws if a next link repeats', async () => {
    const requests = mockSearchServer(
      testServer,
      entriesOf('Encounter', 3),
      {
        baseUrl,
        path: 'Encounter',
        query: { _count: 1 },
        pages: 2,
        repeatNextLink: true,
      }
    );

    let error;
    try {
      await fhir.get('Encounter', { _count: 1 })(state);
    } catch (e) {
      error = e;
    }
    expect(requests.length).to.eql(2);
    expect(error?.message).to.match(/already followed/);
  });

  it('sends a next link on another host to the configured baseUrl', async () => {
    const entries = entriesOf('Patient', 3);
    const requests = mockSearchServer(testServer, entries, {
      baseUrl,
      nextBaseUrl: 'https://internal-hostname:8443',
      path: 'Patient',
      query: { _count: 1 },
      pages: 3,
    });

    const finalState = await fhir.get('Patient', { _count: 1 })(state);

    expect(requests.length).to.eql(3);
    expect(finalState.data.entry).to.eql(entries);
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

  it('sends extra headers from options', async () => {
    const observation = { resourceType: 'Observation', status: 'final' };
    testServer
      .intercept({
        path: `${FHIR}/Observation`,
        method: 'POST',
        headers: {
          'content-type': 'application/fhir+json',
          prefer: 'return=representation',
          Authorization: 'Basic aGVsbG86dGhlcmU=',
        },
        body: JSON.stringify(observation),
      })
      .reply(201, { ...observation, id: 'o2' }, jsonHeaders);

    const finalState = await fhir.create('Observation', observation, {
      headers: { prefer: 'return=representation' },
    })(state);

    expect(finalState.data.id).to.eql('o2');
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

  it('sends extra headers from options', async () => {
    const patient = { resourceType: 'Patient', id: '123', active: true };
    testServer
      .intercept({
        path: `${FHIR}/Patient/123`,
        method: 'PUT',
        headers: { 'if-match': 'W/"1"' },
        body: JSON.stringify(patient),
      })
      .reply(200, patient, jsonHeaders);

    const finalState = await fhir.update('Patient/123', patient, {
      headers: { 'if-match': 'W/"1"' },
    })(state);

    expect(finalState.data).to.eql(patient);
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
