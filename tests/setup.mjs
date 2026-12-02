// Minimal browser stubs so the app's ES modules can run under Node.
const store = new Map();
globalThis.localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: k => { store.delete(k); },
    clear: () => store.clear()
};

globalThis.document = {
    createElement() {
        let text = '';
        return {
            set textContent(v) { text = v; },
            get innerHTML() {
                // Mirrors browser behaviour: & < > are escaped, quotes are not.
                return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            }
        };
    }
};

export function resetStorage() {
    store.clear();
}
