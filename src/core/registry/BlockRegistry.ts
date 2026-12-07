// Every block type the Armory offers. Capability blocks are added and removed at runtime.

import type { OmniBlockSchema } from '../schemas/block.schema';
import { createJsonOutputPort as jsonOut, createAnyInputPort as anyIn, createTextOutputPort as textOut } from '../services/port.service';

const BUILT_IN_BLOCKS: OmniBlockSchema[] = [
    { block_id: 'polymarket_live_odds', display_name: 'Polymarket', category: 'truth', icon: 'TrendingUp',
        semantic_tags: ['prediction', 'truth_signal', 'market', 'probability', 'betting'],
        description: 'Real-time prediction market odds and probabilities', ports: [jsonOut('out', 'Market Data')] },
    { block_id: 'coingecko_crypto', display_name: 'Crypto Markets', category: 'truth', icon: 'Coins',
        semantic_tags: ['crypto', 'bitcoin', 'ethereum', 'prices', 'market'],
        description: 'Live cryptocurrency prices and market data', ports: [jsonOut('out', 'Market Data')] },
    { block_id: 'hackernews_feed', display_name: 'Hacker News', category: 'pulse', icon: 'Zap',
        semantic_tags: ['hackernews', 'tech', 'startups', 'programming', 'ycombinator'],
        description: 'Top stories from Hacker News', ports: [jsonOut('out', 'Story Feed')] },
    { block_id: 'openalex_works', display_name: 'OpenAlex', category: 'truth', icon: 'BookOpen',
        semantic_tags: ['research', 'papers', 'citations', 'scholarly'],
        description: 'Recent research works and citations', ports: [jsonOut('out', 'Research Feed')] },
    { block_id: 'worldbank_indicator', display_name: 'World Bank', category: 'truth', icon: 'Globe',
        semantic_tags: ['development', 'global', 'indicator', 'time series'],
        description: 'World Bank global development indicators', ports: [jsonOut('out', 'Indicator Data')] },
    { block_id: 'usgs_quakes', display_name: 'Earthquakes', category: 'physicality', icon: 'Activity',
        semantic_tags: ['earthquake', 'usgs', 'hazards', 'geology'],
        description: 'USGS magnitude 4.5+ earthquakes this week', ports: [jsonOut('out', 'Quake Feed')] },
    { block_id: 'openmeteo_forecast', display_name: 'Weather', category: 'environment', icon: 'CloudSun',
        semantic_tags: ['weather', 'forecast', 'climate', 'open-meteo'],
        description: 'Open-Meteo current conditions and daily forecast', ports: [jsonOut('out', 'Forecast')] },
    { block_id: 'frankfurter_fx', display_name: 'FX Rates', category: 'truth', icon: 'DollarSign',
        semantic_tags: ['fx', 'currency', 'ecb', 'rates'],
        description: 'ECB foreign-exchange reference rates', ports: [jsonOut('out', 'Rates')] },
    { block_id: 'wikipedia_search', display_name: 'Wikipedia', category: 'pulse', icon: 'BookOpen',
        semantic_tags: ['wikipedia', 'encyclopedia', 'knowledge'],
        description: 'Live Wikipedia article search', ports: [jsonOut('out', 'Articles')] },
    { block_id: 'openlibrary_search', display_name: 'Open Library', category: 'truth', icon: 'Library',
        semantic_tags: ['books', 'library', 'research'],
        description: 'Books from the Internet Archive catalog', ports: [jsonOut('out', 'Books')] },
    { block_id: 'github_repos', display_name: 'GitHub', category: 'truth', icon: 'Github',
        semantic_tags: ['github', 'code', 'opensource', 'repos'],
        description: 'Public GitHub repositories by stars', ports: [jsonOut('out', 'Repositories')] },
    { block_id: 'crossref_works', display_name: 'Crossref', category: 'truth', icon: 'Files',
        semantic_tags: ['research', 'doi', 'papers', 'citations'],
        description: 'Scholarly works from Crossref — no API key', ports: [jsonOut('out', 'Works')] },
    { block_id: 'text_note', display_name: 'Text Note', category: 'workspace', icon: 'FileText',
        semantic_tags: ['notes', 'documents', 'research', 'writing', 'markdown'],
        description: 'Markdown notes with preview toggle', ports: [textOut('out', 'Text Content')] },
    { block_id: 'persona_analyst', display_name: 'Analyst', category: 'model', icon: 'Target',
        semantic_tags: ['persona', 'ai', 'analyst', 'data', 'insights', 'intelligence'],
        description: '🎯 Data-driven insights and market analysis', ports: [anyIn('in', 'Data Input'), textOut('out', 'Analysis')] },
    { block_id: 'persona_strategist', display_name: 'Strategist', category: 'model', icon: 'Swords',
        semantic_tags: ['persona', 'ai', 'strategist', 'planning', 'tactics'],
        description: '⚔️ Long-term planning and tactical decisions', ports: [anyIn('in', 'Data Input'), textOut('out', 'Strategy')] },
    { block_id: 'persona_researcher', display_name: 'Researcher', category: 'model', icon: 'FlaskConical',
        semantic_tags: ['persona', 'ai', 'researcher', 'science', 'knowledge'],
        description: '🔬 Deep investigation and knowledge synthesis', ports: [anyIn('in', 'Data Input'), textOut('out', 'Research')] },
    { block_id: 'persona_creative', display_name: 'Creative', category: 'model', icon: 'Palette',
        semantic_tags: ['persona', 'ai', 'creative', 'ideas', 'innovation'],
        description: '🎨 Ideation and unconventional thinking', ports: [anyIn('in', 'Data Input'), textOut('out', 'Ideas')] },
    { block_id: 'persona_guardian', display_name: 'Guardian', category: 'model', icon: 'Shield',
        semantic_tags: ['persona', 'ai', 'guardian', 'risk', 'protection'],
        description: '🛡️ Risk assessment and protective analysis', ports: [anyIn('in', 'Data Input'), textOut('out', 'Risk Analysis')] },
    { block_id: 'memory_pool', display_name: 'Memory', category: 'model', icon: 'Brain',
        semantic_tags: ['memory', 'context', 'recall', 'mind', 'pool', 'notes'],
        description: 'Recollection from a Mind pool, wired in like any other source', ports: [jsonOut('out', 'Entries')] },
];

const blocks = new Map(BUILT_IN_BLOCKS.map(schema => [schema.block_id, schema]));

export const blockRegistry = {
    register(schema: OmniBlockSchema): void {
        if (blocks.has(schema.block_id)) console.warn(`Block ${schema.block_id} is already registered. Overwriting.`);
        blocks.set(schema.block_id, schema);
    },
    get: (blockId: string): OmniBlockSchema | undefined => blocks.get(blockId),
    getAll: (): OmniBlockSchema[] => Array.from(blocks.values()),
    has: (blockId: string): boolean => blocks.has(blockId),
    unregister: (blockId: string): boolean => blocks.delete(blockId),
    /** Blocks whose name, tags or description contain the query. */
    search(query: string): OmniBlockSchema[] {
        const q = query.toLowerCase();
        return blockRegistry.getAll().filter(block =>
            block.display_name.toLowerCase().includes(q) ||
            block.semantic_tags.some(tag => tag.toLowerCase().includes(q)) ||
            block.description?.toLowerCase().includes(q)
        );
    }
};
