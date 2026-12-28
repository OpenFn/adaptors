const assert = require('node:assert/strict');
const test = require('node:test');

const { getMessage } = require('../src/index.js');

const makePackages = count =>
  Array.from({ length: count }, (_, i) => ({
    name: `@openfn/language-pkg-${i + 1}`,
    version: `1.0.${i}`,
  }));

const getLines = message => {
  const text = message.attachments[0].blocks[0].text.text;
  assert.ok(text.startsWith('```') && text.endsWith('```'));
  return text.slice(3, -3).split('\n');
};

test('lists all releases when there are 10 or fewer', () => {
  const message = getMessage({ publishedPackages: makePackages(10) });
  const lines = getLines(message);

  assert.equal(lines.length, 10);
  assert.match(lines[0], /@openfn\/language-pkg-1$/);
  assert.match(lines[9], /@openfn\/language-pkg-10$/);
});

test('keeps all first 10 releases and uses singular label for 11 releases', () => {
  const message = getMessage({ publishedPackages: makePackages(11) });
  const lines = getLines(message);

  assert.equal(lines.length, 11);
  assert.match(lines[9], /@openfn\/language-pkg-10$/);
  assert.equal(lines[10], '... and 1 other version');
});

test('truncates large release batches accurately without dropping the 10th entry', () => {
  const message = getMessage({ publishedPackages: makePackages(35) });
  const lines = getLines(message);

  assert.equal(lines.length, 11);
  assert.match(lines[0], /@openfn\/language-pkg-1$/);
  assert.match(lines[9], /@openfn\/language-pkg-10$/);
  assert.equal(lines[10], '... and 25 other versions');
});
