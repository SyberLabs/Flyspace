import React, { useState } from 'react';
import { PolymarketView, toMarkets } from '@/components/blocks/PolymarketView';
import { CryptoView, toCryptoAssets } from '@/components/blocks/CryptoView';
import { HNView, toHNStories } from '@/components/blocks/HNView';
import { OpenAlexView } from '@/components/blocks/OpenAlexView';
import { WorldBankView, toWorldBank, hasWorldBank } from '@/components/blocks/WorldBankView';
import { OmniFeedView } from '@/components/blocks/OmniFeedView';
import { useFeedBlock, toItems, hasItems, hasEntries } from '@/blocks/truth/useFeedBlock';
import { API_CATALOG } from '@/core/schemas/api.schema';
import { TextBlockView } from '@/blocks/workspace/TextBlock';
import { PersonaBlockView } from '@/blocks/persona/PersonaBlock';
import { MemoryBlockView } from '@/components/blocks/MemoryBlock';
import { CapabilityBlockView } from '@/blocks/capability/CapabilityBlock';
import { SpeechBlockView } from '@/blocks/capability/SpeechBlock';
import { useBlockStore } from '@/core/stores';

function storedParams(instanceId: string): Record<string, unknown> | undefined {
    return useBlockStore.getState().getBlock(instanceId)?.params;
}

const FAST: Record<string, readonly [number, number]> = {
    polymarket: [5_000, 60_000],
    coingecko: [10_000, 60_000],
    hackernews: [30_000, 300_000],
    openalex: [30_000, 600_000],
    worldbank: [30_000, 3_600_000],
    feed: [60_000, 600_000]
};

function PolymarketBlockContent({ instanceId }: { instanceId: string }) {
    const feed = useFeedBlock(instanceId, { apiId: 'polymarket', refreshMs: FAST.polymarket, toData: toMarkets, hasData: hasEntries });
    return <PolymarketView markets={feed.value} status={feed.status} lastUpdated={feed.lastUpdated} onRefresh={feed.refresh} error={feed.error} />;
}

function CryptoBlockContent({ instanceId }: { instanceId: string }) {
    const feed = useFeedBlock(instanceId, { apiId: 'coingecko', refreshMs: FAST.coingecko, toData: toCryptoAssets, hasData: hasEntries });
    return <CryptoView assets={feed.value} status={feed.status} onRefresh={feed.refresh} error={feed.error} />;
}

function HNBlockContent({ instanceId }: { instanceId: string }) {
    const feed = useFeedBlock(instanceId, { apiId: 'hackernews', refreshMs: FAST.hackernews, toData: toHNStories, hasData: hasEntries });
    return <HNView stories={feed.value} status={feed.status} onRefresh={feed.refresh} error={feed.error} />;
}

function OpenAlexBlockContent({ instanceId }: { instanceId: string }) {
    const persistParams = useBlockStore(s => s.setParams);
    const initial = storedParams(instanceId);
    const [draft, setDraft] = useState({
        search: typeof initial?.search === 'string' ? initial.search : '',
        topic: typeof initial?.topic === 'string' ? initial.topic : '',
        year: typeof initial?.year === 'string' ? initial.year : ''
    });
    const [params, setParams] = useState<Record<string, unknown>>(initial ?? {});
    const { value, status, lastUpdated, refresh, error } = useFeedBlock(instanceId, { apiId: 'openalex', params, refreshMs: FAST.openalex, toData: toItems, hasData: hasItems });

    const handleApplyFilters = () => {
        const filters: string[] = [];
        let search = draft.search.trim();
        const topic = draft.topic.trim();
        const year = draft.year.trim();

        if (year && /^\d{4}$/.test(year)) {
            filters.push(`publication_year:${year}`);
        }

        if (topic) {
            const match = topic.match(/([CT]\d+)/i);
            if (match) {
                const id = match[1].toUpperCase();
                if (id.startsWith('T')) {
                    filters.push(`primary_topic.id:${id}`);
                } else if (id.startsWith('C')) {
                    filters.push(`concepts.id:${id}`);
                }
            } else {
                search = search ? `${search} ${topic}` : topic;
            }
        }

        const nextParams: Record<string, unknown> = {};
        if (search) nextParams.search = search;
        if (filters.length) nextParams.filter = filters.join(',');

        setParams(nextParams);
        persistParams(instanceId, {
            search: search || undefined,
            filter: filters.length ? filters.join(',') : undefined,
            topic: topic || undefined,
            year: year || undefined
        });
    };

    return (
        <OpenAlexView
            items={value.items}
            status={status}
            lastUpdated={lastUpdated}
            onRefresh={refresh}
            searchInput={draft.search}
            topicInput={draft.topic}
            yearInput={draft.year}
            onSearchInputChange={(value) => setDraft(prev => ({ ...prev, search: value }))}
            onTopicInputChange={(value) => setDraft(prev => ({ ...prev, topic: value }))}
            onYearInputChange={(value) => setDraft(prev => ({ ...prev, year: value }))}
            onApplyFilters={handleApplyFilters}
            error={error}
        />
    );
}

function WorldBankBlockContent({ instanceId }: { instanceId: string }) {
    type WorldBankParams = {
        indicator: string;
        country: string;
        per_page: number;
        startYear?: string;
        endYear?: string;
    };

    const persistParams = useBlockStore(s => s.setParams);
    const initial = storedParams(instanceId);
    const [draft, setDraft] = useState({
        indicator: typeof initial?.indicator === 'string' ? initial.indicator : 'NY.GDP.MKTP.CD',
        country: typeof initial?.country === 'string' ? initial.country : 'USA',
        startYear: typeof initial?.startYear === 'string' ? initial.startYear : '',
        endYear: typeof initial?.endYear === 'string' ? initial.endYear : ''
    });
    const [params, setParams] = useState<WorldBankParams>({
        indicator: typeof initial?.indicator === 'string' ? initial.indicator : 'NY.GDP.MKTP.CD',
        country: typeof initial?.country === 'string' ? initial.country : 'USA',
        per_page: typeof initial?.per_page === 'number' ? initial.per_page : 60,
        ...(typeof initial?.startYear === 'string' ? { startYear: initial.startYear } : {}),
        ...(typeof initial?.endYear === 'string' ? { endYear: initial.endYear } : {})
    });
    const { value, status, lastUpdated, refresh, error } = useFeedBlock(instanceId, { apiId: 'worldbank', params, refreshMs: FAST.worldbank, toData: toWorldBank, hasData: hasWorldBank });

    const normalizeYear = (value: string) => {
        const trimmed = value.trim();
        return /^\d{4}$/.test(trimmed) ? trimmed : '';
    };

    const handleApplyIndicator = () => {
        const indicator = draft.indicator.trim() || 'NY.GDP.MKTP.CD';
        const countryRaw = draft.country.trim();
        const country = countryRaw.toLowerCase() === 'all'
            ? 'all'
            : countryRaw.toUpperCase() || 'USA';
        const startYear = normalizeYear(draft.startYear);
        const endYear = normalizeYear(draft.endYear);

        const nextParams: WorldBankParams = {
            indicator,
            country,
            per_page: 60
        };
        if (startYear) nextParams.startYear = startYear;
        if (endYear) nextParams.endYear = endYear;

        setParams(nextParams);
        persistParams(instanceId, {
            ...nextParams,
            startYear: startYear || undefined,
            endYear: endYear || undefined
        });
    };

    return (
        <WorldBankView
            items={value.items}
            metrics={value.metrics}
            status={status}
            lastUpdated={lastUpdated}
            onRefresh={refresh}
            indicatorInput={draft.indicator}
            countryInput={draft.country}
            startYearInput={draft.startYear}
            endYearInput={draft.endYear}
            onIndicatorInputChange={(value) => setDraft(prev => ({ ...prev, indicator: value }))}
            onCountryInputChange={(value) => setDraft(prev => ({ ...prev, country: value }))}
            onStartYearInputChange={(value) => setDraft(prev => ({ ...prev, startYear: value }))}
            onEndYearInputChange={(value) => setDraft(prev => ({ ...prev, endYear: value }))}
            onApplyIndicator={handleApplyIndicator}
            error={error}
        />
    );
}

function providerForBlock(blockId: string) {
    return API_CATALOG.find(p => p.blockIds?.includes(blockId));
}

function OmniFeedBlockContent({ instanceId }: { instanceId: string }) {
    const persistParams = useBlockStore(s => s.setParams);
    const block = useBlockStore(s => s.getBlock(instanceId));
    const provider = providerForBlock(block?.schema.block_id ?? '');
    const gateway = provider?.integration?.gateway;
    const searchParam = gateway?.type === 'rest_list' ? gateway.config.searchParam : undefined;
    const defaults = gateway?.type === 'rest_list'
        ? gateway.config.defaultParams
        : gateway?.type === 'normalizer'
            ? gateway.defaultParams
            : undefined;
    const initial = storedParams(instanceId) ?? {};
    const initialSearch = searchParam && typeof initial[searchParam] === 'string'
        ? String(initial[searchParam])
        : searchParam && defaults && typeof defaults[searchParam] === 'string'
            ? String(defaults[searchParam])
            : '';
    const [draft, setDraft] = useState(initialSearch);
    const [params, setParams] = useState<Record<string, unknown>>({
        ...(defaults || {}),
        ...initial
    });
    const { value, status, lastUpdated, refresh, error } = useFeedBlock(instanceId, { apiId: provider?.id ?? '', params, refreshMs: FAST.feed, toData: toItems, hasData: hasItems });

    const handleApplySearch = () => {
        if (!searchParam) return;
        const next = { ...params, [searchParam]: draft.trim() };
        setParams(next);
        persistParams(instanceId, next);
    };

    return (
        <OmniFeedView
            name={provider?.name ?? 'Feed'}
            items={value.items}
            status={status}
            lastUpdated={lastUpdated}
            onRefresh={refresh}
            error={error}
            searchValue={searchParam ? draft : undefined}
            searchPlaceholder={searchParam ? `Search ${provider?.name ?? ''}` : undefined}
            onSearchChange={searchParam ? setDraft : undefined}
            onApplySearch={searchParam ? handleApplySearch : undefined}
        />
    );
}

// ============================================
// VIEW REGISTRY
// ============================================

export const BlockViews: Record<string, React.ComponentType<{ instanceId: string }>> = {
    // Truth Blocks
    'polymarket_live_odds': PolymarketBlockContent,
    'coingecko_crypto': CryptoBlockContent,
    'hackernews_feed': HNBlockContent,
    'openalex_works': OpenAlexBlockContent,
    'worldbank_indicator': WorldBankBlockContent,
    'usgs_quakes': OmniFeedBlockContent,
    'openmeteo_forecast': OmniFeedBlockContent,
    'frankfurter_fx': OmniFeedBlockContent,
    'wikipedia_search': OmniFeedBlockContent,
    'openlibrary_search': OmniFeedBlockContent,
    'github_repos': OmniFeedBlockContent,
    'crossref_works': OmniFeedBlockContent,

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
