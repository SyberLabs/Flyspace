// Personas: no model runs in the preview, so a persona is a name and a face.
export interface PersonaConfig {
    id: string;
    name: string;
    description: string;
    avatar?: string;
}

const BUILTIN_PERSONAS: PersonaConfig[] = [
    { id: 'analyst', name: 'The Analyst', description: 'Deep analytical reasoning, finds patterns across data streams', avatar: '🔬' },
    { id: 'strategist', name: 'The Strategist', description: 'Forward-looking, connects dots to form actionable plans', avatar: '🎯' },
    { id: 'oracle', name: 'The Oracle', description: 'Synthesizes broad context into probabilistic predictions', avatar: '🔮' },
    { id: 'devil', name: "Devil's Advocate", description: 'Challenges assumptions, stress-tests ideas', avatar: '😈' }
];

export type ContextEntryType =
    | 'observation' | 'inference' | 'directive' | 'prediction'
    | 'question' | 'memory' | 'warning' | 'analysis';

export interface ContextEntry {
    id: string;
    type: ContextEntryType;
    content: string;
    importance: number;
    timestamp: number;
    sourceBlockId?: string;
    metadata?: Record<string, unknown>;
}

// A Mind pool as a block on the canvas, so a wire carries its entries like any source.
export interface MemoryBlockData {
    poolId: string;
    entries: ContextEntry[];
    /** How many of the newest entries are wired downstream. */
    limit: number;
}

export function createMemoryBlockData(poolId: string = 'memory'): MemoryBlockData {
    return { poolId, entries: [], limit: 10 };
}

type PruneStrategy = 'fifo' | 'importance' | 'recency' | 'hybrid';

export interface ContextPool {
    id: string;
    name: string;
    description: string;
    icon?: string;
    entries: ContextEntry[];
    maxEntries: number;
    pruneStrategy: PruneStrategy;
    createdAt: number;
    updatedAt: number;
}

const pool = (id: string, name: string, icon: string, maxEntries: number, pruneStrategy: PruneStrategy, description: string) =>
    ({ id, name, icon, maxEntries, pruneStrategy, description });

const BUILTIN_POOLS = [
    pool('observations', 'Observations', '👁️', 100, 'recency', 'Shell Mind auto-awareness of all active blocks. Short-term memory tier.'),
    pool('focus', 'Focused Blocks', '📍', 5, 'importance', 'User attention signal - pinned blocks for deep analysis (max 5). Can be imported by Persona Blocks.'),
    pool('inferences', 'Inferences', '💡', 50, 'importance', 'Shell Mind insights and pattern detections. Short-term memory tier.'),
    pool('directives', 'Directives', '🎯', 20, 'fifo', 'User instructions and strategic goals. Short-term memory tier.'),
    pool('predictions', 'Predictions', '🔮', 30, 'hybrid', 'Shell Mind forecasts and scenarios. Short-term memory tier.'),
    pool('memory', 'Long-term Memory', '🧠', 200, 'importance', 'Crystallized insights persisted across sessions. Long-term memory tier.')
];

export interface MindState {
    personas: PersonaConfig[];
    activePersonaId: string;
    contextPools: ContextPool[];
}

export function createInitialMindState(): MindState {
    const now = Date.now();
    return {
        personas: BUILTIN_PERSONAS.map(p => ({ ...p })),
        activePersonaId: 'analyst',
        contextPools: BUILTIN_POOLS.map(p => ({ ...p, entries: [], createdAt: now, updatedAt: now }))
    };
}
