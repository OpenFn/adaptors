import { expect } from 'chai';
import { connectionOptions, sslOptions } from '../src/Utils.js';

describe('sslOptions', () => {
  it('returns undefined when ssl is not set', () => {
    expect(sslOptions({ host: 'db.example.com' })).to.be.undefined;
    expect(sslOptions({ host: 'db.example.com', ssl: false })).to.be.undefined;
    expect(sslOptions()).to.be.undefined;
  });

  it('verifies the certificate chain and hostname for a DNS host', () => {
    expect(sslOptions({ host: 'db.example.com', ssl: true })).to.eql({
      ca: undefined,
      cert: undefined,
      key: undefined,
      rejectUnauthorized: true,
      verifyIdentity: true,
    });
  });

  it('verifies only the certificate chain for an IPv4 host', () => {
    const options = sslOptions({ host: '10.0.0.5', ssl: true });
    expect(options.rejectUnauthorized).to.be.true;
    expect(options.verifyIdentity).to.be.false;
  });

  it('verifies only the certificate chain for an IPv6 host', () => {
    const options = sslOptions({ host: '::1', ssl: true });
    expect(options.rejectUnauthorized).to.be.true;
    expect(options.verifyIdentity).to.be.false;
  });

  it('disables all certificate checks with allowSelfSignedCert', () => {
    const options = sslOptions({
      host: 'db.example.com',
      ssl: true,
      allowSelfSignedCert: true,
    });
    expect(options.rejectUnauthorized).to.be.false;
    expect(options.verifyIdentity).to.be.false;
  });

  it('ignores allowSelfSignedCert when ssl is not set', () => {
    expect(sslOptions({ host: 'db.example.com', allowSelfSignedCert: true })).to
      .be.undefined;
  });

  it('passes ca, cert and key through', () => {
    const options = sslOptions({
      host: 'db.example.com',
      ssl: true,
      ca: 'CA PEM',
      cert: 'CERT PEM',
      key: 'KEY PEM',
    });
    expect(options).to.include({
      ca: 'CA PEM',
      cert: 'CERT PEM',
      key: 'KEY PEM',
    });
  });
});

describe('connectionOptions', () => {
  it('passes only mysql2 options, with ssl built from the configuration', () => {
    const options = connectionOptions({
      host: 'db.example.com',
      port: 3306,
      user: 'u',
      password: 'p',
      database: 'd',
      ssl: true,
      ca: 'CA PEM',
      allowSelfSignedCert: false,
    });
    expect(options).to.have.all.keys(
      'host',
      'port',
      'user',
      'password',
      'database',
      'ssl'
    );
    expect(options.ssl).to.include({ ca: 'CA PEM', rejectUnauthorized: true });
  });

  it('leaves ssl undefined by default', () => {
    expect(connectionOptions({ host: 'db.example.com' }).ssl).to.be.undefined;
    expect(connectionOptions().ssl).to.be.undefined;
  });
});
