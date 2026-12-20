import assert from 'node:assert/strict';
import { enableMockClient } from '@openfn/language-common/util';
import { searchDrugs, getDrug, checkInteraction, searchGuidelines, computeCalculator } from '../src/Adaptor.js';

const server = enableMockClient('https://www.opicalc.com');
const state = () => ({ configuration: { apiKey: 'test-key' }, data: null, references: [] });
const intercept = (path, method = 'GET', body) => server.intercept({
  path, method, body, headers: { authorization: 'Bearer test-key' },
}).reply(200, { ok: true }, { headers: { 'content-type': 'application/json' } });

describe('OpiCalc operations', () => {
  it('searches drugs with bearer authentication', async () => {
    intercept('/api/v1/drugs/search?q=amoxicillin');
    const result = await searchDrugs('amoxicillin')(state());
    assert.deepEqual(result.data, { ok: true });
  });
  it('encodes drug identifiers', async () => {
    intercept('/api/v1/drugs/amoxicillin');
    assert.deepEqual((await getDrug('amoxicillin')(state())).data, { ok: true });
  });
  it('checks interactions', async () => {
    intercept('/api/v1/drugs/interactions?drug1=aspirin&drug2=warfarin');
    assert.deepEqual((await checkInteraction('aspirin', 'warfarin')(state())).data, { ok: true });
  });
  it('searches guidelines', async () => {
    intercept('/api/v1/guidelines?q=hypertension');
    assert.deepEqual((await searchGuidelines('hypertension')(state())).data, { ok: true });
  });
  it('posts calculator inputs', async () => {
    intercept('/api/v1/calculators/compute', 'POST', JSON.stringify({ calculator: 'test', inputs: { value: 1 } }));
    assert.deepEqual((await computeCalculator('test', { value: 1 })(state())).data, { ok: true });
  });
  it('rejects missing credentials before making a request', async () => {
    await assert.rejects(searchDrugs('test')({ configuration: {} }), /API key is required/);
  });
});
