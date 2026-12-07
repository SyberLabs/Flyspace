// Built-in speech capability. Speak and Listen are local handlers on the
// same manifest gate as OpenAPI — manual invocation, no secret, no network.
// The browser engine is replaceable so tests never touch a real microphone.
// Listen uses the push-to-talk recognizer; there is one speech engine.

import { newId } from '../id';
import { sealManifest, validateManifest, type CapabilityManifest } from './manifest';
import type { LocalCall } from './execute';
import { browserSpeechAdapter } from '../interaction/browserSpeechAdapter';
import { SpeechAdapterError, type SpeechAdapter } from '../interaction/speechObservation';

const MAX_UTTERANCE = 5_000;

export interface SpeechSupport {
    speak: boolean;
    listen: boolean;
}

export type SpeechSource = 'on_device' | 'browser_service' | 'remote' | 'unknown';

export interface SpeechSession {
    id: string;
    signal: AbortSignal;
    cancel: () => void;
}

export interface SpeechEngine {
    supported(): SpeechSupport;
    locality?(): { speak: SpeechSource; listen: SpeechSource };
    speak(text: string, session?: SpeechSession): Promise<void>;
    listen(lang?: string, session?: SpeechSession): Promise<string>;
}

let activeSpeakId: string | null = null;

export function openSpeechSession(kind: 'speak' | 'listen'): SpeechSession {
    const id = `${kind}_${newId()}`;
    const controller = new AbortController();
    return {
        id,
        signal: controller.signal,
        cancel() {
            controller.abort();
            if (activeSpeakId === id) {
                activeSpeakId = null;
                if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
            }
        }
    };
}

function speechSource(kind: 'speak' | 'listen'): SpeechSource {
    return getSpeechEngine().locality?.()?.[kind] ?? 'unknown';
}

let engineOverride: SpeechEngine | null = null;

export function setSpeechEngine(engine: SpeechEngine | null): void {
    engineOverride = engine;
}

export function getSpeechEngine(): SpeechEngine {
    return engineOverride ?? browserSpeechEngine;
}

export function speechManifests(): CapabilityManifest[] {
    return [speakManifest(), listenManifest()].flatMap(manifest => {
        const validated = validateManifest(manifest);
        return validated.ok && validated.manifest ? [validated.manifest] : [];
    });
}

export async function runSpeechHandler(
    handler: string,
    args: Record<string, unknown>,
    call?: LocalCall
): Promise<unknown> {
    if (handler === 'speech.speak') {
        const text = typeof args.text === 'string' ? args.text.trim() : '';
        if (!text) throw new Error('Nothing to speak');
        if (text.length > MAX_UTTERANCE) throw new Error('Utterance exceeds 5000 characters');
        const session = openSpeechSession('speak');
        if (call?.signal) call.signal.addEventListener('abort', () => session.cancel(), { once: true });
        activeSpeakId = session.id;
        try {
            await getSpeechEngine().speak(text, session);
        } finally {
            if (activeSpeakId === session.id) activeSpeakId = null;
        }
        if (session.signal.aborted) throw new DOMException('Speech canceled', 'AbortError');
        return { spoken: text, source: speechSource('speak'), sessionId: session.id };
    }
    if (handler === 'speech.listen') {
        const lang = typeof args.lang === 'string' && args.lang.trim() ? args.lang.trim() : undefined;
        const session = openSpeechSession('listen');
        if (call?.signal) call.signal.addEventListener('abort', () => session.cancel(), { once: true });
        const transcript = (await getSpeechEngine().listen(lang, session)).trim();
        if (session.signal.aborted) throw new DOMException('Speech canceled', 'AbortError');
        if (!transcript) throw new Error('No speech recognized');
        return { transcript, source: speechSource('listen'), sessionId: session.id };
    }
    throw new Error(`Unknown speech handler ${handler}`);
}

function speakManifest(): CapabilityManifest {
    return sealManifest({
        version: 1,
        id: 'cap_speech_speak',
        title: 'Speak',
        description: 'Speak text aloud. Wired text is read when the field is empty.',
        source: { kind: 'bring', locator: 'speech', operationId: 'speak' },
        effect: 'compute',
        effectSource: 'declared',
        approval: 'auto',
        invocation: 'manual',
        auth: { kind: 'none' },
        transport: { kind: 'local', handler: 'speech.speak' },
        inputs: [{
            name: 'text',
            in: 'argument',
            required: true,
            schema: { kind: 'string' }
        }],
        output: {
            schema: {
                kind: 'object',
                required: ['spoken'],
                properties: { spoken: { kind: 'string' } }
            },
            presentation: 'items',
            titlePath: 'spoken'
        }
    });
}

function listenManifest(): CapabilityManifest {
    return sealManifest({
        version: 1,
        id: 'cap_speech_listen',
        title: 'Listen',
        description: 'Transcribe microphone speech into text that other blocks can wire.',
        source: { kind: 'bring', locator: 'speech', operationId: 'listen' },
        effect: 'read',
        effectSource: 'declared',
        approval: 'auto',
        invocation: 'manual',
        auth: { kind: 'none' },
        transport: { kind: 'local', handler: 'speech.listen' },
        inputs: [{
            name: 'lang',
            in: 'argument',
            required: false,
            schema: { kind: 'string' }
        }],
        output: {
            schema: {
                kind: 'object',
                required: ['transcript'],
                properties: { transcript: { kind: 'string' } }
            },
            presentation: 'items',
            titlePath: 'transcript'
        }
    });
}

const browserSpeechEngine: SpeechEngine = {
    supported() {
        if (typeof window === 'undefined') return { speak: false, listen: false };
        const voices = window.speechSynthesis?.getVoices() ?? [];
        return {
            speak: voices.length > 0,
            listen: typeof (window.SpeechRecognition ?? window.webkitSpeechRecognition) === 'function'
        };
    },

    locality() {
        return {
            speak: 'unknown' as const,
            listen: 'unknown' as const
        };
    },

    async speak(text: string, session?: SpeechSession) {
        if (typeof window === 'undefined' || !window.speechSynthesis) {
            return Promise.reject(new Error('Speech synthesis is not available in this browser'));
        }
        const synth = window.speechSynthesis;
        const voices = await whenVoices(synth);
        if (voices.length === 0) {
            return Promise.reject(new Error('Speech synthesis is not available in this browser'));
        }
        return new Promise((resolve, reject) => {
            let settled = false;
            const finish = (fn: () => void) => {
                if (settled) return;
                settled = true;
                window.clearTimeout(timer);
                fn();
            };
            const timer = window.setTimeout(() => {
                window.speechSynthesis.cancel();
                finish(() => reject(new Error('Speech synthesis timed out')));
            }, 60_000);
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.onend = () => finish(() => resolve());
            utterance.onerror = (event: Event) => {
                const reason = 'error' in event && typeof event.error === 'string' ? event.error : 'failed';
                const message = reason === 'canceled' || reason === 'interrupted'
                    ? 'Speech synthesis was interrupted'
                    : `Speech synthesis failed (${reason})`;
                finish(() => reject(new Error(message)));
            };
            // Chrome cancels an utterance spoken in the same turn as cancel().
            if (session?.signal.aborted) {
                finish(() => reject(new DOMException('Speech canceled', 'AbortError')));
                return;
            }
            session?.signal.addEventListener('abort', () => {
                if (activeSpeakId === session.id) synth.cancel();
                finish(() => reject(new DOMException('Speech canceled', 'AbortError')));
            }, { once: true });
            if (synth.speaking || synth.pending) synth.cancel();
            window.setTimeout(() => {
                if (settled || session?.signal.aborted) return;
                synth.speak(utterance);
            }, 50);
        });
    },

    listen(lang?: string, session?: SpeechSession) {
        return listenWith(browserSpeechAdapter(), lang, session?.signal);
    }
};

/** Stop listening this long after the last words, or at the limit. */
const QUIET_MS = 1_500;
const LISTEN_LIMIT_MS = 15_000;

/**
 * One Listen run on the same recognizer as push-to-talk: capture until the
 * speaker pauses, then return the final transcript ('' when nothing was heard).
 */
export async function listenWith(adapter: SpeechAdapter, lang?: string, signal?: AbortSignal): Promise<string> {
    const controller = new AbortController();
    let done: () => void = () => undefined;
    const quiet = new Promise<void>(resolve => { done = resolve; });
    let pause: ReturnType<typeof setTimeout> | undefined;
    const limit = setTimeout(() => done(), LISTEN_LIMIT_MS);
    const onAbort = () => { controller.abort(); done(); };
    signal?.addEventListener('abort', onAbort, { once: true });
    try {
        const capture = await adapter.start({
            sessionId: newId(),
            locale: lang ?? 'en-US',
            signal: controller.signal,
            onObservation() {
                clearTimeout(pause);
                pause = setTimeout(() => done(), QUIET_MS);
            }
        });
        await quiet;
        if (signal?.aborted) throw new DOMException('Speech canceled', 'AbortError');
        return (await capture.stop())?.transcript ?? '';
    } catch (error) {
        if (error instanceof SpeechAdapterError && error.code === 'aborted') throw new DOMException('Speech canceled', 'AbortError');
        throw error;
    } finally {
        clearTimeout(pause);
        clearTimeout(limit);
        signal?.removeEventListener('abort', onAbort);
    }
}

function whenVoices(synth: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
    if (typeof synth.getVoices !== 'function') return Promise.resolve([]);
    const existing = synth.getVoices();
    if (existing.length > 0) return Promise.resolve(existing);
    return new Promise(resolve => {
        const finish = () => {
            window.clearTimeout(timer);
            synth.removeEventListener('voiceschanged', finish);
            resolve(typeof synth.getVoices === 'function' ? synth.getVoices() : []);
        };
        const timer = window.setTimeout(finish, 300);
        synth.addEventListener('voiceschanged', finish);
        synth.getVoices();
    });
}
