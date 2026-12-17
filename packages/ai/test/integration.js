import { expect } from 'chai';
import { execute, prompt } from '../src/Adaptor.js';

// Runs against a real server, e.g.
// AI_BASE_URL=http://localhost:11434/v1 AI_MODEL=qwen2:0.5b pnpm test:integration
const configuration = {
  provider: process.env.AI_PROVIDER,
  baseUrl: process.env.AI_BASE_URL,
  apiKey: process.env.AI_API_KEY,
  model: process.env.AI_MODEL,
};

const run = (operation, config = configuration) =>
  execute(operation)({ configuration: config });

describe('Integration tests', function () {
  before(function () {
    if (!configuration.model) {
      console.log('Set AI_MODEL (and AI_BASE_URL or AI_PROVIDER) to run');
      this.skip();
    }
  });

  it('answers a prompt', async () => {
    const { data } = await run(prompt('Reply with the word hello'));

    expect(data.text).to.be.a('string').and.not.empty;
    expect(data.model).to.be.a('string').and.not.empty;
    expect(data.finishReason).to.eql('stop');
    expect(data.usage.inputTokens).to.be.above(0);
    expect(data.usage.outputTokens).to.be.above(0);
  });

  it('stops at maxOutputTokens', async () => {
    const { data } = await run(
      prompt('Write a long story about a lighthouse keeper', {
        maxOutputTokens: 5,
      }),
    );

    expect(data.finishReason).to.eql('length');
  });

  it('rejects an unknown model', async () => {
    const error = await run(
      prompt('Hi', { model: 'no-such-model-xyz', maxRetries: 0 }),
    ).catch(e => e);

    expect(error.code).to.eql('AI_REQUEST_FAILED');
    expect(error.status).to.be.within(400, 404);
  });

  it('rejects a wrong apiKey', async function () {
    if (!configuration.apiKey) this.skip();

    const error = await run(prompt('Hi', { maxRetries: 0 }), {
      ...configuration,
      apiKey: 'wrong-key',
    }).catch(e => e);

    expect(error.code).to.eql('AI_REQUEST_FAILED');
    expect(error.status).to.be.oneOf([401, 403]);
  });
});
