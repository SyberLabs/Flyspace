import React from 'react';
import { PolymarketBlock } from '@/components/blocks/PolymarketView';
import { CryptoBlock } from '@/components/blocks/CryptoView';
import { HNBlock } from '@/components/blocks/HNView';
import { OpenAlexBlock } from '@/components/blocks/OpenAlexView';
import { WorldBankBlock } from '@/components/blocks/WorldBankView';
import { OmniFeedBlock } from '@/components/blocks/OmniFeedView';
import { TextBlockView } from '@/blocks/workspace/TextBlock';
import { PersonaBlockView } from '@/blocks/persona/PersonaBlock';
import { MemoryBlockView } from '@/components/blocks/MemoryBlock';
import { CapabilityBlockView } from '@/blocks/capability/CapabilityBlock';
import { SpeechBlockView } from '@/blocks/capability/SpeechBlock';

export const BlockViews: Record<string, React.ComponentType<{ instanceId: string }>> = {
    // Truth Blocks
    'polymarket_live_odds': PolymarketBlock,
    'coingecko_crypto': CryptoBlock,
    'hackernews_feed': HNBlock,
    'openalex_works': OpenAlexBlock,
    'worldbank_indicator': WorldBankBlock,
    'usgs_quakes': OmniFeedBlock,
    'openmeteo_forecast': OmniFeedBlock,
    'frankfurter_fx': OmniFeedBlock,
    'wikipedia_search': OmniFeedBlock,
    'openlibrary_search': OmniFeedBlock,
    'github_repos': OmniFeedBlock,
    'crossref_works': OmniFeedBlock,

    // Workspace Blocks
    'text_note': TextBlockView,

    // Persona Blocks
    'persona_analyst': PersonaBlockView,
    'persona_strategist': PersonaBlockView,
    'persona_researcher': PersonaBlockView,
    'persona_creative': PersonaBlockView,
    'persona_guardian': PersonaBlockView,

    // Memory Blocks
    'memory_pool': MemoryBlockView,

    // Built-in speech. Registered ahead of the cap_ fallback so Speak and
    // Listen get their own controls instead of the generic capability view.
    'cap_speech_speak': SpeechBlockView,
    'cap_speech_listen': SpeechBlockView
};

export function getBlockView(blockId: string): React.ComponentType<{ instanceId: string }> | null {
    return BlockViews[blockId] ?? (blockId.startsWith('cap_') ? CapabilityBlockView : null);
}
