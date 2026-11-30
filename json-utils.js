// Pure helpers with no DOM access. Loaded by index.html as a plain script
// (so the page still works when opened straight from disk) and by the tests in Node.

// Split text into top-level JSON values. Handles NDJSON (one value per line)
// and pretty-printed values one after another (e.g. our own Format output).
function splitJSONValues(text) {
    const chunks = [];
    let i = 0;
    const n = text.length;

    while (i < n) {
        while (i < n && /\s/.test(text[i])) i++;
        if (i >= n) break;

        const start = i;
        const first = text[i];

        if (first === '{' || first === '[') {
            let depth = 0;
            let inString = false;
            for (; i < n; i++) {
                const ch = text[i];
                if (inString) {
                    if (ch === '\\') i++;
                    else if (ch === '"') inString = false;
                } else if (ch === '"') {
                    inString = true;
                } else if (ch === '{' || ch === '[') {
                    depth++;
                } else if (ch === '}' || ch === ']') {
                    depth--;
                    if (depth === 0) { i++; break; }
                }
            }
        } else if (first === '"') {
            for (i++; i < n; i++) {
                if (text[i] === '\\') i++;
                else if (text[i] === '"') { i++; break; }
            }
        } else {
            // Number, true, false, null, or garbage: read to the end of the line.
            while (i < n && text[i] !== '\n') i++;
        }

        const line = text.slice(0, start).split('\n').length;
        chunks.push({ text: text.slice(start, i).trim(), line });
    }
    return chunks;
}

// Returns { values, multiple } or throws an Error with a readable message.
function parseInput(text) {
    try {
        return { values: [JSON.parse(text)], multiple: false };
    } catch (wholeError) {
        const chunks = splitJSONValues(text);
        if (chunks.length < 2) {
            throw wholeError;
        }
        const values = chunks.map((chunk, index) => {
            try {
                return JSON.parse(chunk.text);
            } catch (e) {
                throw new Error(`Record ${index + 1} (line ${chunk.line}): ${e.message}`);
            }
        });
        return { values, multiple: true };
    }
}

// JSONPath (RFC 9535) for a list of keys: array indexes are numbers, object keys are strings.
// Dot form only for plain names; anything else, including keys with "$" like "$ref", is quoted.
// ['users', 3, 'first name', '$ref'] -> $.users[3]["first name"]["$ref"]
function formatPath(path) {
    return '$' + path.map(key => {
        if (typeof key === 'number') return `[${key}]`;
        if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) return '.' + key;
        return `[${JSON.stringify(key)}]`;
    }).join('');
}

// How the tree shows a primitive value, without the quotes around strings:
// strings keep their JSON escapes (\n, \", \\). Containers have no text of their own.
function displayValueText(value) {
    if (value !== null && typeof value === 'object') return null;
    if (typeof value === 'string') return JSON.stringify(value).slice(1, -1);
    return String(value);
}

function escapeRegExp(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Case-insensitive literal match (no regex syntax). Returns null for an empty query.
function createSearchRegex(query, flags = 'i') {
    if (!query) return null;
    return new RegExp(escapeRegExp(query), flags);
}

// For highlighting value text as the tree shows it. A value matches if its real text
// or its displayed (escaped) text contains the query, so the highlight looks for both
// the query as typed and the query as it appears once escaped: C:\temp -> C:\\temp.
function createDisplayHighlightRegex(query) {
    if (!query) return null;
    const forms = [...new Set([JSON.stringify(query).slice(1, -1), query])]
        .sort((a, b) => b.length - a.length)
        .map(escapeRegExp);
    return new RegExp(forms.join('|'), 'gi');
}

// Every node whose object key or primitive value contains the query, in document order.
// Strings match on their real text (what Copy value gives) or on the escaped text the
// tree shows, so both C:\temp and C:\\temp find "C:\\temp".
// Array indexes are not matched, so searching "1" doesn't hit every second item.
// Each match is { record, path }, where record is the index of the top-level value.
function findMatches(values, query) {
    const regex = createSearchRegex(query);
    const matches = [];
    if (!regex) return matches;

    const valueMatches = value => {
        if (value !== null && typeof value === 'object') return false;
        if (typeof value === 'string') return regex.test(value) || regex.test(displayValueText(value));
        return regex.test(String(value));
    };

    const walk = (value, path, record, key) => {
        const keyMatches = typeof key === 'string' && regex.test(key);
        if (keyMatches || valueMatches(value)) {
            matches.push({ record, path });
        }
        if (Array.isArray(value)) {
            value.forEach((child, i) => walk(child, [...path, i], record, i));
        } else if (value !== null && typeof value === 'object') {
            Object.entries(value).forEach(([k, child]) => walk(child, [...path, k], record, k));
        }
    };

    values.forEach((value, record) => walk(value, [], record, null));
    return matches;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        splitJSONValues, parseInput, formatPath, displayValueText,
        createSearchRegex, createDisplayHighlightRegex, findMatches,
    };
}
