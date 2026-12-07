'use client';

// ============================================
// PROJECT OMNI: CRYPTO MARKETS BLOCK VIEW
// ============================================

import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, RefreshCw, ExternalLink } from 'lucide-react';
import { BlockBodyState, StatusDot } from './BlockSetupCard';
import { itemsOf } from '@/blocks/truth/useFeedBlock';
import type { OmniData } from '@/core/gateway';

export interface CryptoAsset {
    id: string;
    symbol: string;
    name: string;
    image: string;
    price: number;
    priceFormatted: string;
    marketCap: number;
    marketCapRank: number;
    volume24h: number;
    priceChange24h: number;
    priceChangePercent24h: number;
    high24h: number;
    low24h: number;
    trend: 'up' | 'down' | 'neutral';
}

const num = (meta: Record<string, unknown> | undefined, key: string) => (meta?.[key] as number) || 0;

export function toCryptoAssets(data: OmniData | null): CryptoAsset[] {
    return itemsOf(data).map(item => ({
        id: item.id,
        symbol: (item.metadata?.symbol as string) || item.id.toUpperCase(),
        name: item.title.split(' (')[0] || item.title,
        image: item.image || '',
        price: num(item.metadata, 'price'),
        priceFormatted: (item.metadata?.priceFormatted as string) || item.description || '$0.00',
        marketCap: num(item.metadata, 'marketCap'),
        marketCapRank: num(item.metadata, 'marketCapRank'),
        volume24h: num(item.metadata, 'volume24h'),
        priceChange24h: num(item.metadata, 'priceChange24h'),
        priceChangePercent24h: num(item.metadata, 'priceChangePercent24h'),
        high24h: num(item.metadata, 'high24h'),
        low24h: num(item.metadata, 'low24h'),
        trend: (item.metadata?.trend as CryptoAsset['trend']) || 'neutral'
    }));
}

interface CryptoViewProps {
    assets: CryptoAsset[];
    status: string;
    onRefresh?: () => void;
    error?: string | null;
}

export function CryptoView({ assets, status, onRefresh, error }: CryptoViewProps) {
    return (
        <div className="h-full flex flex-col">
            {/* Header Controls */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--citadel-border)]">
                <div className="flex items-center gap-2">
                    <StatusDot status={status} />
                    <span className="text-xs text-[var(--text-muted)]">
                        {assets.length} coins
                    </span>
                </div>
                <button onClick={onRefresh} className="btn-ghost p-1.5 rounded-md">
                    <RefreshCw className="w-3.5 h-3.5" />
                </button>
            </div>

            {/* Assets List */}
            <div className="flex-1 overflow-y-auto">
                <BlockBodyState
                    error={error}
                    isLoading={status === 'connecting'}
                    isEmpty={assets.length === 0}
                    loadingLabel="Loading crypto data..."
                >
                    {assets.map((asset, index) => (
                        <CryptoAssetCard key={asset.id} asset={asset} index={index} />
                    ))}
                </BlockBodyState>
            </div>
        </div>
    );
}

interface CryptoAssetCardProps {
    asset: CryptoAsset;
    index: number;
}

function CryptoAssetCard({ asset, index }: CryptoAssetCardProps) {
    const isPositive = asset.priceChangePercent24h > 0;
    const isNegative = asset.priceChangePercent24h < 0;

    const changeColor = isPositive
        ? 'var(--truth-green)'
        : isNegative
            ? 'var(--truth-red)'
            : 'var(--text-muted)';

    const TrendIcon = isPositive ? TrendingUp : isNegative ? TrendingDown : null;

    // Format large numbers
    const formatNumber = (num: number) => {
        if (num >= 1e12) return `$${(num / 1e12).toFixed(2)}T`;
        if (num >= 1e9) return `$${(num / 1e9).toFixed(2)}B`;
        if (num >= 1e6) return `$${(num / 1e6).toFixed(2)}M`;
        return `$${num.toLocaleString()}`;
    };

    return (
        <motion.a
            href={`https://www.coingecko.com/en/coins/${asset.id}`}
            target="_blank"
            rel="noopener noreferrer"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.03 }}
            className="flex items-center gap-3 p-3 border-b border-[var(--citadel-border)] hover:bg-[var(--citadel-elevated)] transition-colors group"
        >
            {/* Rank */}
            <span className="text-xs text-[var(--text-muted)] w-5">
                #{asset.marketCapRank}
            </span>

            {/* Coin Icon */}
            <div className="w-8 h-8 flex-shrink-0 rounded-full overflow-hidden bg-[var(--citadel-border)]">
                {asset.image && (
                    <img
                        src={asset.image}
                        alt={asset.symbol}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                        }}
                    />
                )}
            </div>

            {/* Name & Symbol */}
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                    <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {asset.name}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">
                        {asset.symbol}
                    </span>
                </div>
                <div className="text-xs text-[var(--text-muted)]">
                    MCap: {formatNumber(asset.marketCap)}
                </div>
            </div>

            {/* Price & Change */}
            <div className="text-right">
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                    {asset.priceFormatted}
                </div>
                <div
                    className="flex items-center justify-end gap-1 text-xs font-medium"
                    style={{ color: changeColor }}
                >
                    {TrendIcon && <TrendIcon className="w-3 h-3" />}
                    {isPositive ? '+' : ''}{asset.priceChangePercent24h?.toFixed(2)}%
                </div>
            </div>

            {/* External Link Icon */}
            <ExternalLink className="w-4 h-4 text-[var(--text-muted)] opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
        </motion.a>
    );
}
