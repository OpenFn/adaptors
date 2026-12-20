import { request as commonRequest } from '@openfn/language-common/util';

const BASE_URL = 'https://www.opicalc.com/api/v1';

export async function request(configuration, method, path, options = {}) {
  if (!configuration?.apiKey) throw new Error('An OpiCalc API key is required');
  return commonRequest(method, `${BASE_URL}${path}`, {
    ...options,
    parseAs: 'json',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${configuration.apiKey}`,
    },
  });
}
