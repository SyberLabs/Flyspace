// Drive the engine's speech gate the way push-to-talk does, minus the
// microphone: one fresh final observation per line, the fixed grammar as
// the compiler.

import type { InteractionEngine } from '@/core/interaction/engine';
import { compileDeterministic, type IntentCompilerResult } from '@/core/interaction/intentCompiler';
import { isSpeechObservationV1, observationFactory, type SpeechObservationV1 } from '@/core/interaction/speechObservation';
import type { SpatialCommand } from '@/core/interaction/types';

let session = 0;

export function finalObservation(transcript: string): SpeechObservationV1 {
    session += 1;
    return observationFactory({ sessionId: `say-${session}`, provider: { adapterId: 'test' }, startedAtMs: 1 })({ transcript, final: true });
}

export function hear(engine: InteractionEngine, observation: SpeechObservationV1, timestampMs = Date.now()): SpatialCommand {
    const result: IntentCompilerResult = isSpeechObservationV1(observation)
        ? compileDeterministic(observation, engine.describeSpeechContext()) ?? { kind: 'refuse', reason: 'unrecognized-speech', via: 'grammar' }
        : { kind: 'refuse', reason: 'invalid-observation', via: 'grammar' };
    return engine.admitSpeech(observation, result, timestampMs);
}

export function say(engine: InteractionEngine, transcript: string, timestampMs = Date.now()): SpatialCommand {
    return hear(engine, finalObservation(transcript), timestampMs);
}
