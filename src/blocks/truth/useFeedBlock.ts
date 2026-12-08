// One hook for every live data block: fetch through the gateway on an interval,
// write the block's data and status, and read back what the block already holds.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useBlockStore, useSettingsStore } from '@/core/stores';
import { fetchOmniData, type OmniData } from '@/core/gateway';

export interface FeedSpec<T> {
    apiId: string;
    params?: Record<string, unknown>;
    /** Refresh interval in ms: [fast refresh on, off]. */
    refreshMs: readonly [number, number];
    /** What the block stores, built from the latest fetch. Must be a stable function. */
    toData: (data: OmniData | null) => T;
    hasData: (value: T) => boolean;
}

export function useFeedBlock<T>(instanceId: string, spec: FeedSpec<T>) {
    const { apiId, params, refreshMs, toData, hasData } = spec;
    const updateData = useBlockStore(s => s.updateData);
    const updateStatus = useBlockStore(s => s.updateStatus);
    const block = useBlockStore(s => s.getBlock(instanceId));
    const fast = useSettingsStore(s => s.useMockData);
    const [data, setData] = useState<OmniData | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    const refresh = useCallback(async () => {
        setIsLoading(true);
        try {
            setData(await fetchOmniData(apiId, params));
        } finally {
            setIsLoading(false);
        }
    }, [apiId, params]);

    useEffect(() => {
        if (!apiId) return;
        void refresh();
        const id = setInterval(refresh, fast ? refreshMs[0] : refreshMs[1]);
        return () => clearInterval(id);
    }, [apiId, refresh, fast, refreshMs]);

    const fresh = useMemo(() => toData(data), [toData, data]);
    const error = data?.error?.message ?? null;

    useEffect(() => {
        if (!hasData(fresh)) return;
        updateData(instanceId, fresh);
        updateStatus(instanceId, 'connected');
    }, [fresh, hasData, instanceId, updateData, updateStatus]);

    useEffect(() => {
        if (isLoading) updateStatus(instanceId, 'connecting');
    }, [isLoading, instanceId, updateStatus]);

    useEffect(() => {
        if (error) updateStatus(instanceId, 'error', error);
    }, [error, instanceId, updateStatus]);

    const stored = block?.data as T | undefined;
    return {
        value: stored !== undefined && stored !== null && hasData(stored) ? stored : fresh,
        status: block?.status || (isLoading ? 'connecting' : 'connected'),
        lastUpdated: block?.last_updated ?? null,
        refresh,
        error
    };
}

const itemsOf = (data: OmniData | null) => data?.items ?? [];

/** The common stored shape: `{ items }`. */
export const toItems = (data: OmniData | null) => ({ items: itemsOf(data) });
export const hasItems = (value: { items?: unknown[] }) => (value.items?.length ?? 0) > 0;
export const hasEntries = (value: unknown[]) => Array.isArray(value) && value.length > 0;
export { itemsOf };

export function storedParams(instanceId: string): Record<string, unknown> | undefined {
    return useBlockStore.getState().getBlock(instanceId)?.params;
}

/** A stored string param, or the fallback when it is missing or not a string. */
export function textParam(params: Record<string, unknown> | undefined, key: string, fallback: string): string {
    const value = params?.[key];
    return typeof value === 'string' ? value : fallback;
}
