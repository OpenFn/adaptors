import {
  composeNextState,
  execute as commonExecute,
} from '@openfn/language-common';
import { expandReferences } from '@openfn/language-common/util';
import OpenAI from 'openai';

/**
 * Options provided to Chat Completions Create (https://platform.openai.com/docs/api-reference/chat/create)
 * @typedef {Object} PromptOptions
 * @public
 * @property {string} model - Which model to use, as named by your server, i.e., `llama3.2`. Required.
 */

let client;

/**
 * Creates an OpenAI-compatible client
 * @param state
 * @returns {state}
 */
export function createClient(state) {
  const { apiKey, baseUrl } = state.configuration;

  client = new OpenAI({
    // The SDK throws without a key (or falls back to OPENAI_API_KEY), but servers like Ollama need none
    apiKey: apiKey || 'none',
    baseURL: baseUrl,
  });

  return state;
}

export function setMockClient(mock) {
  client = mock;
}

export function getClient() {
  return client;
}

/**
 * Executes a series of operations.
 * It ensures the client is created first and assigned to the 'client' variable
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
 * Prompt the model's chat interface to respond
 * @example
 * prompt(`Filter these emails and pick out the most urgent: ${JSON.stringify($.data)}`, {
 *   model: 'llama3.2',
 * });
 * @public
 * @function
 * @param {string} message - The prompt
 * @param {PromptOptions} options - Model (required), Response Format and other parameters (https://platform.openai.com/docs/api-reference/chat/create)
 * @returns {operation}
 */
export function prompt(message, options) {
  return async state => {
    const [resolvedMessage, resolvedOpts] = expandReferences(
      state,
      message,
      options,
    );

    if (!resolvedOpts?.model) {
      throw new Error(
        'prompt() requires a model, i.e., prompt(message, { model: "llama3.2" })',
      );
    }

    const payload = {
      messages: [{ role: 'user', content: resolvedMessage }],
      ...resolvedOpts,
    };

    const msg = await client.chat.completions.create(payload);
    console.log('√ Prompt operation completed');
    return composeNextState(state, msg);
  };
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
