import { director } from 'cc';
import { SceneName } from './GameTypes';

export class SceneLoader {
    static load(scene: SceneName | string): void {
        if (!scene) {
            console.warn('[SceneLoader] scene name is empty.');
            return;
        }

        console.log('[SceneLoader] load scene:', scene);
        director.loadScene(scene);
    }
}
