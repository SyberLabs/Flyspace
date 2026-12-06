'use client';

// The Mind panel: pick a persona, read and clear context pools.

import { useState, useEffect, useRef } from 'react';
import { useMindStore } from '@/core/stores';
import type { PersonaConfig, ContextPool } from '@/core/schemas/mind.schema';
import { ContextCaptureModal } from './ContextCaptureModal';
import './MindPanel.css';
interface MindPanelProps {
    isOpen: boolean;
    onClose: () => void;
}

export function MindPanel({ isOpen, onClose }: MindPanelProps) {
    const [activeTab, setActiveTab] = useState<'personas' | 'context'>('personas');

    // Tool state
    const [activeTool, setActiveTool] = useState<'cursor' | 'highlighter'>('cursor');
    const [selectionModalOpen, setSelectionModalOpen] = useState(false);
    const [selectedText, setSelectedText] = useState('');

    const { personas, activePersonaId, contextPools, setActivePersona, clearEphemeralContext } = useMindStore();

    const activePersona = personas.find(p => p.id === activePersonaId);

    // Highlighter Listener
    const handleMouseUp = () => {
        if (activeTool !== 'highlighter') return;

        const selection = window.getSelection();
        const text = selection?.toString().trim();

        if (text && text.length > 0) {
            setSelectedText(text);
            setSelectionModalOpen(true);
        }
    };

    // Initial focus lands on the dialog itself when it opens.
    const panelRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (isOpen) panelRef.current?.focus();
    }, [isOpen]);

    // Escape closes the panel unless the context capture modal is open; it owns
    // the key while it is up.
    const handlePanelKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (e.key !== 'Escape') return;
        if (selectionModalOpen) return;
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div className="mind-panel-overlay" onClick={onClose} onMouseUp={handleMouseUp}>
            {/* Modal: the overlay covers the canvas and a click on it closes */}
            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="mind-panel-title"
                tabIndex={-1}
                onKeyDown={handlePanelKeyDown}
                className={`mind-panel ${activeTool === 'highlighter' ? 'cursor-text' : ''}`}
                onClick={e => e.stopPropagation()}
            >
                {/* Glossy highlight overlay */}
                <div className="mind-panel-highlight" />

                {/* Floating bubbles background */}
                <div className="mind-bubbles">
                    <div className="bubble bubble-1" />
                    <div className="bubble bubble-2" />
                    <div className="bubble bubble-3" />
                    <div className="bubble bubble-4" />
                    <div className="bubble bubble-5" />
                </div>

                {/* Header */}
                <header className="mind-panel-header">
                    <div className="mind-title">
                        <span className="mind-icon" aria-hidden="true">🧠</span>
                        <div>
                            <h2 id="mind-panel-title">The Mind</h2>
                            <span className="mind-subtitle">Cognitive Substrate v2.0</span>
                        </div>
                    </div>

                    {/* Tool Strip */}
                    <div className="flex bg-black/20 rounded-lg p-1 gap-1 border border-white/5 mx-4">
                        <button
                            className={`p-1.5 rounded text-sm transition-colors ${activeTool === 'cursor' ? 'bg-white/10 text-white' : 'text-white/50 hover:text-white'}`}
                            onClick={() => setActiveTool('cursor')}
                            title="Cursor Mode"
                            aria-label="Cursor Mode"
                            aria-pressed={activeTool === 'cursor'}
                        >
                            🖱️
                        </button>
                        <button
                            className={`p-1.5 rounded text-sm transition-colors ${activeTool === 'highlighter' ? 'bg-[var(--cyan-glow)]/20 text-[var(--cyan-glow)]' : 'text-white/50 hover:text-white'}`}
                            onClick={() => setActiveTool('highlighter')}
                            title="Context Highlighter"
                            aria-label="Context Highlighter"
                            aria-pressed={activeTool === 'highlighter'}
                        >
                            🖊️
                        </button>
                    </div>

                    <button className="mind-close" onClick={onClose} aria-label="Close The Mind">✕</button>
                </header>

                {/* Shell Mind Content */}
                <>
                        {/* Navigation Tabs */}
                        <nav className="mind-tabs">
                            {[
                                { id: 'personas', icon: '👤', label: 'Personas' },
                                { id: 'context', icon: '💭', label: 'Context' }
                            ].map(tab => (
                                <button
                                    key={tab.id}
                                    className={`mind-tab ${activeTab === tab.id ? 'active' : ''}`}
                                    onClick={() => setActiveTab(tab.id as typeof activeTab)}
                                >
                                    <span className="tab-icon">{tab.icon}</span>
                                    <span className="tab-label">{tab.label}</span>
                                </button>
                            ))}
                        </nav>

                        {/* Content */}
                        <main className="mind-content">
                            {activeTab === 'personas' && (
                                <PersonasView
                                    personas={personas}
                                    activePersonaId={activePersonaId}
                                    onSelect={setActivePersona}
                                />
                            )}
                            {activeTab === 'context' && (
                                <ContextPoolsView pools={contextPools} onClearAll={clearEphemeralContext} />
                            )}
                        </main>

                        {/* Footer with Think Button */}
                        <footer className="mind-footer">
                            {activePersona && (
                                <div className="active-persona-badge">
                                    <span className="persona-avatar">{activePersona.avatar}</span>
                                    <span className="persona-name">{activePersona.name}</span>
                                    <span className="persona-status">Active</span>
                                </div>
                            )}

                            <button className="think-button" disabled>
                                <span className="think-icon">✨</span>
                                <span>Think</span>
                            </button>
                        </footer>
                </>

                <ContextCaptureModal
                    isOpen={selectionModalOpen}
                    onClose={() => setSelectionModalOpen(false)}
                    selectedText={selectedText}
                />
            </div>

        </div>
    );
}

// ============================================
// PERSONAS VIEW
// ============================================

interface PersonasViewProps {
    personas: PersonaConfig[];
    activePersonaId: string;
    onSelect: (id: string) => void;
}

function PersonasView({ personas, activePersonaId, onSelect }: PersonasViewProps) {
    return (
        <div>
            <div className="personas-grid">
                {personas.map(persona => (
                <button
                    key={persona.id}
                    className={`persona-card ${persona.id === activePersonaId ? 'active' : ''}`}
                    onClick={() => onSelect(persona.id)}
                >
                    <div className="persona-card-highlight" />
                    <div className="persona-avatar-large">{persona.avatar}</div>
                    <h3 className="persona-name">{persona.name}</h3>
                    <p className="persona-description">{persona.description}</p>

                    {persona.id === activePersonaId && (
                        <div className="persona-active-badge">✓ Active</div>
                    )}
                </button>
                ))}
            </div>
        </div>
    );
}

// ============================================
// CONTEXT POOLS VIEW
// ============================================

interface ContextPoolsViewProps {
    pools: ContextPool[];
    onClearAll: () => void;
}

function ContextPoolsView({ pools, onClearAll }: ContextPoolsViewProps) {
    const [expandedPool, setExpandedPool] = useState<string | null>(null);
    const unpinBlock = useMindStore(state => state.unpinBlock);
    const clearFocus = useMindStore(state => state.clearFocus);

    // Separate focus pool from others
    const focusPool = pools.find(p => p.id === 'focus');
    const otherPools = pools.filter(p => p.id !== 'focus');

    const observationsPool = pools.find(p => p.id === 'observations');

    return (
        <div className="context-pools">
            {/* Header Actions */}
            <div className="flex justify-between items-center mb-4 px-2">
                <h3 className="text-sm font-medium text-white/50 uppercase tracking-wider">Context Memory</h3>
                <button
                    onClick={onClearAll}
                    className="text-xs px-2 py-1 rounded bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 transition-colors flex items-center gap-1"
                    title="Clear Observations, Predictions, Directives"
                >
                    <span>🗑️</span> Clear Context
                </button>
            </div>

            {/* Focused Blocks Section - Always visible at top */}
            {focusPool && (
                <div className="focus-section">
                    <div className="focus-header">
                        <span className="focus-icon">📍</span>
                        <span className="focus-title">Focused Blocks</span>
                        <span className="focus-count">{focusPool.entries.length}/5</span>
                        {focusPool.entries.length > 0 && (
                            <button
                                className="focus-clear-btn"
                                onClick={() => clearFocus()}
                            >
                                Clear All
                            </button>
                        )}
                    </div>

                    {focusPool.entries.length === 0 ? (
                        <div className="focus-empty">
                            <p>No blocks pinned</p>
                            <p className="focus-hint">Click 📌 on any block to focus it for deep analysis</p>
                        </div>
                    ) : (
                        <div className="focus-blocks">
                            {focusPool.entries.map(entry => (
                                <div key={entry.id} className="focus-block-item">
                                    <div className="focus-block-header">
                                        <span className="focus-block-type">
                                            {(entry.metadata?.blockType as string) || 'block'}
                                        </span>
                                        <button
                                            className="focus-unpin-btn"
                                            onClick={() => entry.sourceBlockId && unpinBlock(entry.sourceBlockId)}
                                            title="Unpin"
                                            aria-label="Unpin"
                                        >
                                            ✕
                                        </button>
                                    </div>
                                    <p className="focus-block-content">
                                        {entry.content.slice(0, 200)}...
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Awareness Status */}
            {observationsPool && (
                <div className="awareness-section">
                    <div className="awareness-header">
                        <span className="awareness-icon">👁️</span>
                        <span className="awareness-title">Awareness</span>
                        <span className="awareness-status">
                            {observationsPool.entries.length} observations tracked
                        </span>
                    </div>
                </div>
            )}

            {/* Other Context Pools */}
            <div className="pools-divider" />

            {otherPools.map(pool => (
                <div
                    key={pool.id}
                    className={`context-pool ${expandedPool === pool.id ? 'expanded' : ''}`}
                >
                    <button
                        className="pool-header"
                        onClick={() => setExpandedPool(expandedPool === pool.id ? null : pool.id)}
                    >
                        <span className="pool-icon">{pool.icon}</span>
                        <div className="pool-info">
                            <span className="pool-name">{pool.name}</span>
                            <span className="pool-count">{pool.entries.length} entries</span>
                        </div>
                        <div className="pool-capacity">
                            <div
                                className="pool-capacity-fill"
                                style={{ width: `${(pool.entries.length / pool.maxEntries) * 100}%` }}
                            />
                        </div>
                        <span className="pool-expand-icon">
                            {expandedPool === pool.id ? '▼' : '▶'}
                        </span>
                    </button>

                    {expandedPool === pool.id && (
                        <div className="pool-entries">
                            {pool.entries.length === 0 ? (
                                <div className="pool-empty">No entries yet</div>
                            ) : (
                                pool.entries.slice(-5).reverse().map(entry => (
                                    <div key={entry.id} className="pool-entry">
                                        <span className="entry-type">{entry.type}</span>
                                        <p className="entry-content">{entry.content}</p>
                                        <span className="entry-time">
                                            {new Date(entry.timestamp).toLocaleTimeString()}
                                        </span>
                                    </div>
                                ))
                            )}
                        </div>
                    )}
                </div>
            ))}

        </div>
    );
}
