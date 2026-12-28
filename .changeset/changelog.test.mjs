import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const changelog = require('./changelog.cjs');

test('getReleaseLine omits git commit hash from single-line summary', async () => {
  const line = await changelog.getReleaseLine({
    summary: 'Add ssl option for TLS connections',
    commit: 'abc1234567890',
  });

  assert.equal(line, '- Add ssl option for TLS connections');
  assert.doesNotMatch(line, /abc1234/);
});

test('getReleaseLine preserves multi-line summaries without commit hash', async () => {
  const line = await changelog.getReleaseLine({
    summary: 'Fix pagination bug\nDetails line one\nDetails line two  ',
    commit: 'def5678901234',
  });

  assert.equal(
    line,
    '- Fix pagination bug\n  Details line one\n  Details line two'
  );
  assert.doesNotMatch(line, /def5678/);
});

test('getDependencyReleaseLine omits commit hashes and deduplicates header', async () => {
  const line = await changelog.getDependencyReleaseLine(
    [{ commit: '1111111' }, { commit: '2222222' }],
    [
      { name: '@openfn/language-common', newVersion: '2.1.0' },
      { name: '@openfn/language-http', newVersion: '3.0.1' },
    ]
  );

  assert.equal(
    line,
    [
      '- Updated dependencies',
      '  - @openfn/language-common@2.1.0',
      '  - @openfn/language-http@3.0.1',
    ].join('\n')
  );
  assert.doesNotMatch(line, /1111111|2222222/);
});

test('getDependencyReleaseLine returns empty string when no dependencies updated', async () => {
  const line = await changelog.getDependencyReleaseLine(
    [{ commit: '1111111' }],
    []
  );

  assert.equal(line, '');
});
