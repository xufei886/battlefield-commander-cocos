export const TUTORIAL_EVENT = 'battle-commander/tutorial-action';
export interface TutorialProgress {
    status: 'active' | 'skipped' | 'complete';
    collected: boolean;
    upgraded: boolean;
}
export function newTutorial(): TutorialProgress {
    return { status: 'active', collected: false, upgraded: false };
}

export function migrateTutorial(old?: Partial<TutorialProgress>): TutorialProgress {
    // V0.6 completion did not prove a victory or a purchase. Respect the
    // player's opt-out while making the new lesson available from the menu.
    return {
        status: old?.status === 'complete' && !old.upgraded ? 'skipped' :
            old?.status === 'complete' || old?.status === 'skipped' ? old.status : 'active',
        collected: old?.collected === true, upgraded: old?.upgraded === true,
    };
}

export const LESSON = ['pan','zoom','panel','slide','dispatch','resourceOrder','capture','rally','enemyOrder','victory'] as const;
export type LessonAction = typeof LESSON[number];

export class LessonRun {
    private index = 0;
    get next(): LessonAction | undefined { return LESSON[this.index]; }
    get number(): number { return this.index + 1; }
    accept(action: string): boolean {
        if (action !== this.next) return false;
        this.index++;
        return true;
    }
}
