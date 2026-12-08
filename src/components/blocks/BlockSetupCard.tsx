'use client';

import type { ReactNode } from 'react';
import { AlertCircle, RefreshCw, Settings2 } from 'lucide-react';
import { cn } from '@/lib/utils';

// The server names the env var to set. That is configuration, not a crash.
const SETUP_HINT = /\b[A-Z][A-Z0-9_]*_KEY\b|\.env\b/;

function isSetupError(message: string): boolean {
    return SETUP_HINT.test(message);
}

export function BlockSetupCard({ message }: { message: string }) {
    const setup = isSetupError(message);
    const Icon = setup ? Settings2 : AlertCircle;

    return (
        <div
            data-testid="block-setup-card"
            data-kind={setup ? 'setup' : 'error'}
            className="flex flex-col items-center justify-center text-center py-8 px-4"
        >
            <Icon
                className={
                    setup
                        ? 'w-6 h-6 mb-2 text-[var(--truth-amber)] opacity-80'
                        : 'w-6 h-6 mb-2 text-[var(--text-muted)] opacity-70'
                }
            />
            <p className="text-xs font-medium text-[var(--text-primary)]">
                {setup ? 'Needs configuration' : "Couldn't load"}
            </p>
            <p className="mt-1.5 text-xs text-[var(--text-muted)] max-w-[240px] leading-relaxed break-words">
                {message}
            </p>
        </div>
    );
}

export function BlockBodyState({
    error,
    isLoading,
    isEmpty,
    loadingLabel = 'Loading...',
    children
}: {
    error?: string | null;
    isLoading: boolean;
    isEmpty: boolean;
    loadingLabel?: string;
    children: ReactNode;
}) {
    if (error) return <BlockSetupCard message={error} />;
    if (isEmpty) {
        return (
            <div className="text-center text-[var(--text-muted)] py-8 text-xs">
                {isLoading ? loadingLabel : 'No results'}
            </div>
        );
    }
    return <>{children}</>;
}

const STATUS_DOT: Record<string, string> = {
    connected: 'bg-[var(--truth-green)]',
    connecting: 'bg-[var(--truth-amber)] animate-pulse',
    error: 'bg-[var(--truth-red)]'
};

/** The connection dot every live data block shows in its header. */
export function StatusDot({ status }: { status: string }) {
    return <div className={`w-2 h-2 rounded-full ${STATUS_DOT[status] ?? 'bg-[var(--text-muted)]'}`} />;
}

interface FeedFrameProps {
    feed: { status: string; refresh: () => void; error: string | null; lastUpdated?: number | null };
    label: ReactNode;
    isEmpty: boolean;
    loadingLabel: string;
    icon?: ReactNode;
    aside?: ReactNode;
    controls?: ReactNode;
    bodyClassName?: string;
    /** Show "Updated <time>" under the body. */
    footer?: boolean;
    children: ReactNode;
}

/** Header (status, label, refresh), optional controls, body state and footer shared by every live data block. */
export function FeedFrame({ feed, label, isEmpty, loadingLabel, icon, aside, controls, bodyClassName, footer, children }: FeedFrameProps) {
    return (
        <div className="h-full flex flex-col">
            <div className="px-3 py-2 border-b border-[var(--citadel-border)]">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <StatusDot status={feed.status} />
                        {icon}
                        <span className="text-xs text-[var(--text-muted)]">{label}</span>
                    </div>
                    <div className="flex items-center gap-1">
                        {aside}
                        <button onClick={feed.refresh} className="btn-ghost p-1.5 rounded-md" type="button">
                            <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
                {controls}
            </div>
            <div className={cn('flex-1 overflow-y-auto', bodyClassName)}>
                <BlockBodyState error={feed.error} isLoading={feed.status === 'connecting'} isEmpty={isEmpty} loadingLabel={loadingLabel}>
                    {children}
                </BlockBodyState>
            </div>
            {footer === true && feed.lastUpdated ? (
                <div className="px-3 py-2 text-[10px] text-[var(--text-muted)] border-t border-[var(--citadel-border)]">
                    Updated {new Date(feed.lastUpdated).toLocaleString()}
                </div>
            ) : null}
        </div>
    );
}

export const FILTER_INPUT = 'px-2.5 py-1.5 bg-[var(--citadel-bg)] border border-[var(--citadel-border)] rounded-md text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--citadel-primary)]';

export interface FilterField<K extends string> { key: K; placeholder: string; width: string }

/** A row of text filters; Enter in any field or the Apply button applies them. */
export function FilterBar<K extends string>({ fields, draft, onDraft, onApply }: {
    fields: readonly FilterField<K>[];
    draft: Record<K, string>;
    onDraft: (key: K, value: string) => void;
    onApply: () => void;
}) {
    return (
        <div className="mt-2 flex flex-wrap items-center gap-2">
            {fields.map(field => (
                <input
                    key={field.key}
                    type="text"
                    value={draft[field.key]}
                    onChange={(e) => onDraft(field.key, e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') onApply(); }}
                    placeholder={field.placeholder}
                    className={cn(field.width, FILTER_INPUT)}
                />
            ))}
            <button
                onClick={onApply}
                className="px-2.5 py-1.5 text-xs font-medium text-[var(--citadel-primary)] hover:bg-[var(--citadel-primary)]/10 rounded-md transition-colors"
            >
                Apply
            </button>
        </div>
    );
}

