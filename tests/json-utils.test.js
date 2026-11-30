// Run with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const {
    splitJSONValues, parseInput, formatPath, searchableValueText, findMatches,
} = require('../json-utils.js');

test('parseInput reads one pretty-printed value as a single document', () => {
    const result = parseInput('{\n  "a": 1,\n  "b": [1, 2]\n}');
    assert.equal(result.multiple, false);
    assert.deepEqual(result.values, [{ a: 1, b: [1, 2] }]);
});

test('parseInput reads NDJSON, including blank lines and primitives', () => {
    const result = parseInput('{"x":1}\n\n{"y":"a\\nb"}\n[1,2]\n42');
    assert.equal(result.multiple, true);
    assert.deepEqual(result.values, [{ x: 1 }, { y: 'a\nb' }, [1, 2], 42]);
});

test('parseInput reads its own Format output back (pretty records separated by blank lines)', () => {
    const formatted = '{\n  "x": 1\n}\n\n{\n  "y": [\n    1\n  ]\n}';
    assert.deepEqual(parseInput(formatted).values, [{ x: 1 }, { y: [1] }]);
});

test('parseInput names the failing record and line', () => {
    assert.throws(() => parseInput('{"x":1}\n{"y":}'), /^Error: Record 2 \(line 2\): /);
});

test('parseInput reports the normal parse error for a single broken value', () => {
    assert.throws(() => parseInput('{"a":'), SyntaxError);
});

test('splitJSONValues ignores brackets and escaped quotes inside strings', () => {
    const chunks = splitJSONValues('{"s":"}{["}\n{"t":"\\""}');
    assert.deepEqual(chunks.map(c => c.text), ['{"s":"}{["}', '{"t":"\\""}']);
    assert.deepEqual(chunks.map(c => c.line), [1, 2]);
});

test('formatPath writes JSONPath with dot, index and quoted-key segments', () => {
    assert.equal(formatPath([]), '$');
    assert.equal(formatPath(['users', 3, 'tags', 0]), '$.users[3].tags[0]');
    assert.equal(formatPath(['first name', 'a"b', '1st', '$ok']), '$["first name"]["a\\"b"]["1st"].$ok');
});

test('searchableValueText matches what the tree shows, without string quotes', () => {
    assert.equal(searchableValueText('say "hi"\n'), 'say \\"hi\\"\\n');
    assert.equal(searchableValueText(1.5), '1.5');
    assert.equal(searchableValueText(false), 'false');
    assert.equal(searchableValueText(null), 'null');
    assert.equal(searchableValueText({ a: 1 }), null);
});

test('findMatches finds keys and values case-insensitively, in document order', () => {
    const doc = { Name: 'x', users: [{ name: 'Ann' }, { email: 'ANNA@example.com' }], count: 3 };
    assert.deepEqual(findMatches([doc], 'name'), [
        { record: 0, path: ['Name'] },
        { record: 0, path: ['users', 0, 'name'] },
    ]);
    assert.deepEqual(findMatches([doc], 'ann'), [
        { record: 0, path: ['users', 0, 'name'] },
        { record: 0, path: ['users', 1, 'email'] },
    ]);
});

test('findMatches counts a node once when both its key and value match', () => {
    assert.deepEqual(findMatches([{ id: 'id-1' }], 'id'), [{ record: 0, path: ['id'] }]);
});

test('findMatches skips array indexes and container summaries', () => {
    assert.deepEqual(findMatches([[10, 20, 1]], '1'), [
        { record: 0, path: [0] },
        { record: 0, path: [2] },
    ]);
    assert.deepEqual(findMatches([{ a: [] }], 'items'), []);
});

test('findMatches treats regex characters literally and tracks NDJSON records', () => {
    assert.deepEqual(findMatches([{ p: 'a.b' }, { p: 'axb' }], 'a.b'), [{ record: 0, path: ['p'] }]);
    assert.deepEqual(findMatches([{ v: 1 }, { v: 2 }], '2'), [{ record: 1, path: ['v'] }]);
});

test('findMatches returns nothing for an empty query', () => {
    assert.deepEqual(findMatches([{ a: 1 }], ''), []);
});
