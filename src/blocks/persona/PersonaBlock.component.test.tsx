// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PersonaBlockView } from './PersonaBlock';
import { useBlockStore } from '@/core/stores';
import { useWireStore } from '@/core/stores/wireStore';
import { PREVIEW_AI_OFF_MESSAGE } from '@/core/services/mind.engine';
import { createPersonaBlockData, DEFAULT_WIRE_FILTERS } from '@/core/schemas/wire.schema';
import type { DataWire, PersonaBlockData, PersonaChatMessage } from '@/core/schemas/wire.schema';
import type { BlockInstance } from '@/core/schemas/block.schema';

const PERSONA_ID = 'persona_analyst_test1';

function personaBlock(id: string, messages: PersonaChatMessage[] = []): BlockInstance {
    return {
        instance_id: id,
        schema: {
            block_id: 'persona_analyst',
            display_name: 'Analyst',
            category: 'model'
        } as unknown as BlockInstance['schema'],
        status: 'connected',
        last_updated: null,
        data: { ...createPersonaBlockData('analyst'), messages },
        position: { x: 0, y: 0 },
        dimensions: { width: 320, height: 400 },
        shellId: 'root'
    };
}

function seed(messages: PersonaChatMessage[] = []) {
    useBlockStore.setState({ blocks: [personaBlock(PERSONA_ID, messages)], activeShellId: 'root' });
}

function wire(id: string, from: string, to = PERSONA_ID): DataWire {
    return {
        id,
        sourceBlockId: from,
        targetBlockId: to,
        wireType: 'push',
        filters: { ...DEFAULT_WIRE_FILTERS },
        status: 'active',
        shellId: 'root'
    };
}


beforeEach(() => {
    seed();
    useWireStore.setState({ wires: [] });
});

describe('PersonaBlockView — UI wiring', () => {
    it('renders the persona with no chat controls and says AI answers are off', () => {
        render(<PersonaBlockView instanceId={PERSONA_ID} />);
        expect(screen.getByText('Analyst')).toBeTruthy();
        expect(screen.getByText(PREVIEW_AI_OFF_MESSAGE)).toBeTruthy();
        expect(screen.queryByTitle('Think')).toBeNull();
        expect(screen.queryByRole('textbox')).toBeNull();
    });

    it('still shows a saved conversation', () => {
        seed([
            { id: 'm1', role: 'user', content: 'What do you see?', timestamp: 1 },
            { id: 'm2', role: 'assistant', content: 'An old answer', timestamp: 2 }
        ]);
        render(<PersonaBlockView instanceId={PERSONA_ID} />);
        expect(screen.getByText('What do you see?')).toBeTruthy();
        expect(screen.getByText('An old answer')).toBeTruthy();
    });

    it('collapses and expands', () => {
        render(<PersonaBlockView instanceId={PERSONA_ID} />);
        fireEvent.click(screen.getByTitle('Collapse'));
        expect((useBlockStore.getState().getBlock(PERSONA_ID)?.data as PersonaBlockData).isCollapsed).toBe(true);
    });
});

describe('PersonaBlockView — message rendering', () => {
    const message = (role: PersonaChatMessage['role'], content: string): PersonaChatMessage => ({
        id: `m-${content}`, role, content, timestamp: 1
    });

    it('does not execute HTML embedded in a message', () => {
        seed([message('assistant', 'Look: <img src=x onerror="alert(1)">')]);
        const { container } = render(<PersonaBlockView instanceId={PERSONA_ID} />);

        expect(screen.getByText(/Look:/)).toBeTruthy();
        expect(container.querySelector('img')).toBeNull();
    });

    it("leaves the user's own message as literal text", () => {
        seed([message('user', 'what about **this**?')]);
        render(<PersonaBlockView instanceId={PERSONA_ID} />);

        // A user typing asterisks meant asterisks.
        expect(screen.getByText('what about **this**?')).toBeTruthy();
    });
});

describe('PersonaBlockView — empty states', () => {
    it('with no wires and no messages, invites wiring', () => {
        render(<PersonaBlockView instanceId={PERSONA_ID} />);

        expect(screen.getByText(/Wire data blocks to me/i)).toBeTruthy();
        expect(screen.getByText(/Drag from block edge/i)).toBeTruthy();
    });

    it('with wires and no messages, counts them and says AI answers are off', () => {
        useWireStore.setState({ wires: [wire('w1', 'src-fred'), wire('w2', 'src-news')] });

        render(<PersonaBlockView instanceId={PERSONA_ID} />);

        expect(screen.queryByText(/Wire data blocks to me/i)).toBeNull();
        expect(screen.queryByText(/Drag from block edge/i)).toBeNull();
        expect(screen.getByText(/2 sources connected/i)).toBeTruthy();
        expect(screen.getByText(/AI answers are off in the public preview/i)).toBeTruthy();
        expect(screen.queryByText(/Think, or ask a question/i)).toBeNull();
    });
});
