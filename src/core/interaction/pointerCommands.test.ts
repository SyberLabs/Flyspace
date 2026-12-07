// Pointer gestures (drop, close, wire drag) commit through the same engine as speech.
import { describe, expect, it } from 'vitest';
import { point } from './coordinates';
import { InteractionEngine } from './engine';
import { MemoryCanvas, memoryBlock } from '../../../test/speech/memoryCanvas';
import { defaultSpeechCatalog, type SpeechCatalog } from './speech';
import { say } from '../../../test/speech/say';

const CATALOG: SpeechCatalog = {
    blocks: [{ blockId: 'hackernews_feed', displayName: 'Hacker News', aliases: ['hacker news'] }, ...defaultSpeechCatalog().blocks],
    shells: defaultSpeechCatalog().shells
};

function board() {
    const canvas = new MemoryCanvas();
    canvas.blocks.push(memoryBlock('hn', { blockId: 'hackernews_feed', name: 'Hacker News' }));
    canvas.blocks.push(memoryBlock('analyst', {
        blockId: 'persona_analyst',
        name: 'Analyst',
        ports: [{ id: 'in', direction: 'input', dataType: 'any' }, { id: 'out', direction: 'output', dataType: 'text' }],
        x: 400
    }));
    return { canvas, engine: new InteractionEngine(canvas, () => CATALOG) };
}

describe('pointer commands through the engine', () => {
    it('pointerCreate places a vocabulary type, records pointer provenance, and undoes', () => {
        const { canvas, engine } = board();
        const command = engine.pointerCreate('hackernews_feed', { x: 40, y: 60 }, 'sidebar-click');
        expect(command).toMatchObject({ lifecycle: 'committed', action: 'create', modalities: ['pointer'] });
        expect(command.evidence).toEqual(['pointer-add:sidebar-click']);
        expect(command.speech).toBeUndefined();
        const created = canvas.blocks.find(item => item.instance_id === command.subjects[0]);
        expect(created?.position).toEqual({ x: 40, y: 60 });
        expect(created?.schema.display_name).toBe('Hacker News');
        expect(say(engine, 'undo').lifecycle).toBe('committed');
        expect(canvas.getInstance(command.subjects[0])).toBeUndefined();
    });

    it('pointerCreate refuses an unknown type or a negative position', () => {
        const { canvas, engine } = board();
        expect(engine.pointerCreate('shell_exec', { x: 0, y: 0 })).toMatchObject({ lifecycle: 'refused', reason: 'unknown-block-type' });
        expect(engine.pointerCreate('hackernews_feed', { x: -1, y: 0 })).toMatchObject({ lifecycle: 'refused', reason: 'out-of-bounds' });
        expect(canvas.blocks).toHaveLength(2);
    });

    it('pointerDelete removes at once, and spoken undo restores it', () => {
        const { canvas, engine } = board();
        expect(engine.pointerDelete('hn')).toMatchObject({ lifecycle: 'committed', action: 'delete', modalities: ['pointer'] });
        expect(canvas.getInstance('hn')).toBeUndefined();
        expect(say(engine, 'undo').lifecycle).toBe('committed');
        expect(canvas.getInstance('hn')).toBeDefined();
        expect(engine.pointerDelete('missing')).toMatchObject({ lifecycle: 'refused', reason: 'missing-block' });
    });

    it('closing a block drops a spoken delete preview for it, so a later confirm cannot fire', () => {
        const { canvas, engine } = board();
        engine.select(['hn']);
        expect(say(engine, 'delete this').lifecycle).toBe('previewing');
        engine.pointerDelete('hn');
        expect(engine.snapshot().preview).toBeNull();
        expect(say(engine, 'confirm')).toMatchObject({ lifecycle: 'refused', reason: 'nothing-pending' });
        expect(canvas.blocks.map(block => block.instance_id)).toEqual(['analyst']);
    });

    it('a confirm whose block vanished elsewhere refuses and clears the preview', () => {
        const { canvas, engine } = board();
        engine.select(['hn']);
        say(engine, 'delete this');
        canvas.remove('hn');
        expect(say(engine, 'confirm')).toMatchObject({ lifecycle: 'refused', reason: 'missing-block' });
        expect(engine.snapshot().preview).toBeNull();
    });

    it('pointerConnect uses the same admission as spoken wiring and undoes', () => {
        const { canvas, engine } = board();
        expect(engine.pointerConnect('analyst', 'hn')).toMatchObject({ lifecycle: 'refused' });
        expect(canvas.wires).toHaveLength(0);
        const wired = engine.pointerConnect('hn', 'analyst');
        expect(wired).toMatchObject({ lifecycle: 'committed', action: 'connect', target: 'analyst', modalities: ['pointer'] });
        expect(canvas.wires).toHaveLength(1);
        engine.undo();
        expect(canvas.wires).toHaveLength(0);
    });

    it('the speech-disabled path works with no speech adapter constructed', () => {
        const { canvas, engine } = board();
        engine.notePoint(point('canvas', 10, 10), Date.now());
        const placed = engine.pointerCreate('persona_researcher', { x: 700, y: 20 });
        expect(placed.lifecycle).toBe('committed');
        expect(engine.pointerMove(placed.subjects[0], { x: 720, y: 40 }).lifecycle).toBe('committed');
        expect(engine.pointerConnect('hn', placed.subjects[0]).lifecycle).toBe('committed');
        expect(engine.pointerDelete(placed.subjects[0]).lifecycle).toBe('committed');
        expect(engine.snapshot().traces.every(trace => trace.speechObservationId === undefined)).toBe(true);
        expect(canvas.blocks).toHaveLength(2);
    });
});
