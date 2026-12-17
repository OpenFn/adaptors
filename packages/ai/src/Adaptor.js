import {
  composeNextState,
  execute as commonExecute,
} from '@openfn/language-common';
import { expandReferences, throwError } from '@openfn/language-common/util';
import { createOpenAI } from '@ai-sdk/openai';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import {
  APICallError,
  RetryError,
  extractReasoningMiddleware,
  generateText,
  wrapLanguageModel,
} from 'ai';

/**
 * Options for the prompt function. Any other key throws an error.
 * @typedef {Object} PromptOptions
 * @public
 * @property {string} [model] - The model to use, as named by your server, e.g. `llama3.2`. Overrides the credential's `model`.
 * @property {string} [system] - A system instruction for the model.
 * @property {number} [temperature] - Randomness of the reply. Lower is more predictable.
 * @property {number} [maxOutputTokens] - The most tokens the model may generate.
 * @property {number} [maxRetries=2] - How many times to retry a failed request.
 * @property {number} [timeout] - Total time allowed for the call, in milliseconds, including retries.
 */

/**
 * The result of the prompt function, written to `state.data`.
 * @typedef {Object} PromptResult
 * @public
 * @property {string} text - The model's reply, without any reasoning. May be partial or empty when `finishReason` isn't `stop`.
 * @property {string} model - The model that answered, as reported by the server.
 * @property {Object} usage - Token counts for the whole call. Each is `null` when the server doesn't report it.
 * @property {number|null} usage.inputTokens
 * @property {number|null} usage.outputTokens
 * @property {number|null} usage.totalTokens
 * @property {string} finishReason - Why the model stopped. Common values: `stop`, `length` (hit `maxOutputTokens`), `content-filter`. Other values may appear.
 */

const PROMPT_OPTIONS = [
  'model',
  'system',
  'temperature',
  'maxOutputTokens',
  'maxRetries',
  'timeout',
];

const DEFAULT_MAX_RETRIES = 2;

const PROVIDERS = ['openai-compatible', 'openai'];

const OPENAI_BASE_URL = 'https://api.openai.com/v1';

let client;

/**
 * Creates a client for the provider in the credential
 * @private
 * @param state
 * @returns {state}
 */
export function createClient(state) {
  const { baseUrl, apiKey } = state.configuration ?? {};
  const provider = state.configuration?.provider || 'openai-compatible';

  if (!PROVIDERS.includes(provider)) {
    throwError('UNKNOWN_PROVIDER', {
      description: `The credential's provider "${provider}" is not supported`,
      fix: `Set provider to one of: ${PROVIDERS.join(', ')}`,
    });
  }

  if (provider === 'openai') {
    if (!apiKey) {
      throwError('MISSING_API_KEY', {
        description: 'The openai provider needs an apiKey',
        fix: 'Set apiKey in the credential',
      });
    }
    // Explicit values stop the SDK falling back to OPENAI_API_KEY and OPENAI_BASE_URL on the worker
    const openai = createOpenAI({
      apiKey,
      baseURL: baseUrl || OPENAI_BASE_URL,
    });
    client = {
      provider,
      baseUrl: baseUrl || OPENAI_BASE_URL,
      // Chat Completions, unlike the SDK's default Responses API, doesn't store requests at OpenAI by default
      languageModel: model => openai.chat(model),
    };
    return state;
  }

  if (!baseUrl) {
    throwError('MISSING_BASE_URL', {
      description: 'The credential has no baseUrl',
      fix: 'Set baseUrl to your server, e.g. http://localhost:11434/v1 for Ollama',
    });
  }

  const compatible = createOpenAICompatible({
    name: 'ai',
    baseURL: baseUrl,
    apiKey: apiKey || undefined,
    includeUsage: true,
  });
  client = {
    provider,
    baseUrl,
    languageModel: model => compatible.chatModel(model),
  };

  return state;
}

/**
 * Executes a series of operations.
 * It ensures the client is created first.
 * @private
 * @param operations
 * @returns {operation}
 */
export function execute(...operations) {
  const initialState = {
    references: [],
    data: null,
  };

  return state => {
    return commonExecute(
      createClient,
      ...operations,
    )({
      ...initialState,
      ...state,
    });
  };
}

/**
 * Send a prompt to the model and write its reply to `state.data`.
 * The model comes from the `model` option, or else the credential's `model`.
 * @example <caption>Prompt with the credential's default model</caption>
 * prompt(`Summarise this report in two sentences: ${$.data.report}`);
 * @example <caption>Choose a model and a system instruction</caption>
 * prompt($.data.message, {
 *   model: 'llama3.2',
 *   system: 'Classify the message as urgent or routine. Reply with one word.',
 * });
 * @public
 * @function
 * @param {string} message - The prompt
 * @param {PromptOptions} [options] - Model, system instruction and other options
 * @state {PromptResult} data - The model's reply, model, token usage and finish reason
 * @returns {operation}
 */
export function prompt(message, options) {
  return async state => {
    const [resolvedMessage, resolvedOptions] = expandReferences(
      state,
      message,
      options,
    );
    const opts = resolvedOptions ?? {};

    const unknown = Object.keys(opts).filter(
      key => !PROMPT_OPTIONS.includes(key),
    );
    if (unknown.length) {
      throwError('UNKNOWN_OPTION', {
        description: `prompt() does not support: ${unknown.join(', ')}`,
        fix: `Supported options: ${PROMPT_OPTIONS.join(', ')}`,
      });
    }

    if (typeof resolvedMessage !== 'string' || !resolvedMessage) {
      throwError('INVALID_MESSAGE', {
        description: 'prompt() needs a non-empty string message',
      });
    }

    const model = opts.model ?? state.configuration?.model;
    if (!model) {
      throwError('MISSING_MODEL', {
        description: 'No model set',
        fix: 'Set model in the credential, or pass prompt(message, { model: "llama3.2" })',
      });
    }

    let result;
    try {
      result = await generateText({
        // Some servers (e.g. Ollama with deepseek-r1) put reasoning inline in <think> tags
        model: wrapLanguageModel({
          model: client.languageModel(model),
          middleware: extractReasoningMiddleware({ tagName: 'think' }),
        }),
        prompt: resolvedMessage,
        system: opts.system,
        temperature: opts.temperature,
        maxOutputTokens: opts.maxOutputTokens,
        maxRetries: opts.maxRetries ?? DEFAULT_MAX_RETRIES,
        timeout:
          opts.timeout === undefined ? undefined : { totalMs: opts.timeout },
      });
    } catch (e) {
      handleError(e, model);
    }

    if (result.finishReason === 'error') {
      throwError('AI_RESPONSE_ERROR', {
        description: `${model} stopped with an error`,
      });
    }

    const usage = result.totalUsage ?? {};
    const data = {
      // Whitespace that separated removed reasoning from the answer isn't part of the answer
      text: result.reasoningText
        ? result.text.replace(/^\s+/, '')
        : result.text,
      model: result.response?.modelId ?? model,
      usage: {
        inputTokens: usage.inputTokens ?? null,
        outputTokens: usage.outputTokens ?? null,
        totalTokens: usage.totalTokens ?? null,
      },
      finishReason: result.finishReason,
    };

    if (
      data.finishReason === 'length' ||
      data.finishReason === 'content-filter'
    ) {
      console.warn(
        `prompt() reply may be incomplete: finishReason is ${data.finishReason}`,
      );
    }

    console.log(
      `√ prompt() answered by ${data.model} (${data.usage.inputTokens ?? '?'} input tokens, ${data.usage.outputTokens ?? '?'} output tokens)`,
    );

    return composeNextState(state, data);
  };
}

function handleError(e, model) {
  const error = RetryError.isInstance(e) ? e.lastError : e;

  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
    throwError('AI_TIMEOUT', {
      description: `${model} did not answer within the timeout`,
    });
  }

  if (APICallError.isInstance(error)) {
    const status = error.statusCode;

    if (!status) {
      const cause = error.cause?.cause ?? error.cause;
      throwError('AI_CONNECTION_FAILED', {
        description: `Could not reach ${client.baseUrl}: ${cause?.code ?? cause?.message ?? error.message}`,
        fix: 'Check baseUrl is reachable from where the workflow runs. localhost means that machine, not yours',
      });
    }

    // Request bodies hold prompt content, so only the server's message is surfaced
    throwError('AI_REQUEST_FAILED', {
      description: `${model} request failed with status ${status}: ${error.message}`,
      fix: fixFor(status, client.provider),
      status,
    });
  }

  throw error;
}

function fixFor(status, provider) {
  if (status === 400) {
    return 'Check the model name, and that this server supports the options passed to prompt()';
  }
  if (status === 401 || status === 403) {
    return 'Check the credential apiKey';
  }
  if (status === 404 && provider === 'openai') {
    return 'Check the model name';
  }
  if (status === 404) {
    return 'Check the model name and baseUrl. If the server is Ollama, pull the model first with `ollama pull <model>`';
  }
  if (status === 429) {
    return 'The server is rate limiting requests. Retry later or raise maxRetries';
  }
  return undefined;
}

export {
  combine,
  cursor,
  dataPath,
  dataValue,
  dateFns,
  each,
  field,
  fields,
  fn,
  lastReferenceValue,
  log,
  merge,
  sourceValue,
} from '@openfn/language-common';
