// TLS integration tests against a throwaway TLS-only MySQL in Docker.
//
//   pnpm test:integration:ssl:up    # generate certs and start MySQL
//   pnpm test:integration:ssl
//   pnpm test:integration:ssl:down
//
// Set MYSQL_PORT if 3306 is taken.
import fs from 'node:fs';
import net from 'node:net';
import { expect } from 'chai';
import mysql from 'mysql2/promise';
import { execute, sql } from '../src/Adaptor.js';
import { connectionOptions } from '../src/Utils.js';

const pem = name =>
  fs.readFileSync(new URL(`./helpers/certs/${name}`, import.meta.url), 'utf8');

const base = {
  host: 'localhost',
  port: Number(process.env.MYSQL_PORT ?? 3306),
  user: process.env.MYSQL_USER ?? 'admin',
  password: process.env.MYSQL_PASSWORD ?? 'admin',
  database: process.env.MYSQL_DATABASE ?? 'test',
  ssl: true,
  ca: pem('ca.pem'),
};

const cipherQuery = sql(`SHOW SESSION STATUS LIKE 'Ssl_cipher'`);

const run = configuration => execute(cipherQuery)({ configuration });

const expectRejected = async (configuration, pattern) => {
  let error;
  try {
    await run(configuration);
  } catch (e) {
    error = e;
  }
  expect(error, 'expected the connection to fail').to.exist;
  expect(error.message).to.match(/^Unable to connect to database: /);
  expect(error.message).to.match(pattern);
};

describe('ssl', function () {
  this.timeout(2e4);

  it('connects to a DNS host with the CA and verifies its identity', async () => {
    const { data } = await run(base);
    expect(data.result[0].Value).to.not.be.empty;
  });

  it('connects to an IP host with the CA', async () => {
    const { data } = await run({ ...base, host: '127.0.0.1' });
    expect(data.result[0].Value).to.not.be.empty;
  });

  it('rejects a server whose certificate is not signed by a trusted CA', async () => {
    const { ca, ...noCa } = base;
    await expectRejected(noCa, /self[- ]signed certificate/);
  });

  it('connects without the CA when allowSelfSignedCert is set', async () => {
    const { ca, ...noCa } = base;
    const { data } = await run({ ...noCa, allowSelfSignedCert: true });
    expect(data.result[0].Value).to.not.be.empty;
  });

  it('rejects a certificate issued for another hostname', async () => {
    // The adaptor dials `host`, so route a name outside the certificate's SANs
    // to the local server through mysql2's `stream` option.
    const configuration = { ...base, host: 'not-in-cert.example' };
    let error;
    try {
      const connection = await mysql.createConnection({
        ...connectionOptions(configuration),
        stream: net.connect(base.port, '127.0.0.1'),
      });
      await connection.end();
    } catch (e) {
      error = e;
    }
    expect(error, 'expected the connection to fail').to.exist;
    expect(error.message).to.match(/does not match certificate's altnames/);
  });

  it('requires a client certificate for a REQUIRE X509 user', async () => {
    // Log in with the certificate first: MySQL also says "Access denied" when
    // the user does not exist, so the rejection alone proves nothing.
    const x509 = { ...base, user: 'app_x509' };
    const { data } = await run({
      ...x509,
      cert: pem('client-cert.pem'),
      key: pem('client-key.pem'),
    });
    expect(data.result[0].Value).to.not.be.empty;

    await expectRejected(x509, /Access denied/);
  });
});
