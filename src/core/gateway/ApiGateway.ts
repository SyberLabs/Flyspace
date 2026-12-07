// The one path from a data block to its API: default params, cache, rate limit, normalize.

import { type OmniData, type ApiTypeDefinition, createOmniError } from './omnidata.schema';
import { API_CATALOG } from '../schemas/api.schema';
import { polymarketNormalizer } from './normalizers/polymarket';
import { coingeckoNormalizer } from './normalizers/coingecko';
import { hackernewsNormalizer } from './normalizers/hackernews';
import { worldbankNormalizer } from './normalizers/worldbank';
import { openmeteoNormalizer } from './normalizers/openmeteo';
import { frankfurterNormalizer } from './normalizers/frankfurter';
import { createRestListAdapter } from './adapters/restList';

// Raw JSON shapes differ per provider; stored as unknown so a wrong assumption
// is a compile error inside the normalizer, not an `any` at the boundary.
type RegisteredApi = ApiTypeDefinition<unknown>;

const NORMALIZERS: Record<string, RegisteredApi> = {
    polymarket: polymarketNormalizer as RegisteredApi,
    coingecko: coingeckoNormalizer as RegisteredApi,
    hackernews: hackernewsNormalizer as RegisteredApi,
    worldbank: worldbankNormalizer as RegisteredApi,
    openmeteo: openmeteoNormalizer as RegisteredApi,
    frankfurter: frankfurterNormalizer as RegisteredApi
};

const apis = new Map<string, { def: RegisteredApi; defaults: Record<string, unknown> }>();
for (const provider of API_CATALOG) {
    const gateway = provider.integration?.gateway;
    if (gateway?.type === 'normalizer') {
        const def = NORMALIZERS[gateway.normalizerId];
        if (def) apis.set(provider.id, { def, defaults: gateway.defaultParams ?? {} });
    } else if (gateway?.type === 'rest_list') {
        apis.set(provider.id, { def: createRestListAdapter(provider, gateway.config), defaults: gateway.config.defaultParams ?? {} });
    }
}

const cache = new Map<string, OmniData>();
const lastCall = new Map<string, number>();

async function waitForRateLimit(apiId: string, rateLimitMs: number): Promise<void> {
    const wait = rateLimitMs - (Date.now() - (lastCall.get(apiId) ?? 0));
    if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
    lastCall.set(apiId, Date.now());
}

/** Fetch and normalize one API's data. Errors come back as OmniData, never thrown. */
export async function fetchOmniData(apiId: string, params?: Record<string, unknown>, forceRefresh = false): Promise<OmniData> {
    const api = apis.get(apiId);
    if (!api) {
        return createOmniError(apiId, 'custom', {
            code: 'UNKNOWN_API',
            message: `No type definition registered for API: ${apiId}`
        });
    }
    const effectiveParams = { ...api.defaults, ...params };
    const key = `${apiId}:${JSON.stringify(effectiveParams)}`;
    const cached = cache.get(key);
    if (!forceRefresh && cached && Date.now() <= cached.source.expiresAt) return cached;

    await waitForRateLimit(apiId, api.def.rateLimitMs);
    try {
        const normalized = api.def.normalizeFn(await api.def.fetchFn(effectiveParams));
        const data = { ...normalized, source: { ...normalized.source, apiId, category: api.def.category } };
        if (!data.error) cache.set(key, data);
        return data;
    } catch (err) {
        return createOmniError(apiId, api.def.category, {
            code: 'FETCH_ERROR',
            message: err instanceof Error ? err.message : 'Unknown error',
            retryable: true
        });
    }
}
