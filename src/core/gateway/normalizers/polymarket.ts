// ============================================
// PROJECT OMNI: POLYMARKET NORMALIZER
// Converts Polymarket API responses to OmniData
// Uses Gamma API for market discovery
// ============================================

import {
    ApiTypeDefinition,
    OmniItem,
    createOmniData,
    createOmniError
} from '../omnidata.schema';

/**
 * Raw Polymarket Gamma API market response
 * Based on: https://docs.polymarket.com/developers/gamma-markets-api/get-markets
 */
interface PolymarketGammaMarket {
    id: string;
    question: string;
    conditionId?: string;
    slug?: string;
    description?: string;
    endDate?: string;
    image?: string;
    icon?: string;
    outcomes?: string;  // JSON string: '["Yes","No"]'
    outcomePrices?: string;  // JSON string: '[0.65, 0.35]'
    volume?: string;
    volumeNum?: number;
    liquidity?: string;
    liquidityNum?: number;
    active?: boolean;
    closed?: boolean;
    category?: string;
    // CLOB-specific fields (fallback)
    condition_id?: string;
    market_slug?: string;
    end_date_iso?: string;
    tokens?: Array<{
        token_id: string;
        outcome: string;
        price?: number;
        winner?: boolean;
    }>;
    tags?: string[];
}

type PolymarketRawResponse = PolymarketGammaMarket[] | {
    data?: PolymarketGammaMarket[];
    error?: string;
    count?: number;
};

/**
 * Polymarket API normalizer
 * Tries Gamma API first, falls back to CLOB
 */
export const polymarketNormalizer: ApiTypeDefinition<PolymarketRawResponse> = {
    category: 'prediction_market',
    cacheTtlMs: 60 * 1000,
    rateLimitMs: 5 * 1000,

    fetchFn: async (params) => {
        const limit = (params?.limit as number) || 50;

        // Use the local Next.js API route which proxies to Gamma API server-side
        // This bypasses CORS restrictions
        try {
            const proxyUrl = `/api/polymarket?limit=${limit}`;

            const response = await fetch(proxyUrl);

            if (response.ok) {
                const data = await response.json();

                if (data.success && data.markets?.length > 0) {
                    // Return in expected format
                    return data.markets;
                }
            }
        } catch {
            // fall through to the CLOB API
        }

        // Fallback to direct CLOB API (may have stale data)
        try {
            const clobUrl = `https://clob.polymarket.com/markets?limit=${limit}&closed=false`;

            const response = await fetch(clobUrl);

            if (response.ok) {
                const data = await response.json();
                return data;
            }

            throw new Error(`CLOB API error: ${response.status}`);
        } catch (error) {
            return { error: error instanceof Error ? error.message : 'Unknown error' };
        }
    },

    normalizeFn: (raw) => {

        // Handle error response
        if (!Array.isArray(raw) && 'error' in raw && raw.error) {
            return createOmniError('polymarket', 'prediction_market', {
                code: 'API_ERROR',
                message: raw.error,
                retryable: true
            });
        }

        // Get markets array (Gamma returns array, CLOB returns { data: [...] })
        const markets: PolymarketGammaMarket[] = Array.isArray(raw)
            ? raw
            : (raw as { data?: PolymarketGammaMarket[] }).data || [];

        if (markets.length === 0) {
            return createOmniData('polymarket', 'prediction_market', { items: [] }, 60000);
        }

        // Log first market structure

        // Take first 50 markets
        const items: OmniItem[] = markets.slice(0, 50).map((market, index) => {
            // Parse probability from outcomePrices or tokens
            let probability = 0.5;

            // Proxy API returns already processed outcomes with probability
            if (market.outcomes && Array.isArray(market.outcomes) && market.outcomes[0]?.probability !== undefined) {
                // Ensure probability is a number
                const rawProb = market.outcomes[0].probability;
                probability = typeof rawProb === 'string' ? parseFloat(rawProb) : rawProb;
            }
            // Gamma API: outcomePrices is a JSON string like "[0.65, 0.35]"
            else if (market.outcomePrices) {
                try {
                    const prices = typeof market.outcomePrices === 'string'
                        ? JSON.parse(market.outcomePrices)
                        : market.outcomePrices;
                    if (Array.isArray(prices) && prices.length > 0) {
                        probability = parseFloat(prices[0]);
                    }
                } catch {
                }
            }
            // CLOB API: tokens array with price field
            else if (market.tokens && market.tokens.length > 0) {
                // Try to find Yes token, otherwise use first token
                const yesToken = market.tokens.find((t: { outcome?: string; price?: number | string }) =>
                    t.outcome === 'Yes' || t.outcome?.toLowerCase() === 'yes'
                ) || market.tokens[0];

                if (yesToken?.price !== undefined) {
                    // Price might be string or number
                    probability = typeof yesToken.price === 'string'
                        ? parseFloat(yesToken.price)
                        : yesToken.price;
                }
            }

            // Use whichever ID field is available
            const uniqueId = market.id || market.conditionId || market.condition_id || `polymarket-${index}`;
            const slug = market.slug || market.market_slug;
            const endDate = market.endDate || market.end_date_iso;

            return {
                id: uniqueId,
                title: market.question || 'Unknown Market',
                description: market.description,
                url: slug ? `https://polymarket.com/event/${slug}` : undefined,
                image: market.image || market.icon,
                timestamp: endDate ? new Date(endDate).getTime() : undefined,
                tags: market.tags || (market.category ? [market.category] : ['prediction', 'market']),
                metadata: {
                    probability,
                    probabilityPercent: Math.round(probability * 100),
                    volume: market.volumeNum || (market.volume ? parseFloat(market.volume) : undefined),
                    liquidity: market.liquidityNum || (market.liquidity ? parseFloat(market.liquidity) : undefined),
                    endDate,
                    active: market.active,
                    closed: market.closed
                }
            };
        });

        if (items.length > 0) {
        }

        return createOmniData('polymarket', 'prediction_market', { items }, 60000);
    }
};
