# MySQL integration test helpers

Tools for running the integration tests against a real MySQL. Unit tests
(`pnpm test`) don't use anything here.

Run every command from `packages/mysql`.

## TLS tests (`test/integration-ssl.js`)

```bash
pnpm test:integration:ssl:up     # generate certs and start a TLS-only MySQL
pnpm test:integration:ssl        # run the tests
pnpm test:integration:ssl:down   # stop and remove the container
```

- Needs Docker and `openssl`.
- The server listens on port 3306. If that port is taken, set `MYSQL_PORT`
  for both the `up` and test commands, e.g. `MYSQL_PORT=3307`.
- The database is held in memory, so each `up` starts from scratch.
- The default test login is set in `docker-compose.yml`. To use a different
  one, export `MYSQL_USER`, `MYSQL_PASSWORD` and `MYSQL_DATABASE` before
  running `up` and the tests. Docker Compose also reads a `.env` file in this
  folder if one exists.

## Plain integration tests (`test/integration.js`)

These run against any MySQL, with or without TLS. Put the connection details in
`tmp/creds.json`, or in a JSON file named by `MYSQL_CREDS`:

```json
{
  "host": "localhost",
  "port": 3306,
  "user": "<user>",
  "password": "<password>",
  "database": "<database>",
  "ssl": true,
  "ca": "<contents of certs/ca.pem>"
}
```

Leave out `ssl` and `ca` for a server without TLS. Then:

```bash
pnpm test:integration:seed   # create the tables and reset the test rows
pnpm test:integration
```

## Files

- `docker-compose.yml`: a MySQL 8.4 server that only accepts TLS connections.
- `generate-certs.sh`: writes a test CA, a server certificate (for `localhost`
  and `127.0.0.1`) and a client certificate to `certs/`. `certs/` is
  gitignored; run the script again to make new ones.
- `init.sh`: runs when the server first starts. It makes TLS required for
  `MYSQL_USER` and creates `app_x509`, a user that must also present the
  client certificate.
- `seed-integration.js`: creates the tables `test/integration.js` needs and
  resets `test_order`.
