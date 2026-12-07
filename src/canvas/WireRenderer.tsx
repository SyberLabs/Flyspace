'use client';

// ============================================
// PROJECT OMNI: WIRE RENDERER
// Elbow wires from each source block's output to its target's input.
// ============================================

import { useMemo, useState, useCallback } from 'react';
import { useWireStore } from '@/core/stores/wireStore';
import { useBlockStore } from '@/core/stores';
import { useUIStore } from '@/core/stores/uiStore';
import { DataWire, WireType } from '@/core/schemas/wire.schema';
import { elbow, polylineToPath, midpoint } from './wirePath';

interface WireRendererProps {
    activeDragId?: string | null;
    dragDelta?: { x: number; y: number } | null;
    shellId?: string;
}

/**
 * Wire type colors (SyberLabs Atlas v2: blue, success, violet, amber)
 */
const WIRE_COLORS: Record<WireType, string> = {
    push: '#4890f0',
    pull: '#6ff5a8',
    contextual: '#9a6bff',
    reactive: '#ffb54a'
};

const STROKE = 1.75;
const STROKE_EMPHASIS = 2.5;
/** Dark casing under each wire so crossings stay readable. */
const CASING = 5;

function wireColor(wire: DataWire): string {
    if (wire.status === 'error') return '#ef4444';
    if (wire.status === 'stale') return '#f59e0b';
    if (wire.status === 'disconnected') return '#6b7280';
    return WIRE_COLORS[wire.wireType || 'push'];
}

export function WireRenderer({ activeDragId, dragDelta, shellId }: WireRendererProps) {
    const wires = useWireStore(state => state.wires);
    const getWiresByShell = useWireStore(state => state.getWiresByShell);
    const removeWire = useWireStore(state => state.removeWire);
    const blocks = useBlockStore(state => state.blocks);
    const activeShellId = useBlockStore(state => state.activeShellId);
    const selectedBlockId = useUIStore(state => state.selectedBlockId);

    const [hoveredWireId, setHoveredWireId] = useState<string | null>(null);
    const currentShell = shellId || activeShellId;

    // Filter wires by shell
    const shellWires = useMemo(() => {
        return currentShell ? getWiresByShell(currentShell) : wires;
    }, [wires, currentShell, getWiresByShell]);

    const wirePaths = useMemo(() => {
        const byId = new Map(blocks.map(b => [b.instance_id, b]));
        const boxOf = (id: string) => {
            const b = byId.get(id);
            if (!b) return undefined;
            const delta = activeDragId === id && dragDelta ? dragDelta : { x: 0, y: 0 };
            return { x: b.position.x + delta.x, y: b.position.y + delta.y, ...b.dimensions };
        };
        return shellWires.flatMap(wire => {
            const source = boxOf(wire.sourceBlockId);
            const target = boxOf(wire.targetBlockId);
            if (!source || !target) return [];
            const points = elbow(source, target);
            return [{
                wire,
                path: polylineToPath(points),
                start: points[0],
                end: points[points.length - 1],
                mid: midpoint(points),
                sourceName: byId.get(wire.sourceBlockId)?.schema.display_name ?? '',
                targetName: byId.get(wire.targetBlockId)?.schema.display_name ?? ''
            }];
        });
    }, [shellWires, blocks, activeDragId, dragDelta]);

    const handleRemoveWire = useCallback((wireId: string) => {
        if (confirm('Remove this wire?')) {
            removeWire(wireId);
            setHoveredWireId(null);
        }
    }, [removeWire]);

    if (wirePaths.length === 0) return null;

    // Emphasis: the hovered wire, else the selected block's wires. Others recede.
    const focusIds = hoveredWireId
        ? new Set([hoveredWireId])
        : selectedBlockId
            ? new Set(wirePaths
                .filter(p => p.wire.sourceBlockId === selectedBlockId || p.wire.targetBlockId === selectedBlockId)
                .map(p => p.wire.id))
            : null;
    const hasFocus = !!focusIds && focusIds.size > 0;
    const colorById = new Map(wirePaths.map(p => [p.wire.id, wireColor(p.wire)]));

    // Paint order: the selected block's wires on top. (Hover does not
    // reorder: moving the node under the pointer would flicker; the hovered
    // wire gets an overlay.)
    const selectedIds = !hoveredWireId ? focusIds : null;
    const ordered = [...wirePaths].sort((a, b) =>
        Number(!!selectedIds?.has(a.wire.id)) - Number(!!selectedIds?.has(b.wire.id)));
    const hovered = hoveredWireId ? wirePaths.find(p => p.wire.id === hoveredWireId) : undefined;

    return (
        <svg
            className="wire-layer"
            style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                pointerEvents: 'none',
                zIndex: 5,
                overflow: 'visible'
            }}
        >
            {ordered.map(({ wire, path, start, end }) => {
                const isFocused = !!focusIds?.has(wire.id);
                const color = colorById.get(wire.id)!;
                const dimmed = hasFocus && !isFocused;
                const width = isFocused ? STROKE_EMPHASIS : STROKE;

                return (
                    <g
                        key={wire.id}
                        data-testid="wire"
                        data-wire-status={wire.status}
                        data-wire-id={wire.id}
                        data-source-id={wire.sourceBlockId}
                        data-target-id={wire.targetBlockId}
                        style={{ opacity: dimmed ? 0.28 : 1, transition: 'opacity 0.15s ease' }}
                    >
                        {/* Casing: a dark band under the wire */}
                        <path
                            d={path}
                            fill="none"
                            stroke="var(--citadel-void)"
                            strokeWidth={CASING}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />

                        {/* Main wire path */}
                        <path
                            d={path}
                            data-wire-main="true"
                            fill="none"
                            stroke={color}
                            strokeWidth={width}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            style={{ transition: 'stroke-width 0.15s ease' }}
                        />

                        {/* Output end: a small terminal dot */}
                        <circle cx={start.x} cy={start.y} r={2.25} fill={color} />

                        {/* Input end: an arrowhead into the port */}
                        <polygon
                            points={`${end.x},${end.y} ${end.x - 7},${end.y - 3.75} ${end.x - 7},${end.y + 3.75}`}
                            fill={color}
                        />

                        {/* Hover area - wider invisible path */}
                        <path
                            d={path}
                            fill="none"
                            stroke="transparent"
                            strokeWidth={12}
                            style={{ cursor: 'pointer', pointerEvents: 'stroke' }}
                            onMouseEnter={() => setHoveredWireId(wire.id)}
                            onMouseLeave={() => setHoveredWireId(null)}
                            onClick={() => handleRemoveWire(wire.id)}
                        />
                    </g>
                );
            })}

            {/* Hovered wire, redrawn on top of everything */}
            {hovered && (
                <path
                    d={hovered.path}
                    fill="none"
                    stroke={colorById.get(hovered.wire.id)}
                    strokeWidth={STROKE_EMPHASIS}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ pointerEvents: 'none', filter: `drop-shadow(0 0 4px ${colorById.get(hovered.wire.id)})` }}
                />
            )}

            {/* Label at midpoint - [Source → Target] */}
            {hovered && (
                <g transform={`translate(${hovered.mid.x}, ${hovered.mid.y})`} style={{ pointerEvents: 'none' }}>
                    <rect
                        x={-80}
                        y={-30}
                        width={160}
                        height={22}
                        rx={4}
                        fill="rgba(0,0,0,0.9)"
                        stroke={colorById.get(hovered.wire.id)}
                        strokeWidth={1}
                    />
                    <text
                        textAnchor="middle"
                        y={-15}
                        fill="white"
                        fontSize={11}
                        fontFamily="system-ui, sans-serif"
                    >
                        {hovered.sourceName} → {hovered.targetName}
                    </text>
                </g>
            )}
        </svg>
    );
}
