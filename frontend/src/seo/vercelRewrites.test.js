import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const config = JSON.parse(await readFile(new URL('../../vercel.json', import.meta.url), 'utf8'));

test('Vercel does not rewrite retired admin and client portal URLs', () => {
  const rewrites = config.rewrites || [];
  const privateRoutePrefixes = ['/admin', '/administracion', '/client-area', '/area-cliente'];

  assert.ok(
    rewrites.every(
      ({ source }) => !privateRoutePrefixes.some((prefix) => source.startsWith(prefix)),
    ),
  );
});
