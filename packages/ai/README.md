# language-ai <img src='./assets/square.png' width="30" height="30"/>

An OpenFn **_adaptor_** for prompting AI models through one interface. It
supports any server with an OpenAI-compatible API: self-hosted models (Ollama,
vLLM), gateways (LiteLLM, OpenRouter) and OpenAI itself.

## Documentation

View the [docs site](https://docs.openfn.org/adaptors/packages/ai-docs) for
full technical documentation.

### Configuration

View the
[configuration-schema](https://docs.openfn.org/adaptors/packages/ai-configuration-schema/)
for required and optional `configuration` properties.

| Server     | `provider`          | `baseUrl`                      | `apiKey`    |
| ---------- | ------------------- | ------------------------------ | ----------- |
| Ollama     | `openai-compatible` | `http://localhost:11434/v1`    | none        |
| vLLM       | `openai-compatible` | `https://<host>:8000/v1`       | if set      |
| LiteLLM    | `openai-compatible` | `https://<host>:4000/v1`       | LiteLLM key |
| OpenRouter | `openai-compatible` | `https://openrouter.ai/api/v1` | required    |
| Anthropic  | `openai-compatible` | `https://api.anthropic.com/v1` | required    |
| OpenAI     | `openai`            | not needed                     | required    |

`provider` defaults to `openai-compatible`. Each provider uses the matching
[AI SDK](https://ai-sdk.dev) package, which handles that vendor's differences
(e.g. the token limit field OpenAI's reasoning models need).

Set `model` in the credential to switch models without editing jobs.

### Using Ollama

1. Pull the model on the Ollama machine: `ollama pull llama3.2`.
2. `localhost` means the machine running the workflow. If Ollama runs
   elsewhere, start it with `OLLAMA_HOST=0.0.0.0` and use that machine's
   address. From inside Docker, use `http://host.docker.internal:11434/v1`.
3. Ollama has no authentication. Don't expose it to the internet directly: put
   it behind a reverse proxy with auth and https, or an IP allowlist.
4. Ollama's default context length is small (4k tokens on most machines), and
   it can't be set per request. For long inputs, raise it on the server with
   `OLLAMA_CONTEXT_LENGTH=32000 ollama serve` or the Ollama app's settings.

Ollama's cloud models work too: use `https://ollama.com/v1` with an Ollama API
key.

### Using a gateway

With LiteLLM, `apiKey` is the gateway's own key, not a vendor key, and `model`
is a model alias from the gateway's config. `state.data.model` then holds the
alias, not the vendor model behind it.

### Example

```js
prompt('Summarise this report in two sentences: ' + $.data.report, {
  model: 'llama3.2',
});

fn(state => {
  console.log(state.data.text);
  return state;
});
```

`state.data` holds `{ text, model, usage, finishReason }`. Reasoning models'
thinking is removed from `text`.

## Development

Clone the [adaptors monorepo](https://github.com/OpenFn/adaptors). Follow the
"Getting Started" guide inside to get set up.

Run tests using `pnpm run test` or `pnpm run test:watch`

Run the integration tests against a real server by setting `AI_MODEL` and
either `AI_BASE_URL` or `AI_PROVIDER`, plus `AI_API_KEY` if the server needs
one:

```
AI_BASE_URL=http://localhost:11434/v1 AI_MODEL=llama3.2 pnpm test:integration
```

Build the project using `pnpm build`.

To build _only_ the docs run `pnpm build docs`.
