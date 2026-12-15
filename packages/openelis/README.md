# language-openelis <img src='./assets/square.png' width="30" height="30"/>

An OpenFn **_adaptor_** for building integration jobs for use with the
openelis API.

## Documentation

View the
[docs site](https://docs.openfn.org/adaptors/packages/openelis-docs) for
full technical documentation.

### Configuration

View the
[configuration-schema](https://docs.openfn.org/adaptors/packages/openelis-configuration-schema/)
for required and optional `configuration` properties.

## REST and FHIR in one job

OpenELIS exposes a REST API and a FHIR R4 API on the same host. Use `http.*`
for the REST API and `fhir.*` for the FHIR API. Both use the same
`configuration` (`baseUrl`, `username`, `password`).

See the
[OpenELIS Global FHIR API guide](https://digi-uw.github.io/openelis-global2-fhir-ig/en/api.html)
for the resources and search parameters the FHIR API supports.

```js
http.get('home-dashboard/ORDERS_IN_PROGRESS');

// Fetches every page and returns one Bundle in state.data
fhir.get('Patient', {
  _lastUpdated: 'gt2026-11-01T00:00:00Z',
  _sort: '_lastUpdated',
  _count: 50,
});

fhir.create('Observation', state => state.data.observation);
```

Pass `_getpagesoffset` to `fhir.get` to fetch a single page instead of the
full result set.

## Development

Clone the [adaptors monorepo](https://github.com/OpenFn/adaptors). Follow the
"Getting Started" guide inside to get set up.

Run tests using `pnpm run test` or `pnpm run test:watch`

Build the project using `pnpm build`.

To build _only_ the docs run `pnpm build docs`.
