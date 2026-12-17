import { expect } from 'chai';
import { MockAgent, setGlobalDispatcher } from 'undici';
import { createClient, prompt } from '../src/Adaptor.js';

const BASE_URL = 'http://localhost:11434/v1';

const agent = new MockAgent();
agent.disableNetConnect();
setGlobalDispatcher(agent);
const server = agent.get('http://localhost:11434');
const openai = agent.get('https://api.openai.com');

const completion = ({
  content = 'Hello there',
  reasoning,
  model = 'llama3.2',
  finishReason = 'stop',
  usage = { prompt_tokens: 10, completion_tokens: 3, total_tokens: 13 },
} = {}) => ({
  id: 'chatcmpl-1',
  object: 'chat.completion',
  created: 1700000000,
  model,
  choices: [
    {
      index: 0,
      message: { role: 'assistant', content, ...(reasoning ? { reasoning } : {}) },
      finish_reason: finishReason,
    },
  ],
  ...(usage ? { usage } : {}),
});

const mockCompletion = (response = completion(), status = 200, pool = server) => {
  const requests = [];
  pool
    .intercept({ path: '/v1/chat/completions', method: 'POST' })
    .reply(
      status,
      ({ body, headers }) => {
        requests.push({ body: JSON.parse(body), headers });
        return response;
      },
      { headers: { 'content-type': 'application/json' } },
    );
  return requests;
};

const run = (configuration, message, options) => {
  const state = { configuration, data: null, references: [] };
  createClient(state);
  return prompt(message, options)(state);
};

describe('createClient', () => {
  it('throws without a baseUrl', () => {
    expect(() => createClient({ configuration: {} })).to.throw(
      'MISSING_BASE_URL',
    );
  });

  it('throws on an unknown provider', () => {
    expect(() =>
      createClient({ configuration: { provider: 'bedrock' } }),
    ).to.throw('UNKNOWN_PROVIDER');
  });

  it('throws when the openai provider has no apiKey, ignoring OPENAI_API_KEY', () => {
    process.env.OPENAI_API_KEY = 'from-env';
    try {
      expect(() =>
        createClient({ configuration: { provider: 'openai' } }),
      ).to.throw('MISSING_API_KEY');
    } finally {
      delete process.env.OPENAI_API_KEY;
    }
  });
});

describe('prompt with the openai provider', () => {
  it('sends to OpenAI with the options its reasoning models expect', async () => {
    const requests = mockCompletion(
      completion({ model: 'gpt-5-nano' }),
      200,
      openai,
    );

    const { data } = await run(
      { provider: 'openai', apiKey: 'sk-test', model: 'gpt-5-nano' },
      'Say hello',
      { maxOutputTokens: 50, temperature: 0.2 },
    );

    const { body, headers } = requests[0];
    expect(headers.authorization).to.eql('Bearer sk-test');
    expect(body.max_completion_tokens).to.eql(50);
    expect(body.max_tokens).to.be.undefined;
    expect(body.temperature).to.be.undefined;
    expect(data.text).to.eql('Hello there');
  });
});

describe('prompt', () => {
  it('sends the message, model and system instruction', async () => {
    const requests = mockCompletion();

    await run({ baseUrl: BASE_URL }, 'Say hello', {
      model: 'llama3.2',
      system: 'Be brief',
      temperature: 0.2,
      maxOutputTokens: 50,
    });

    const { body } = requests[0];
    expect(body.model).to.eql('llama3.2');
    expect(body.messages).to.eql([
      { role: 'system', content: 'Be brief' },
      { role: 'user', content: 'Say hello' },
    ]);
    expect(body.temperature).to.eql(0.2);
    expect(body.max_tokens).to.eql(50);
  });

  it('writes text, model, usage and finishReason to state.data', async () => {
    mockCompletion(completion({ model: 'llama3.2:latest' }));

    const { data } = await run({ baseUrl: BASE_URL, model: 'llama3.2' }, 'Hi');

    expect(data).to.eql({
      text: 'Hello there',
      model: 'llama3.2:latest',
      usage: { inputTokens: 10, outputTokens: 3, totalTokens: 13 },
      finishReason: 'stop',
    });
  });

  it('sends the apiKey as a bearer token only when set', async () => {
    const withKey = mockCompletion();
    await run({ baseUrl: BASE_URL, apiKey: 'secret', model: 'm' }, 'Hi');
    expect(withKey[0].headers.authorization).to.eql('Bearer secret');

    const withoutKey = mockCompletion();
    await run({ baseUrl: BASE_URL, model: 'm' }, 'Hi');
    expect(withoutKey[0].headers.authorization).to.be.undefined;
  });

  it('uses the credential model unless the job overrides it', async () => {
    const requests = mockCompletion();
    await run({ baseUrl: BASE_URL, model: 'from-credential' }, 'Hi');
    expect(requests[0].body.model).to.eql('from-credential');

    const overridden = mockCompletion();
    await run({ baseUrl: BASE_URL, model: 'from-credential' }, 'Hi', {
      model: 'from-job',
    });
    expect(overridden[0].body.model).to.eql('from-job');
  });

  it('resolves references in the message and options', async () => {
    const requests = mockCompletion();
    const state = {
      configuration: { baseUrl: BASE_URL },
      data: { note: 'Patient is stable', model: 'llama3.2' },
      references: [],
    };
    createClient(state);

    await prompt(
      s => `Summarise: ${s.data.note}`,
      s => ({ model: s.data.model }),
    )(state);

    expect(requests[0].body.model).to.eql('llama3.2');
    expect(requests[0].body.messages[0].content).to.eql(
      'Summarise: Patient is stable',
    );
  });

  it('removes inline <think> reasoning from text', async () => {
    mockCompletion(
      completion({ content: '<think>The user greets me.</think>Hello!' }),
    );

    const { data } = await run({ baseUrl: BASE_URL, model: 'm' }, 'Hi');

    expect(data.text).to.eql('Hello!');
  });

  it('removes separate reasoning and the whitespace before the answer', async () => {
    mockCompletion(
      completion({ content: '\n\nHello!', reasoning: 'The user greets me.' }),
    );

    const { data } = await run({ baseUrl: BASE_URL, model: 'm' }, 'Hi');

    expect(data.text).to.eql('Hello!');
  });

  it('sets usage to null when the server reports none', async () => {
    mockCompletion(completion({ usage: null }));

    const { data } = await run({ baseUrl: BASE_URL, model: 'm' }, 'Hi');

    expect(data.usage).to.eql({
      inputTokens: null,
      outputTokens: null,
      totalTokens: null,
    });
  });

  it('returns a truncated reply with finishReason length', async () => {
    mockCompletion(completion({ finishReason: 'length' }));

    const { data } = await run({ baseUrl: BASE_URL, model: 'm' }, 'Hi');

    expect(data.finishReason).to.eql('length');
  });

  it('throws when no model is set', async () => {
    const error = await run({ baseUrl: BASE_URL }, 'Hi').catch(e => e);
    expect(error.code).to.eql('MISSING_MODEL');
  });

  it('throws on unsupported options', async () => {
    const error = await run({ baseUrl: BASE_URL, model: 'm' }, 'Hi', {
      max_tokens: 10,
    }).catch(e => e);
    expect(error.code).to.eql('UNKNOWN_OPTION');
    expect(error.message).to.contain('max_tokens');
  });

  it('throws on a non-string message', async () => {
    const error = await run({ baseUrl: BASE_URL, model: 'm' }, [
      'Hi',
    ]).catch(e => e);
    expect(error.code).to.eql('INVALID_MESSAGE');
  });

  it('throws with the status and a fix when the server rejects the request', async () => {
    mockCompletion(
      { error: { message: 'model "nope" not found, try pulling it first' } },
      404,
    );

    const error = await run({ baseUrl: BASE_URL, model: 'nope' }, 'Hi', {
      maxRetries: 0,
    }).catch(e => e);

    expect(error.code).to.eql('AI_REQUEST_FAILED');
    expect(error.status).to.eql(404);
    expect(error.message).to.contain('not found');
    expect(error.fix).to.contain('ollama pull');
  });

  it('sends only the prompt, never the credential or other state', async () => {
    const requests = mockCompletion();
    const state = {
      configuration: { baseUrl: BASE_URL, apiKey: 'secret-key', model: 'm' },
      data: { patientId: 'PATIENT-123' },
      references: [{ nationalId: 'ID-456' }],
    };
    createClient(state);

    await prompt('Say hello')(state);

    const { body, headers } = requests[0];
    const sent = JSON.stringify(body);
    expect(sent).not.to.contain('secret-key');
    expect(sent).not.to.contain('PATIENT-123');
    expect(sent).not.to.contain('ID-456');
    expect(headers.authorization).to.eql('Bearer secret-key');
  });

  it('keeps the prompt out of error messages', async () => {
    mockCompletion({ error: { message: 'Invalid model name' } }, 400);

    const error = await run(
      { baseUrl: BASE_URL, model: 'nope' },
      'Confidential: PATIENT-123',
      { maxRetries: 0 },
    ).catch(e => e);

    expect(error.code).to.eql('AI_REQUEST_FAILED');
    expect(error.status).to.eql(400);
    expect(error.fix).to.contain('model name');
    expect(JSON.stringify(error)).not.to.contain('PATIENT-123');
    expect(error.message).not.to.contain('PATIENT-123');
  });

  it('throws a connection error when the server is unreachable', async () => {
    server
      .intercept({ path: '/v1/chat/completions', method: 'POST' })
      .replyWithError(new Error('connect ECONNREFUSED 127.0.0.1:11434'));

    const error = await run({ baseUrl: BASE_URL, model: 'm' }, 'Hi', {
      maxRetries: 0,
    }).catch(e => e);

    expect(error.code).to.eql('AI_CONNECTION_FAILED');
    expect(error.message).to.contain(BASE_URL);
  });
});
