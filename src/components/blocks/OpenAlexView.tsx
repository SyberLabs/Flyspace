'use client';

import { motion } from 'framer-motion';
import { useState } from 'react';
import { BookOpen, ExternalLink, Clock } from 'lucide-react';
import { formatRelativeTime } from '@/lib/utils';
import type { OmniItem } from '@/core/gateway';
import { FeedFrame, FilterBar, type FilterField } from './BlockSetupCard';
import { hasItems, storedParams, textParam, toItems, useFeedBlock } from '@/blocks/truth/useFeedBlock';
import { useBlockStore } from '@/core/stores';

type OpenAlexDraft = Record<'search' | 'topic' | 'year', string>;

const FIELDS: readonly FilterField<keyof OpenAlexDraft>[] = [
    { key: 'search', placeholder: 'Search (keywords)', width: 'flex-1 min-w-[120px]' },
    { key: 'topic', placeholder: 'Topic (Txxxx or keyword)', width: 'flex-1 min-w-[120px]' },
    { key: 'year', placeholder: 'Year (YYYY)', width: 'w-[90px]' }
];

/** Turn the filter boxes into OpenAlex params: a T/C id becomes a filter, any other topic joins the search. */
function openAlexParams(draft: OpenAlexDraft) {
    const filters: string[] = [];
    let search = draft.search.trim();
    const topic = draft.topic.trim();
    const year = draft.year.trim();
    if (/^\d{4}$/.test(year)) filters.push(`publication_year:${year}`);
    const id = topic.match(/([CT]\d+)/i)?.[1]?.toUpperCase();
    if (id) filters.push(`${id.startsWith('T') ? 'primary_topic.id' : 'concepts.id'}:${id}`);
    else if (topic) search = search ? `${search} ${topic}` : topic;
    const filter = filters.length ? filters.join(',') : undefined;
    return { search: search || undefined, filter, topic: topic || undefined, year: year || undefined };
}

const REFRESH_MS = [30_000, 600_000] as const;

export function OpenAlexBlock({ instanceId }: { instanceId: string }) {
    const persistParams = useBlockStore(s => s.setParams);
    const initial = storedParams(instanceId);
    const [draft, setDraft] = useState<OpenAlexDraft>({ search: textParam(initial, 'search', ''), topic: textParam(initial, 'topic', ''), year: textParam(initial, 'year', '') });
    const [params, setParams] = useState<Record<string, unknown>>(initial ?? {});
    const feed = useFeedBlock(instanceId, { apiId: 'openalex', params, refreshMs: REFRESH_MS, toData: toItems, hasData: hasItems });
    const items = feed.value.items;

    const apply = () => {
        const next = openAlexParams(draft);
        setParams({ ...(next.search ? { search: next.search } : {}), ...(next.filter ? { filter: next.filter } : {}) });
        persistParams(instanceId, next);
    };

    return (
        <FeedFrame
            feed={feed}
            label={`${items.length} works`}
            isEmpty={items.length === 0}
            loadingLabel="Loading works..."
            controls={<FilterBar fields={FIELDS} draft={draft} onDraft={(key, value) => setDraft(prev => ({ ...prev, [key]: value }))} onApply={apply} />}
            footer
        >
            {items.map((item, index) => (
                <WorkCard key={item.id} item={item} index={index} />
            ))}
        </FeedFrame>
    );
}

function WorkCard({ item, index }: { item: OmniItem; index: number }) {
    const publicationYear = item.metadata?.publicationYear as number | undefined;
    const citedBy = item.metadata?.citedBy as number | undefined;
    const venue = item.description;
    const timestamp = item.timestamp ? item.timestamp : undefined;

    return (
        <motion.a
            href={item.url || item.id}
            target="_blank"
            rel="noopener noreferrer"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.04 }}
            className="block p-3 border-b border-[var(--citadel-border)] hover:bg-[var(--citadel-elevated)] transition-colors group"
        >
            <div className="flex gap-3">
                <div className="w-10 h-10 rounded-md bg-[var(--citadel-border)]/60 flex items-center justify-center text-[var(--text-muted)] flex-shrink-0">
                    <BookOpen className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-medium text-[var(--text-primary)] line-clamp-2 group-hover:text-[var(--citadel-primary-glow)] transition-colors">
                        {item.title}
                    </h4>
                    <div className="flex items-center flex-wrap gap-2 mt-1.5 text-xs text-[var(--text-muted)]">
                        {venue && <span>{venue}</span>}
                        {publicationYear && <span>{publicationYear}</span>}
                        {typeof citedBy === 'number' && <span>{citedBy} cites</span>}
                        {timestamp && (
                            <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {formatRelativeTime(timestamp)}
                            </span>
                        )}
                    </div>
                </div>
                <ExternalLink className="w-4 h-4 text-[var(--text-muted)] opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
            </div>
        </motion.a>
    );
}
