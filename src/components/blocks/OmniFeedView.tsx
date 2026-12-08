'use client';

import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { cn, formatRelativeTime } from '@/lib/utils';
import type { OmniItem } from '@/core/gateway';
import { FeedFrame, FILTER_INPUT } from './BlockSetupCard';
import { hasItems, storedParams, textParam, toItems, useFeedBlock } from '@/blocks/truth/useFeedBlock';
import { useBlockStore } from '@/core/stores';
import { API_CATALOG, type ApiProvider } from '@/core/schemas/api.schema';

function stripTags(value: string): string {
    return value.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
}

function itemHref(item: OmniItem): string | undefined {
    if (item.url) return item.url;
    const wikiTitle = item.metadata?.wikiTitle;
    if (typeof wikiTitle === 'string' && wikiTitle) {
        return `https://en.wikipedia.org/wiki/${encodeURIComponent(wikiTitle.replace(/ /g, '_'))}`;
    }
    const workKey = item.metadata?.workKey;
    if (typeof workKey === 'string' && workKey.startsWith('/')) {
        return `https://openlibrary.org${workKey}`;
    }
    return undefined;
}

const REFRESH_MS = [60_000, 600_000] as const;

function feedSearch(gateway: ApiProvider['gateway'] | undefined) {
    if (gateway?.type !== 'rest_list') return { defaults: gateway?.defaultParams ?? {}, searchParam: undefined, defaultSearch: '' };
    const { searchParam, defaultParams = {} } = gateway.config;
    return { defaults: defaultParams, searchParam, defaultSearch: searchParam === undefined ? '' : textParam(defaultParams, searchParam, '') };
}

function feedSource(blockId: string) {
    const provider = API_CATALOG.find(p => p.blockIds?.includes(blockId));
    return { id: provider?.id ?? '', name: provider?.name ?? 'Feed', ...feedSearch(provider?.gateway) };
}

/** The generic list view for any catalog API without its own view, with a search box when the API has a search param. */
export function OmniFeedBlock({ instanceId }: { instanceId: string }) {
    const persistParams = useBlockStore(s => s.setParams);
    const block = useBlockStore(s => s.getBlock(instanceId));
    const { id, name, defaults, searchParam, defaultSearch } = feedSource(block?.schema.block_id ?? '');
    const initial = storedParams(instanceId) ?? {};
    const [draft, setDraft] = useState(searchParam === undefined ? '' : textParam(initial, searchParam, defaultSearch));
    const [params, setParams] = useState<Record<string, unknown>>({ ...defaults, ...initial });
    const feed = useFeedBlock(instanceId, { apiId: id, params, refreshMs: REFRESH_MS, toData: toItems, hasData: hasItems });
    const items = feed.value.items;

    const applySearch = (key: string) => {
        const next = { ...params, [key]: draft.trim() };
        setParams(next);
        persistParams(instanceId, next);
    };

    return (
        <FeedFrame
            feed={feed}
            label={`${items.length} ${name}`}
            isEmpty={items.length === 0}
            loadingLabel={`Loading ${name}...`}
            aside={feed.lastUpdated ? <span className="text-[10px] text-[var(--text-muted)]">{formatRelativeTime(feed.lastUpdated)}</span> : null}
            controls={searchParam !== undefined ? (
                <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') applySearch(searchParam); }}
                    placeholder={`Search ${name}`}
                    className={cn('mt-2 w-full', FILTER_INPUT)}
                />
            ) : null}
        >
            {items.map((item) => {
                const href = itemHref(item);
                const body = (
                    <>
                        <div className="flex items-start justify-between gap-2">
                            <h4 className="text-sm font-medium text-[var(--text-primary)] leading-snug">
                                {item.title}
                            </h4>
                            {href ? <ExternalLink className="w-3 h-3 shrink-0 text-[var(--text-muted)] mt-0.5" /> : null}
                        </div>
                        {item.description ? (
                            <p className="mt-1 text-xs text-[var(--text-muted)] line-clamp-2">
                                {stripTags(item.description)}
                            </p>
                        ) : null}
                    </>
                );
                return href ? (
                    <a
                        key={item.id}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block p-3 border-b border-[var(--citadel-border)] hover:bg-[var(--citadel-elevated)] transition-colors"
                    >
                        {body}
                    </a>
                ) : (
                    <div
                        key={item.id}
                        className="block p-3 border-b border-[var(--citadel-border)]"
                    >
                        {body}
                    </div>
                );
            })}
        </FeedFrame>
    );
}
