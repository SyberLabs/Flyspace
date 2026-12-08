'use client';

import { useState } from 'react';
import { TrendingUp, TrendingDown, Circle } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { OmniData, OmniItem, OmniMetrics } from '@/core/gateway';
import { FeedFrame, FilterBar, type FilterField } from './BlockSetupCard';
import { storedParams, textParam, useFeedBlock } from '@/blocks/truth/useFeedBlock';
import { useBlockStore } from '@/core/stores';

interface WorldBankData { items: OmniItem[]; metrics: OmniMetrics | null }
const toWorldBank = (data: OmniData | null): WorldBankData => ({ items: data?.items ?? [], metrics: data?.metrics ?? null });
const hasWorldBank = (value: WorldBankData) => (value.items?.length ?? 0) > 0 || Boolean(value.metrics);

type WorldBankDraft = Record<'indicator' | 'country' | 'startYear' | 'endYear', string>;
type WorldBankParams = { indicator: string; country: string; per_page: number; startYear?: string; endYear?: string };

const FIELDS: readonly FilterField<keyof WorldBankDraft>[] = [
    { key: 'indicator', placeholder: 'Indicator (e.g., NY.GDP.MKTP.CD)', width: 'flex-1 min-w-[160px]' },
    { key: 'country', placeholder: 'Country (USA or all)', width: 'w-[110px]' },
    { key: 'startYear', placeholder: 'Start year', width: 'w-[90px]' },
    { key: 'endYear', placeholder: 'End year', width: 'w-[90px]' }
];
const GDP = 'NY.GDP.MKTP.CD';

const year = (value: string) => (/^\d{4}$/.test(value.trim()) ? value.trim() : '');

function worldBankParams(draft: WorldBankDraft): WorldBankParams {
    const country = draft.country.trim();
    const params: WorldBankParams = {
        indicator: draft.indicator.trim() || GDP,
        country: country.toLowerCase() === 'all' ? 'all' : country.toUpperCase() || 'USA',
        per_page: 60
    };
    if (year(draft.startYear)) params.startYear = year(draft.startYear);
    if (year(draft.endYear)) params.endYear = year(draft.endYear);
    return params;
}

const REFRESH_MS = [30_000, 3_600_000] as const;

export function WorldBankBlock({ instanceId }: { instanceId: string }) {
    const persistParams = useBlockStore(s => s.setParams);
    const initial = storedParams(instanceId);
    const [draft, setDraft] = useState<WorldBankDraft>({
        indicator: textParam(initial, 'indicator', GDP),
        country: textParam(initial, 'country', 'USA'),
        startYear: textParam(initial, 'startYear', ''),
        endYear: textParam(initial, 'endYear', '')
    });
    const [params, setParams] = useState<WorldBankParams>({
        indicator: draft.indicator,
        country: draft.country,
        per_page: typeof initial?.per_page === 'number' ? initial.per_page : 60,
        ...(typeof initial?.startYear === 'string' ? { startYear: initial.startYear } : {}),
        ...(typeof initial?.endYear === 'string' ? { endYear: initial.endYear } : {})
    });
    const feed = useFeedBlock(instanceId, { apiId: 'worldbank', params, refreshMs: REFRESH_MS, toData: toWorldBank, hasData: hasWorldBank });
    const { items, metrics } = feed.value;

    const apply = () => {
        const next = worldBankParams(draft);
        setParams(next);
        persistParams(instanceId, { ...next, startYear: next.startYear, endYear: next.endYear });
    };

    const latest = metrics?.values?.latest ?? null;
    const change = metrics?.values?.change ?? 0;
    const changePercent = metrics?.values?.changePercent ?? 0;
    const trend = change > 0 ? 'up' : change < 0 ? 'down' : 'neutral';

    return (
        <FeedFrame
            feed={feed}
            label="World Bank indicator"
            isEmpty={items.length === 0 && !(metrics && latest !== null)}
            loadingLabel="Loading observations..."
            controls={<FilterBar fields={FIELDS} draft={draft} onDraft={(key, value) => setDraft(prev => ({ ...prev, [key]: value }))} onApply={apply} />}
            bodyClassName="p-4 space-y-4"
            footer
        >
            {metrics && latest !== null && (
                <div className="p-3 rounded-md bg-[var(--citadel-surface)]/60 border border-[var(--citadel-border)]">
                    <div className="text-[10px] text-[var(--text-muted)]">Latest</div>
                    <div className="flex items-baseline gap-2">
                        <div className="text-lg font-semibold text-[var(--text-primary)]">
                            {formatValue(latest)}
                        </div>
                        <div className={cn(
                            "text-xs flex items-center gap-1",
                            trend === 'up' && "text-[var(--truth-green)]",
                            trend === 'down' && "text-[var(--truth-red)]",
                            trend === 'neutral' && "text-[var(--text-muted)]"
                        )}>
                            {trend === 'up' && <TrendingUp className="w-3 h-3" />}
                            {trend === 'down' && <TrendingDown className="w-3 h-3" />}
                            {trend === 'neutral' && <Circle className="w-2 h-2" />}
                            {formatValue(change)} ({changePercent.toFixed(2)}%)
                        </div>
                    </div>
                </div>
            )}
            {items.length > 0 && (
                <div className="space-y-2">
                    {items.map(item => (
                        <SeriesRow key={item.id} item={item} />
                    ))}
                </div>
            )}
        </FeedFrame>
    );
}

function SeriesRow({ item }: { item: OmniItem }) {
    const label = item.title;
    const rawValue = item.metadata?.value ?? item.description;
    const displayValue = formatValue(rawValue);

    return (
        <div className="flex items-center justify-between text-xs px-2.5 py-2 rounded-md bg-[var(--citadel-surface)]/40 border border-[var(--citadel-border)]/60">
            <span className="text-[var(--text-muted)]">{label}</span>
            <span className="text-[var(--text-primary)] font-medium">{displayValue}</span>
        </div>
    );
}

function formatValue(value: unknown): string {
    if (typeof value === 'number') {
        return Number.isFinite(value) ? value.toLocaleString(undefined, { maximumFractionDigits: 4 }) : '—';
    }
    const parsed = Number(value);
    if (!Number.isNaN(parsed) && value !== '' && value !== null && value !== undefined) {
        return parsed.toLocaleString(undefined, { maximumFractionDigits: 4 });
    }
    if (value === null || value === undefined || value === '') return '—';
    return String(value);
}
