// In-memory CanvasMutator for conformance tests and the field harness.
// No stores, no persistence.

import type { BlockInstance, PortSchema } from '@/core/schemas/block.schema';
import type { CanvasMutator, RemovedBlock } from '@/core/interaction/engine';
import { evaluateWireAdmission } from '@/core/interaction/ports';
import type { SpeechShellKind } from '@/core/interaction/speech';
import type { CanvasBlockView } from '@/core/interaction/types';

const ANY_IN: PortSchema = { id: 'in', direction: 'input', dataType: 'any' };
const TEXT_OUT: PortSchema = { id: 'out', direction: 'output', dataType: 'text' };
const JSON_OUT: PortSchema = { id: 'out', direction: 'output', dataType: 'json' };

interface MemoryBlockOptions {
    blockId: string;
    name: string;
    tags: string[];
    ports: PortSchema[];
    shellId: string;
    x: number;
    y: number;
}

export function memoryBlock(id: string, options: Partial<MemoryBlockOptions> = {}): BlockInstance {
    const o: MemoryBlockOptions = { blockId: id, name: id, tags: [], ports: [JSON_OUT], shellId: 'root', x: 0, y: 0, ...options };
    return {
        instance_id: id,
        schema: { block_id: o.blockId, display_name: o.name, category: 'workspace', semantic_tags: o.tags, ports: o.ports },
        status: 'disconnected',
        last_updated: null,
        data: null,
        position: { x: o.x, y: o.y },
        dimensions: { width: 200, height: 120 },
        shellId: o.shellId
    };
}

export class MemoryCanvas implements CanvasMutator {
    blocks: BlockInstance[] = [];
    wires: Array<{ id: string; source: string; target: string }> = [];
    shell = 'root';
    private created = 0;

    listBlocks(): CanvasBlockView[] {
        return this.blocks.map(item => ({
            id: item.instance_id,
            shellId: item.shellId,
            blockId: item.schema.block_id,
            name: item.schema.display_name,
            tags: item.schema.semantic_tags,
            x: item.position.x,
            y: item.position.y,
            width: item.dimensions.width,
            height: item.dimensions.height
        }));
    }
    getInstance(id: string): BlockInstance | undefined { return this.blocks.find(item => item.instance_id === id); }
    activeShell(): string { return this.shell; }
    move(id: string, x: number, y: number): { x: number; y: number } {
        const item = this.getInstance(id);
        const from = { x: item?.position.x ?? 0, y: item?.position.y ?? 0 };
        if (item) item.position = { x, y };
        return from;
    }
    add(blockId: string, displayName: string, at: { x: number; y: number }): string {
        this.created += 1;
        const id = `${blockId}_${this.created}`;
        this.blocks.push(memoryBlock(id, {
            blockId,
            name: displayName,
            ports: blockId.startsWith('persona') ? [ANY_IN, TEXT_OUT] : [JSON_OUT],
            shellId: this.shell,
            ...at
        }));
        return id;
    }
    remove(id: string): RemovedBlock | undefined {
        const item = this.getInstance(id);
        this.blocks = this.blocks.filter(entry => entry.instance_id !== id);
        return item ? { block: item, wires: [] } : undefined;
    }
    restore(removed: RemovedBlock): void { this.blocks.push(removed.block); }
    connect(sourceId: string, targetId: string): { ok: true; wireId: string } | { ok: false; reason: string } {
        // Stands in for wireStore's admission (typed ports; no projections here).
        const admission = evaluateWireAdmission(this.getInstance(sourceId), this.getInstance(targetId));
        if (!admission.ok) return { ok: false, reason: admission.reason };
        const wireId = `wire_${this.wires.length + 1}`;
        this.wires.push({ id: wireId, source: sourceId, target: targetId });
        return { ok: true as const, wireId };
    }
    disconnect(wireId: string): void { this.wires = this.wires.filter(wire => wire.id !== wireId); }
    openShell(target: SpeechShellKind): { ok: true; name: string; previousShellId: string } {
        const previousShellId = this.shell;
        this.shell = target.kind === 'root' ? 'root' : target.id;
        return { ok: true as const, name: target.name, previousShellId };
    }
}
