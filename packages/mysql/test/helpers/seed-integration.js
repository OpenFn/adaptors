// Prepares a database for test/integration.js: creates the tables and any
// missing columns, then resets test_order to a known set of rows.
//
//   pnpm test:integration:seed
//
// Uses the same configuration as the integration tests: tmp/creds.json, or the
// JSON file named by MYSQL_CREDS. Set `ssl` (and `ca`) there for a TLS server.
import fs from 'node:fs';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { connectionOptions } from '../../src/Utils.js';

const credsPath = path.resolve(process.env.MYSQL_CREDS ?? 'tmp/creds.json');
const configuration = JSON.parse(fs.readFileSync(credsPath, 'utf8'));

const tables = {
  test_order: {
    columns: {
      order_id: 'INT NOT NULL',
      specimen_source: 'VARCHAR(255)',
      laterality: 'VARCHAR(50)',
      clinical_history: 'TEXT',
      frequency: 'VARCHAR(50)',
      number_of_repeats: 'INT',
      location: 'VARCHAR(255)',
    },
    // No AUTO_INCREMENT: the insert test expects insertId 0
    key: 'PRIMARY KEY (order_id)',
  },
  users: {
    columns: {
      id: 'INT NOT NULL AUTO_INCREMENT',
      name: 'VARCHAR(255)',
      address: 'VARCHAR(255)',
    },
    key: 'PRIMARY KEY (id)',
  },
};

// Orders 1 and 2 must match the upsertMany test exactly, so that it reports
// two unchanged duplicates. 22 and 123 are read by the sql tests.
const orders = [
  [1, 'Urine', 'right', 'Diabetic', 'Daily', 2, 'Los Angeles'],
  [2, 'Blood', 'left', 'Hypertensive', 'Weekly', 1, 'Chicago'],
  [22, 'Blood', 'left', 'No known allergies', 'Once', 1, 'New York'],
  [123, 'Saliva', 'right', 'Asthmatic', 'Monthly', 3, 'New York'],
  [188, 'Blood', 'Right', 'Mild fever', 'Twice', 1, 'Manzese Hospital'],
];

const ensureTable = async (connection, table, { columns, key }) => {
  const definition = Object.entries(columns)
    .map(([name, type]) => `\`${name}\` ${type}`)
    .concat(key)
    .join(', ');
  await connection.query(`CREATE TABLE IF NOT EXISTS \`${table}\` (${definition})`);

  const [existing] = await connection.query(
    `SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [table]
  );
  const present = new Set(existing.map(c => c.name));
  for (const [name, type] of Object.entries(columns)) {
    if (!present.has(name)) {
      await connection.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${name}\` ${type}`);
      console.log(`Added column ${table}.${name}`);
    }
  }
};

const ensureUniqueOrderId = async connection => {
  const [indexes] = await connection.query(
    `SELECT 1 FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'test_order'
       AND COLUMN_NAME = 'order_id' AND NON_UNIQUE = 0 AND SEQ_IN_INDEX = 1`
  );
  if (!indexes.length) {
    await connection.query(
      'ALTER TABLE `test_order` ADD UNIQUE KEY `test_order_order_id` (`order_id`)'
    );
    console.log('Added unique key on test_order.order_id');
  }
};

const connection = await mysql.createConnection(
  connectionOptions(configuration)
);

try {
  for (const [table, definition] of Object.entries(tables)) {
    await ensureTable(connection, table, definition);
  }
  await ensureUniqueOrderId(connection);

  // Reset test_order so reruns are deterministic: the insert test adds a
  // random order_id each run, and order 0 would match the sqli test.
  const ids = orders.map(([id]) => id);
  await connection.query('DELETE FROM `test_order` WHERE order_id NOT IN (?)', [
    ids,
  ]);
  await connection.query(
    `INSERT INTO \`test_order\` (${Object.keys(tables.test_order.columns)
      .map(c => `\`${c}\``)
      .join(', ')}) VALUES ?
     ON DUPLICATE KEY UPDATE
       specimen_source = VALUES(specimen_source),
       laterality = VALUES(laterality),
       clinical_history = VALUES(clinical_history),
       frequency = VALUES(frequency),
       number_of_repeats = VALUES(number_of_repeats),
       location = VALUES(location)`,
    [orders]
  );
  console.log(`Seeded ${orders.length} rows into test_order`);
} finally {
  await connection.end();
}
