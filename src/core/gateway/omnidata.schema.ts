// Unified output format for all API responses

import type { ApiCategory } from '../schemas/api.schema';

interface OmniSource {
    apiId: string;
    category: ApiCategory;
    fetchedAt: number;
    expiresAt: number;
}

/** One item in a list (news article, market, work); `metadata` holds type-specific fields. */
export interface OmniItem {
    id: string;
    title: string;
    description?: string;
    url?: string;
    image?: string;
    /** Milliseconds. */
    timestamp?: number;
    tags?: string[];
    metadata?: Record<string, unknown>;
}

export interface OmniMetrics {
    values: Record<string, number>;
    changes?: Record<string, { value: number; direction: 'up' | 'down' | 'stable'; period: string }>;
    timestamp: number;
}

/** What every normalizer returns. */
export interface OmniData {
    source: OmniSource;
    items?: OmniItem[];
    metrics?: OmniMetrics;
    content?: { text: string; type: 'text' | 'markdown' | 'html' | 'code' };
    error?: { code: string; message: string; retryable: boolean };
}

/** How the gateway fetches and normalizes one API. */
export interface ApiTypeDefinition<TRaw = unknown> {
    category: ApiCategory;
    cacheTtlMs: number;
    /** Minimum time between requests. */
    rateLimitMs: number;
    fetchFn: (params?: Record<string, unknown>) => Promise<TRaw>;
    normalizeFn: (raw: TRaw) => OmniData;
}

export function createOmniData(
    apiId: string,
    category: ApiCategory,
    data: Partial<Pick<OmniData, 'items' | 'metrics' | 'content'>>,
    cacheTtlMs: number = 60000
): OmniData {
    const now = Date.now();
    return {
        source: {
            apiId,
            category,
            fetchedAt: now,
            expiresAt: now + cacheTtlMs
        },
        ...data
    };
}

export function createOmniError(
    apiId: string,
    category: ApiCategory,
    error: { code: string; message: string; retryable?: boolean }
): OmniData {
    const now = Date.now();
    return {
        source: {
            apiId,
            category,
            fetchedAt: now,
            expiresAt: now  // Don't cache errors
        },
        error: {
            code: error.code,
            message: error.message,
            retryable: error.retryable ?? false
        }
    };
}
