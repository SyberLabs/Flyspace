'use client';

// ============================================
// PROJECT OMNI: POLYMARKET BLOCK VIEW
// ============================================

import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, RefreshCw } from 'lucide-react';
import { PolymarketMarket } from '@/core/schemas/block.schema';
import { formatProbability, formatCurrency, formatRelativeTime } from '@/lib/utils';
import { BlockBodyState, StatusDot } from './BlockSetupCard';
import { itemsOf } from '@/blocks/truth/useFeedBlock';
import type { OmniData } from '@/core/gateway';

export function toMarkets(data: OmniData | null): PolymarketMarket[] {
    return itemsOf(data).map(item => {
        const yes = (item.metadata?.probability as number) || 0.5;
        return {
            id: item.id,
            question: item.title,
            description: item.description,
            outcomes: [
                { id: `${item.id}-yes`, name: 'Yes', probability: yes },
                { id: `${item.id}-no`, name: 'No', probability: 1 - yes }
            ],
            volume: (item.metadata?.volume as number) || 0,
            liquidity: (item.metadata?.liquidity as number) || 0,
            endDate: (item.metadata?.endDate as string) || '',
            category: item.tags?.[0] || 'General',
            tags: item.tags || ['prediction']
        };
    });
}

interface PolymarketViewProps {
    markets: PolymarketMarket[];
    status: string;
    lastUpdated: number | null;
    onRefresh?: () => void;
    error?: string | null;
}

export function PolymarketView({
    markets,
    status,
    lastUpdated,
    onRefresh,
    error
}: PolymarketViewProps) {
    return (
        <div className="h-full flex flex-col">
            {/* Header Controls */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--citadel-border)]">
                <div className="flex items-center gap-2">
                    <StatusDot status={status} />
                    <span className="text-xs text-[var(--text-muted)]">
                        {status === 'connected' && lastUpdated
                            ? formatRelativeTime(lastUpdated)
                            : status}
                    </span>
                </div>
                <div className="flex items-center gap-1">
                    <button onClick={onRefresh} className="btn-ghost p-1.5 rounded-md">
                        <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                </div>
            </div>

            {/* Markets List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
                <BlockBodyState
                    error={error}
                    isLoading={status === 'connecting'}
                    isEmpty={markets.length === 0}
                    loadingLabel="Loading markets..."
                >
                    {markets.map((market) => (
                        <MarketCard key={market.id} market={market} />
                    ))}
                </BlockBodyState>
            </div>
        </div>
    );
}

interface MarketCardProps {
    market: PolymarketMarket;
}

function MarketCard({ market }: MarketCardProps) {
    const yesOutcome = market.outcomes.find(o => o.name === 'Yes');
    const noOutcome = market.outcomes.find(o => o.name === 'No');
    const yesProbability = yesOutcome?.probability || 0;

    // Determine trend (mock - would come from price history)
    const isUp = yesProbability > 0.5;

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[var(--citadel-surface)] border border-[var(--citadel-border)] rounded-lg p-3 hover:border-[var(--citadel-primary)] transition-colors cursor-pointer"
        >
            {/* Question */}
            <p className="text-sm font-medium text-[var(--text-primary)] mb-3 line-clamp-2">
                {market.question}
            </p>

            {/* Probability Display */}
            <div className="flex items-center gap-4 mb-3">
                <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                        <span className="text-xs text-[var(--truth-green)]">YES</span>
                        <div className="flex items-center gap-1">
                            {isUp ? (
                                <TrendingUp className="w-3 h-3 text-[var(--truth-green)]" />
                            ) : (
                                <TrendingDown className="w-3 h-3 text-[var(--truth-red)]" />
                            )}
                            <span className="text-sm font-mono font-semibold text-[var(--text-primary)]">
                                {formatProbability(yesProbability)}
                            </span>
                        </div>
                    </div>
                    <div className="probability-bar">
                        <motion.div
                            className="probability-fill yes"
                            initial={{ width: 0 }}
                            animate={{ width: `${yesProbability * 100}%` }}
                            transition={{ duration: 0.5, ease: 'easeOut' }}
                        />
                    </div>
                </div>

                <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                        <span className="text-xs text-[var(--truth-red)]">NO</span>
                        <span className="text-sm font-mono font-semibold text-[var(--text-primary)]">
                            {formatProbability(noOutcome?.probability || 0)}
                        </span>
                    </div>
                    <div className="probability-bar">
                        <motion.div
                            className="probability-fill no"
                            initial={{ width: 0 }}
                            animate={{ width: `${(noOutcome?.probability || 0) * 100}%` }}
                            transition={{ duration: 0.5, ease: 'easeOut' }}
                        />
                    </div>
                </div>
            </div>

            {/* Volume & Category */}
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>{market.category}</span>
                <span>Vol: {formatCurrency(market.volume)}</span>
            </div>
        </motion.div>
    );
}
