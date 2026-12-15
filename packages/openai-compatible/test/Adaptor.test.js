import { expect } from 'chai';
import {
  prompt,
  setMockClient,
  createClient,
  getClient,
} from '../src/Adaptor.js';
import testData from './fixtures/fixture.json' with { type: 'json' };

describe('createClient', () => {
  it('builds a client for the configured base URL and api key', () => {
    createClient({
      configuration: {
        baseUrl: 'http://localhost:11434/v1',
        apiKey: 'secret',
      },
    });

    const client = getClient();
    expect(client.baseURL).to.eql('http://localhost:11434/v1');
    expect(client.apiKey).to.eql('secret');
  });

  it('uses a placeholder api key when none is configured', () => {
    createClient({
      configuration: { baseUrl: 'http://localhost:11434/v1' },
    });

    expect(getClient().apiKey).to.eql('none');
  });
});

describe('prompt', () => {
  it('sends a chat completion request with the given model', async () => {
    const mock = {
      chat: {
        completions: {
          create: ({ model, messages }) => {
            expect(model).to.eql('llama3.2');
            expect(messages).to.eql([
              { role: 'user', content: 'Write a poem about surfing.' },
            ]);

            return testData.response;
          },
        },
      },
    };

    const state = {
      configuration: {
        baseUrl: 'http://localhost:11434/v1',
      },
    };

    setMockClient(mock);

    const finalState = await prompt('Write a poem about surfing.', {
      model: 'llama3.2',
    })(state);

    expect(finalState.data).to.eql(testData.response);
  });

  it('throws if no model is given', async () => {
    setMockClient({});

    const error = await prompt('Write a poem about surfing.')({
      configuration: {},
    }).catch(e => e);

    expect(error.message).to.contain('requires a model');
  });
});
