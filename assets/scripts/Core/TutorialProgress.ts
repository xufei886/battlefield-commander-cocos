// Only facts observed by the game are persisted. A fresh battle always starts
// with its own selection context, even when an earlier visit was interrupted.
export type TutorialEvent = 'shop' | 'panel' | 'dispatch' | 'order' | 'capture' | 'rally' | 'result';
export interface TutorialProgress {
    status: 'active' | 'skipped' | 'complete';
    seen: Partial<Record<TutorialEvent, boolean>>;
}

export function newTutorial(): TutorialProgress { return { status: 'active', seen: {} }; }

export function recordTutorial(state: TutorialProgress, event: TutorialEvent): void {
    if (state.status !== 'active') return;
    state.seen[event] = true;
    if (event === 'result' && state.seen.shop && state.seen.panel && state.seen.dispatch &&
        state.seen.order && state.seen.capture && state.seen.rally) state.status = 'complete';
}

export const TUTORIAL_EVENT = 'battle-commander/tutorial-action';
