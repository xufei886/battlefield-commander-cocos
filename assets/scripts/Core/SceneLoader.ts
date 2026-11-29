import { director } from 'cc';
import { SceneName } from './GameTypes';

export class SceneLoader {
    private static loading = false;

    static load(scene: SceneName | string): void {
        if (!scene) {
            console.warn('[SceneLoader] scene name is empty.');
            return;
        }

        console.log('[SceneLoader] load scene:', scene);
        if (this.loading) return;
        this.loading = true;
        const started = director.loadScene(scene, error => {
            this.loading = false;
            if (error) console.error('[SceneLoader]', error);
        });
        if (!started) this.loading = false;
    }
}
