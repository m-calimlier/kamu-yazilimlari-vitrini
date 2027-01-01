const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function harness(initialCount = 25) {
  let stored = { count: initialCount, recentVisits: [] };
  let version = 1;
  class PreconditionFailed extends Error {}
  const sdk = {
    BlobPreconditionFailedError: PreconditionFailed,
    async get() {
      return { stream: new Response(JSON.stringify(stored)).body, blob: { etag: `W/"v${version}"` } };
    },
    async put(_path, body, options) {
      if (options.ifMatch !== `"v${version}"`) throw new PreconditionFailed();
      stored = JSON.parse(body);
      version++;
    },
  };
  const context = { module: { exports: {} }, require: () => sdk, Response, console };
  vm.runInNewContext(fs.readFileSync(require.resolve('../api/visits'), 'utf8'), context);
  const invoke = async (method, visitId) => {
    const response = { setHeader() {}, status(code) { this.code = code; return this; }, json(value) { this.body = value; return this; } };
    await context.module.exports({ method, body: { visitId } }, response);
    return response;
  };
  return { invoke, stored: () => stored };
}

test('counter uses requested baseline and increments each new visit once', async () => {
  const h = harness();
  const one = '11111111-1111-4111-8111-111111111111';
  const two = '22222222-2222-4222-8222-222222222222';
  assert.equal((await h.invoke('GET')).body.count, 215);
  assert.equal((await h.invoke('POST', one)).body.count, 216);
  assert.equal((await h.invoke('POST', one)).body.count, 216);
  assert.equal((await h.invoke('POST', two)).body.count, 217);
  assert.equal((await h.invoke('GET')).body.count, 217);
  assert.equal(h.stored().recentVisits.length, 2);
});

test('existing counts above baseline are never reduced', async () => {
  const h = harness(300);
  assert.equal((await h.invoke('POST', '11111111-1111-4111-8111-111111111111')).body.count, 301);
});
