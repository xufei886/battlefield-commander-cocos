import { Node, tween, Tween, Vec3 } from 'cc';
import { DisplayPrefs } from '../Core/DisplayPrefs';

export function openPanel(node: Node): void {
    if (DisplayPrefs.simple) return;
    Tween.stopAllByTarget(node);
    node.setScale(0.94, 0.94, 1);
    tween(node).to(0.13, { scale: new Vec3(1, 1, 1) }).start();
}

export function closePanel(node: Node, done: () => void): void {
    if (DisplayPrefs.simple) { done(); return; }
    Tween.stopAllByTarget(node);
    tween(node).to(0.1, { scale: new Vec3(0.94, 0.94, 1) }).call(() => {
        node.setScale(1, 1, 1);
        done();
    }).start();
}
