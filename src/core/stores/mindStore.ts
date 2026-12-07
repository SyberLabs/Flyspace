// The Mind: personas to pick from and the context pools blocks and notes are kept in.

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { type MindState, type PersonaConfig, type ContextEntry, type ContextPool, createInitialMindState } from '../schemas/mind.schema';
import { vaultStorage } from '../vault';
import { newId } from '../id';
import { admitField, admitRecords, type Shape } from '../vault/hydration';

// What each persisted record must carry to be read back (see vault/hydration).
export const PERSONA_SHAPE = {
    id: 'string',
    name: 'string',
    description: 'string'
} as const satisfies Shape<PersonaConfig>;

export const CONTEXT_POOL_SHAPE = {
    id: 'string',
    name: 'string',
    description: 'string',
    entries: 'array',
    maxEntries: 'number',
    pruneStrategy: 'string',
    createdAt: 'number',
    updatedAt: 'number'
} as const satisfies Shape<ContextPool>;

export const CONTEXT_ENTRY_SHAPE = {
    id: 'string',
    type: 'string',
    content: 'string',
    importance: 'number',
    timestamp: 'number'
} as const satisfies Shape<ContextEntry>;

const FOCUS_LIMIT = 5;
const OBSERVATION_LIMIT = 30;
const EPHEMERAL_POOLS = new Set(['observations', 'predictions', 'directives', 'inferences']);

interface MindStore extends MindState {
    setActivePersona: (personaId: string) => void;
    getActivePersona: () => PersonaConfig | undefined;
    pushContext: (poolId: string, entry: Omit<ContextEntry, 'id' | 'timestamp'>) => string;
    pinBlock: (blockId: string, blockType: string, data: unknown) => boolean;
    unpinBlock: (blockId: string) => void;
    isPinned: (blockId: string) => boolean;
    clearFocus: () => void;
    saveToMemory: (blockId: string, blockType: string, data: unknown) => void;
    clearEphemeralContext: () => void;
}

const byImportance = (a: ContextEntry, b: ContextEntry) => b.importance - a.importance;
const byRecency = (a: ContextEntry, b: ContextEntry) => b.timestamp - a.timestamp;

function pruneEntries(entries: ContextEntry[], pool: ContextPool): ContextEntry[] {
    const max = pool.id === 'observations' ? OBSERVATION_LIMIT : pool.maxEntries;
    if (entries.length <= max) return entries;
    if (pool.id === 'observations' || pool.pruneStrategy === 'fifo') return entries.slice(entries.length - max);
    if (pool.pruneStrategy === 'recency') return [...entries].sort(byRecency).slice(0, max);
    if (pool.pruneStrategy === 'importance') return [...entries].sort(byImportance).slice(0, max);
    const now = Date.now();
    const maxAge = Math.max(...entries.map(e => now - e.timestamp));
    const score = (e: ContextEntry) => e.importance * 0.6 + (1 - (now - e.timestamp) / maxAge) * 0.4;
    return [...entries].sort((a, b) => score(b) - score(a)).slice(0, max);
}

/** Replace the entries of every pool `match` selects. */
function mapPools(pools: ContextPool[], match: (pool: ContextPool) => boolean, entries: (pool: ContextPool) => ContextEntry[]): ContextPool[] {
    return pools.map(pool => (match(pool) ? { ...pool, entries: entries(pool), updatedAt: Date.now() } : pool));
}

function formatBlockData(blockType: string, data: unknown): string {
    if (!data) return `[${blockType}] No data available`;
    try {
        return `[${blockType.toUpperCase()} FOCUS]\n${JSON.stringify(data, null, 2).slice(0, 2000)}`;
    } catch {
        return `[${blockType}] Data format unknown`;
    }
}

export const useMindStore = create<MindStore>()(
    persist(
        (set, get) => ({
            ...createInitialMindState(),

            setActivePersona: (personaId) => set({ activePersonaId: personaId }),

            getActivePersona: () => {
                const state = get();
                return state.personas.find(p => p.id === state.activePersonaId);
            },

            pushContext: (poolId, entry) => {
                const newEntry: ContextEntry = { ...entry, id: `ctx_${newId()}`, timestamp: Date.now() };
                set(state => ({
                    contextPools: mapPools(state.contextPools, pool => pool.id === poolId,
                        pool => pruneEntries([...pool.entries, newEntry], pool))
                }));
                return newEntry.id;
            },

            clearEphemeralContext: () => set(state => ({
                contextPools: mapPools(state.contextPools, pool => EPHEMERAL_POOLS.has(pool.id), () => [])
            })),

            pinBlock: (blockId, blockType, data) => {
                const { contextPools, pushContext, isPinned } = get();
                if (isPinned(blockId)) return false;
                const focusPool = contextPools.find(p => p.id === 'focus');
                if (focusPool && focusPool.entries.length >= FOCUS_LIMIT) {
                    console.warn(`Focus pool at max capacity (${FOCUS_LIMIT} blocks)`);
                    return false;
                }
                pushContext('focus', {
                    type: 'observation',
                    content: formatBlockData(blockType, data),
                    importance: 1.0,
                    sourceBlockId: blockId,
                    metadata: { blockType, pinnedAt: Date.now() }
                });
                return true;
            },

            unpinBlock: (blockId) => set(state => ({
                contextPools: mapPools(state.contextPools, pool => pool.id === 'focus',
                    pool => pool.entries.filter(e => e.sourceBlockId !== blockId))
            })),

            isPinned: (blockId) =>
                get().contextPools.find(p => p.id === 'focus')?.entries.some(e => e.sourceBlockId === blockId) ?? false,

            clearFocus: () => set(state => ({
                contextPools: mapPools(state.contextPools, pool => pool.id === 'focus', () => [])
            })),

            saveToMemory: (blockId, blockType, data) => {
                get().pushContext('memory', {
                    type: 'memory',
                    content: `[Snapshot] ${formatBlockData(blockType, data)}`,
                    importance: 1.0,
                    sourceBlockId: blockId,
                    metadata: { blockType, savedAt: Date.now() }
                });
            }
        }),
        {
            name: 'omni-mind',
            version: 1,
            storage: createJSONStorage(() => vaultStorage),
            partialize: (state) => ({
                personas: state.personas,
                activePersonaId: state.activePersonaId,
                contextPools: state.contextPools
            }),
            // v0 → v1: carried forward unchanged. Shape is merge's job.
            migrate: (persistedState: unknown) => persistedState,
            // Every persisted field is checked against its schema. A record that
            // does not fit is dropped and recorded; built-in pools the blob lacks are added.
            merge: (persistedState, currentState) => {
                if (!persistedState) return currentState;
                const persisted = persistedState as Record<string, unknown>;

                // The active persona must be one that was admitted: Think refuses
                // to run with none, so a dropped record must not disable it.
                const admittedPersonas = persisted.personas === undefined
                    ? currentState.personas
                    : admitRecords<PersonaConfig>('omni-mind', 'personas', persisted.personas, PERSONA_SHAPE);
                const personas = admittedPersonas.length > 0 ? admittedPersonas : currentState.personas;
                const persistedActive = admitField<string>('omni-mind', persisted, 'activePersonaId', 'string')
                    ?? currentState.activePersonaId;
                const activePersonaId = personas.some(p => p.id === persistedActive)
                    ? persistedActive
                    : (personas.find(p => p.id === currentState.activePersonaId) ?? personas[0]).id;

                const contextPools = admitRecords<ContextPool>(
                    'omni-mind', 'contextPools', persisted.contextPools, CONTEXT_POOL_SHAPE
                ).map(pool => ({
                    ...pool,
                    entries: admitRecords<ContextEntry>('omni-mind', `${pool.id}.entries`, pool.entries, CONTEXT_ENTRY_SHAPE)
                }));
                for (const fresh of currentState.contextPools) {
                    if (!contextPools.some(p => p.id === fresh.id)) contextPools.push(fresh);
                }

                return { ...currentState, personas, activePersonaId, contextPools };
            }
        }
    )
);
