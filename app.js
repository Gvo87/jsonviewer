// Page behavior. Parsing, paths and search matching live in json-utils.js.

const PLACEHOLDER = 'Paste your JSON here... (Your code is not stored anywhere - processing happens in your browser)';
const jsonInput = document.getElementById('jsonInput');
const treeView = document.getElementById('treeView');
const searchInput = document.getElementById('treeSearch');
const searchCount = document.getElementById('searchCount');
const pathBar = document.getElementById('pathBar');

jsonInput.placeholder = PLACEHOLDER;

// Tree state, reset every time the tree is rebuilt.
let treeRoots = [];        // top-level nodes; one per NDJSON record
let treeValues = [];
let treeMultiple = false;
let selectedNode = null;

// Search state.
let searchMatches = [];
let searchIndex = -1;
let searchedQuery = '';         // the query the current matches and highlights are for
let keyHighlightRegex = null;   // for <mark>ing keys, shown as-is
let valueHighlightRegex = null; // for <mark>ing values, shown with JSON escapes
let currentMatchNode = null;

function switchTab(tabName) {
    document.querySelectorAll('.tab-pane').forEach(tab => {
        tab.classList.toggle('active', tab.id === tabName + 'Tab');
    });
    document.querySelectorAll('.tab-buttons button[data-tab]').forEach(button => {
        button.classList.toggle('active', button.dataset.tab === tabName);
    });
    if (tabName === 'view') {
        updateView();
    }
}

function isViewActive() {
    return document.getElementById('viewTab').classList.contains('active');
}

// ---------------------------------------------------------------------------
// Tree view
// ---------------------------------------------------------------------------

// The View tab is a collapsible tree built from the current textarea contents.
function updateView() {
    treeView.replaceChildren();
    treeRoots = [];
    treeValues = [];
    treeMultiple = false;
    selectNode(null);

    const text = jsonInput.value.trim();
    if (!text) {
        treeView.append(createElement('p', 'tree-message', 'Nothing to show. Paste JSON in the Text tab.'));
        runSearch();
        return;
    }

    let parsed;
    try {
        parsed = parseInput(text);
    } catch (error) {
        treeView.append(createElement('p', 'tree-message tree-error', 'Invalid JSON: ' + error.message));
        runSearch();
        return;
    }

    treeValues = parsed.values;
    treeMultiple = parsed.multiple;
    const root = createElement('ul', 'tree');
    if (parsed.multiple) {
        treeRoots = parsed.values.map((value, i) => createNode(`Record ${i + 1}`, 'record', value, false, [], i));
    } else {
        treeRoots = [createNode(null, null, parsed.values[0], true, [], 0)];
    }
    root.append(...treeRoots);
    treeView.append(root);
    runSearch();
}

// Builds DOM with textContent only, so string values are never rendered as HTML.
function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

function describeContainer(value) {
    if (Array.isArray(value)) {
        const n = value.length;
        return n === 0 ? '[]' : `[ ] ${n} ${n === 1 ? 'item' : 'items'}`;
    }
    const n = Object.keys(value).length;
    return n === 0 ? '{}' : `{ } ${n} ${n === 1 ? 'key' : 'keys'}`;
}

// A span whose text the search can highlight. `isValue` picks the value highlighter,
// which also finds the escaped form of the query. `wrap` is put around the text
// without being searched (the quotes around strings).
function createSearchableSpan(className, text, isValue, wrap = '') {
    const span = createElement('span', className + ' searchable');
    span.searchText = text;
    span.isValue = isValue;
    span.wrapText = wrap;
    renderHighlights(span);
    return span;
}

function renderHighlights(span) {
    const text = span.searchText;
    const regex = span.isValue ? valueHighlightRegex : keyHighlightRegex;
    const parts = [];
    let last = 0;
    if (regex) {
        for (const match of text.matchAll(regex)) {
            if (match.index > last) parts.push(document.createTextNode(text.slice(last, match.index)));
            parts.push(createElement('mark', null, match[0]));
            last = match.index + match[0].length;
        }
    }
    if (last < text.length) parts.push(document.createTextNode(text.slice(last)));
    span.replaceChildren(span.wrapText, ...parts, span.wrapText);
}

// One tree node. Children are built the first time a node is opened,
// so large documents stay fast. `path` is the list of keys from the record's root.
function createNode(key, keyKind, value, open, path, record) {
    const node = createElement('li', 'node');
    const row = createElement('div', 'row');
    node.append(row);
    node.row = row;
    node.jsonValue = value; // not .value: <li> already has a numeric value property
    node.path = path;
    node.record = record;

    const isContainer = value !== null && typeof value === 'object';
    const isArray = Array.isArray(value);
    const entries = isContainer ? (isArray ? value.map((v, i) => [i, v]) : Object.entries(value)) : [];
    const hasChildren = entries.length > 0;

    const toggle = hasChildren
        ? createElement('button', 'toggle')
        : createElement('span', 'toggle-spacer');
    row.append(toggle);

    if (key !== null) {
        // Object keys are searchable; array indexes and record labels are not.
        const keySpan = keyKind
            ? createElement('span', 'key key-' + keyKind, key)
            : createSearchableSpan('key', key, false);
        row.append(keySpan, createElement('span', 'colon', ': '));
    }

    if (isContainer) {
        row.append(createElement('span', 'summary', describeContainer(value)));
    } else {
        const type = value === null ? 'null' : typeof value;
        row.append(createSearchableSpan('value value-' + type, displayValueText(value), true, type === 'string' ? '"' : ''));
    }

    if (hasChildren) {
        let children = null;
        const childrenByKey = new Map();
        node.setOpen = function(isOpen) {
            if (isOpen && !children) {
                children = createElement('ul', 'children');
                entries.forEach(([k, v]) => {
                    const child = createNode(String(k), isArray ? 'index' : null, v, false, [...path, k], record);
                    childrenByKey.set(String(k), child);
                    children.append(child);
                });
                node.append(children);
            }
            if (children) children.hidden = !isOpen;
            node.classList.toggle('open', isOpen);
            toggle.setAttribute('aria-expanded', String(isOpen));
            toggle.setAttribute('aria-label', isOpen ? 'Collapse' : 'Expand');
        };
        // Opens this node (building its children if needed) and returns one child.
        node.childByKey = function(childKey) {
            node.setOpen(true);
            return childrenByKey.get(String(childKey));
        };
        row.classList.add('expandable');
        node.setOpen(open);
    }

    // The arrow always toggles. Elsewhere on the row, a click selects the node and opens it
    // if it's closed; it only closes an open node that was already selected, so selecting
    // a node (to copy its path or value) never collapses it.
    row.addEventListener('click', event => {
        const wasSelected = selectedNode === node;
        selectNode(node);
        if (!node.setOpen) return;
        const isOpen = node.classList.contains('open');
        if (event.target.closest('.toggle') || !isOpen || wasSelected) {
            node.setOpen(!isOpen);
        }
    });
    return node;
}

function expandAll() {
    const open = node => {
        if (!node.setOpen) return;
        node.setOpen(true);
        node.querySelectorAll(':scope > .children > .node').forEach(open);
    };
    treeRoots.forEach(open);
}

function collapseAll() {
    treeView.querySelectorAll('.node.open').forEach(node => node.setOpen(false));
    // Keep a single root open so its keys stay visible.
    if (treeRoots.length === 1 && treeRoots[0].setOpen) treeRoots[0].setOpen(true);
}

// Opens every level down to a path and returns the node there.
function revealNode(record, path) {
    let node = treeRoots[record];
    for (const key of path) {
        if (!node || !node.childByKey) return null;
        node = node.childByKey(key);
    }
    return node || null;
}

// ---------------------------------------------------------------------------
// Selected node: path bar with Copy path / Copy value
// ---------------------------------------------------------------------------

function selectNode(node) {
    if (selectedNode) selectedNode.row.classList.remove('selected');
    selectedNode = node;
    if (!node) {
        pathBar.hidden = true;
        return;
    }
    node.row.classList.add('selected');
    document.getElementById('selectedRecord').textContent = treeMultiple ? `Record ${node.record + 1}` : '';
    document.getElementById('selectedPath').textContent = formatPath(node.path);
    pathBar.hidden = false;
}

async function copyToClipboard(text, button) {
    try {
        await navigator.clipboard.writeText(text);
        // Remember the real label once, so a quick second click can't make "Copied!" stick.
        const label = button.dataset.label || (button.dataset.label = button.textContent);
        button.textContent = 'Copied!';
        button.disabled = true;
        setTimeout(() => {
            button.textContent = label;
            button.disabled = false;
        }, 1200);
    } catch (error) {
        alert('Failed to copy: ' + error.message);
    }
}

function copySelectedPath(button) {
    if (selectedNode) copyToClipboard(formatPath(selectedNode.path), button);
}

// Strings are copied as plain text; everything else as JSON.
function copySelectedValue(button) {
    if (!selectedNode) return;
    const value = selectedNode.jsonValue;
    copyToClipboard(typeof value === 'string' ? value : JSON.stringify(value, null, 2), button);
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

// Re-runs the current query against the current tree and jumps to the first match.
function runSearch() {
    const query = searchInput.value;
    searchedQuery = query;
    keyHighlightRegex = createSearchRegex(query, 'gi');
    valueHighlightRegex = createDisplayHighlightRegex(query);
    searchMatches = findMatches(treeValues, query);
    treeView.querySelectorAll('.searchable').forEach(renderHighlights);
    setCurrentMatch(null);
    searchIndex = -1;
    if (searchMatches.length > 0) {
        goToMatch(0);
    } else {
        updateSearchCount();
    }
}

function goToMatch(index) {
    if (searchMatches.length === 0) return;
    searchIndex = (index + searchMatches.length) % searchMatches.length;
    const match = searchMatches[searchIndex];
    const node = revealNode(match.record, match.path);
    if (node) {
        setCurrentMatch(node);
        selectNode(node);
        node.row.scrollIntoView({ block: 'nearest' });
    }
    updateSearchCount();
}

function setCurrentMatch(node) {
    if (currentMatchNode) currentMatchNode.row.classList.remove('current-match');
    currentMatchNode = node;
    if (node) node.row.classList.add('current-match');
}

function updateSearchCount() {
    if (!searchInput.value) {
        searchCount.textContent = '';
    } else if (searchMatches.length === 0) {
        searchCount.textContent = 'No matches';
    } else {
        searchCount.textContent = `${searchIndex + 1} of ${searchMatches.length}`;
    }
    document.getElementById('searchPrev').disabled = searchMatches.length === 0;
    document.getElementById('searchNext').disabled = searchMatches.length === 0;
}

let searchTimer = null;
searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(runSearch, 150);
});

searchInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
        e.preventDefault();
        clearTimeout(searchTimer);
        // Catch up on a query typed less than 150ms ago before moving.
        if (searchInput.value !== searchedQuery) {
            runSearch();
        } else {
            goToMatch(searchIndex + (e.shiftKey ? -1 : 1));
        }
    } else if (e.key === 'Escape') {
        searchInput.value = '';
        runSearch();
    }
});

document.getElementById('searchPrev').addEventListener('click', () => goToMatch(searchIndex - 1));
document.getElementById('searchNext').addEventListener('click', () => goToMatch(searchIndex + 1));

// Ctrl+F / Cmd+F on the View tab searches the whole document, including
// collapsed levels the browser's own find can't see.
document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && isViewActive()) {
        e.preventDefault();
        searchInput.focus();
        searchInput.select();
    }
});

// ---------------------------------------------------------------------------
// Text actions
// ---------------------------------------------------------------------------

function setInput(text) {
    jsonInput.value = text;
    if (isViewActive()) updateView();
}

function transformInput(action, render) {
    const input = jsonInput.value.trim();
    if (!input) {
        alert(`Please enter JSON or NDJSON to ${action}`);
        return false;
    }

    try {
        const { values, multiple } = parseInput(input);
        setInput(render(values, multiple));
        return true;
    } catch (error) {
        alert('Invalid JSON: ' + error.message);
        return false;
    }
}

function formatJSON() {
    // Multiple records are pretty-printed with a blank line between them.
    transformInput('format', (values, multiple) =>
        values.map(v => JSON.stringify(v, null, 2)).join(multiple ? '\n\n' : ''));
}

function minifyJSON() {
    // Multiple records become NDJSON: one compact value per line.
    transformInput('minify', values =>
        values.map(v => JSON.stringify(v)).join('\n'));
}

async function pasteJSON() {
    try {
        const text = await navigator.clipboard.readText();
        setInput(text);
    } catch (error) {
        alert('Failed to paste: ' + error.message);
    }
}

async function copyJSON() {
    try {
        await navigator.clipboard.writeText(jsonInput.value);
    } catch (error) {
        alert('Failed to copy: ' + error.message);
    }
}

function clearJSON() {
    setInput('');
    jsonInput.placeholder = PLACEHOLDER;
    switchTab('text');
}

// ---------------------------------------------------------------------------
// Load from URL and modals
// ---------------------------------------------------------------------------

function showLoadModal() {
    document.getElementById('loadModal').style.display = 'block';
    document.getElementById('jsonUrl').focus();
}

function closeModal() {
    document.getElementById('loadModal').style.display = 'none';
    document.getElementById('jsonUrl').value = '';
}

async function loadJSON() {
    const url = document.getElementById('jsonUrl').value.trim();
    if (!url) {
        alert('Please enter a URL');
        return;
    }

    let data;
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        data = await response.text();
    } catch (error) {
        alert('Failed to load JSON: ' + error.message);
        return;
    }

    closeModal();
    setInput(data);

    // Format if it parses; otherwise leave the raw text for the user to inspect.
    let valid = true;
    try {
        parseInput(data.trim());
    } catch (e) {
        valid = false;
    }
    if (valid && data.trim()) {
        formatJSON();
    } else {
        switchTab('text');
    }
}

document.getElementById('jsonUrl').addEventListener('keydown', function(e) {
    if (e.key === 'Enter') {
        loadJSON();
    }
});

function showAboutModal() {
    document.getElementById('aboutModal').style.display = 'block';
}

function closeAboutModal() {
    document.getElementById('aboutModal').style.display = 'none';
}

// Click outside a modal to close it
window.addEventListener('click', function(event) {
    if (event.target.classList.contains('modal')) {
        if (event.target.id === 'loadModal') {
            closeModal();
        } else {
            event.target.style.display = 'none';
        }
    }
});

// Escape closes both modals
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        closeModal();
        closeAboutModal();
    }
});

// Hide the placeholder while typing, restore it when the box is empty
jsonInput.addEventListener('focus', function() {
    jsonInput.placeholder = '';
});
jsonInput.addEventListener('blur', function() {
    if (!jsonInput.value) {
        jsonInput.placeholder = PLACEHOLDER;
    }
});
