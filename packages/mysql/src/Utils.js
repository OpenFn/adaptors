import net from 'node:net';

/**
 * Build the mysql2 `ssl` connection option from the adaptor configuration.
 * Returns `undefined` when SSL is not enabled.
 *
 * The certificate chain and hostname are verified unless
 * `allowSelfSignedCert` is set. IP hosts get chain-only verification, because
 * mysql2 checks an IP host's certificate against "localhost".
 * @private
 * @param {object} configuration - the adaptor configuration
 * @returns {object|undefined}
 */
export const sslOptions = ({
  ssl,
  host,
  ca,
  cert,
  key,
  allowSelfSignedCert,
} = {}) => {
  if (!ssl) return undefined;

  const verify = !allowSelfSignedCert;
  return {
    ca,
    cert,
    key,
    rejectUnauthorized: verify,
    verifyIdentity: verify && !net.isIP(host),
  };
};

/**
 * Build the mysql2 connection options from the adaptor configuration.
 * @private
 * @param {object} configuration - the adaptor configuration
 * @returns {object}
 */
export const connectionOptions = (configuration = {}) => {
  const { host, port, user, password, database } = configuration;
  return {
    host,
    port,
    user,
    password,
    database,
    ssl: sslOptions(configuration),
  };
};
