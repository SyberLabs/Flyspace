import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// AGENTS.md: "Adapters never call the canvas stores directly." Input and data
// adapters only propose; the interaction engine and the stores admit. This
// walks each adapter's static import graph and fails if it reaches a store.
const ROOT = process.cwd();
const STORES = 'src/core/stores/';
const ADAPTERS = [
    'src/core/interaction/browserSpeechAdapter.ts',
    'src/core/interaction/pushToTalk.ts',
    'src/core/interaction/speechInput.ts',
    'src/core/interaction/speechObservation.ts',
    'src/core/capabilities/speech.ts',
    'src/core/gateway/adapters/restList.ts'
];

const IMPORT = /(?:(?:import|export)\s[^'"]*?from\s*|import\(\s*)['"]([^'"]+)['"]/g;

function resolve(from: string, spec: string): string | undefined {
    if (!spec.startsWith('@/') && !spec.startsWith('.')) return undefined;
    const base = spec.startsWith('@/') ? join('src', spec.slice(2)) : join(dirname(from), spec);
    const hit = ['.ts', '.tsx', '/index.ts', '/index.tsx', ''].map(ext => base + ext).find(path => existsSync(join(ROOT, path)) && /\.tsx?$/.test(path));
    return hit === undefined ? undefined : relative(ROOT, join(ROOT, hit)).split('\\').join('/');
}

function reachable(entry: string): Set<string> {
    const seen = new Set<string>();
    const queue = [entry];
    for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
        if (seen.has(file)) continue;
        seen.add(file);
        for (const [, spec] of readFileSync(join(ROOT, file), 'utf8').matchAll(IMPORT)) {
            const next = resolve(file, spec);
            if (next !== undefined) queue.push(next);
        }
    }
    return seen;
}

const storesReached = (entry: string): string[] => [...reachable(entry)].filter(file => file.startsWith(STORES)).sort();

describe('adapters never reach the canvas stores', () => {
    it.each(ADAPTERS)('%s imports no store, directly or transitively', adapter => {
        expect(existsSync(join(ROOT, adapter))).toBe(true);
        expect(storesReached(adapter)).toEqual([]);
    });

    it('the walker sees store imports (session.ts is the store-backed mutator)', () => {
        expect(storesReached('src/core/interaction/session.ts')).toEqual(
            expect.arrayContaining(['src/core/stores/blockStore.ts', 'src/core/stores/wireStore.ts'])
        );
    });
});
