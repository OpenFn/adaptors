# language-openai-compatible <img src='./assets/square.png' width="30" height="30"/>

An OpenFn **_adaptor_** for any LLM server that speaks the OpenAI Chat
Completions API: self-hosted models (Ollama, vLLM, LiteLLM) and compatible
providers (OpenRouter, Groq, Mistral and others).

## Documentation

View the
[docs site](https://docs.openfn.org/adaptors/packages/openai-compatible-docs)
for full technical documentation.

### Configuration

View the
[configuration-schema](https://docs.openfn.org/adaptors/packages/openai-compatible-configuration-schema/)
for required and optional `configuration` properties.

Example `baseUrl` values: Ollama `http://localhost:11434/v1` (no `apiKey`
needed), vLLM `http://<host>:8000/v1`, OpenRouter
`https://openrouter.ai/api/v1`.

Don't expose an unauthenticated model server to the internet: put it behind a
reverse proxy with auth or an IP allowlist, and use https.

### An example expression using the `prompt` function

```js
prompt('Write me a poem about tables and chairs.', { model: 'llama3.2' });
```

## Development

Clone the [adaptors monorepo](https://github.com/OpenFn/adaptors). Follow the
"Getting Started" guide inside to get set up.

Run tests using `pnpm run test` or `pnpm run test:watch`

Build the project using `pnpm build`.

To build _only_ the docs run `pnpm build docs`.
