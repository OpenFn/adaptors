# OpiCalc OpenFn adaptor

Use the OpiCalc Clinical & Drug API from OpenFn jobs. An OpiCalc API key and the appropriate plan are required. Get a key at https://www.opicalc.com/developers.

## Configuration

Set `apiKey` in the OpenFn credential configuration. Keep it out of job code and logs.

## Example

```js
searchDrugs('amoxicillin');
```

Other operations include `getDrug`, `checkInteraction`, `searchGuidelines` and `computeCalculator`. Consult https://www.opicalc.com/developers/docs for input schemas and access requirements. Use non-identifying inputs. An absent interaction result does not establish clinical safety.

## Development

Build and test from the OpenFn adaptors monorepo using `pnpm build` and `pnpm test`.
