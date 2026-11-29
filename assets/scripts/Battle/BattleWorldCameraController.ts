import { _decorator, Component, EventTouch, Node, UITransform, Vec2, Vec3 } from 'cc';

const { ccclass, property } = _decorator;

@ccclass('BattleWorldCameraController')
export class BattleWorldCameraController extends Component {
    @property(Node)
    worldRoot: Node | null = null;

    @property(Node)
    inputArea: Node | null = null;

    @property(Node)
    mapContent: Node | null = null;

    @property(Node)
    viewportNode: Node | null = null;

    @property
    autoReadSizes = true;

    @property
    mapWidth = 2000;

    @property
    mapHeight = 1500;

    @property
    viewportWidth = 750;

    @property
    viewportHeight = 1334;

    @property
    minScale = 0.65;

    @property
    maxScale = 1.8;

    private lastPinchDistance = 0;
    private eventArea: Node | null = null;

    protected onLoad(): void {
        this.refreshSizes();
        this.eventArea = this.inputArea || this.node;

        if (!this.eventArea || !this.eventArea.isValid) return;

        this.eventArea.on(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
        this.eventArea.on(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        this.eventArea.on(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    }

    protected onDestroy(): void {
        const area = this.eventArea;
        if (!area || !area.isValid) return;

        area.off(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
        area.off(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        area.off(Node.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
    }

    private refreshSizes(): void {
        if (!this.autoReadSizes) return;

        const mapTransform = this.mapContent?.getComponent(UITransform);
        if (mapTransform) {
            this.mapWidth = mapTransform.contentSize.width;
            this.mapHeight = mapTransform.contentSize.height;
        }

        const viewportTransform = this.viewportNode?.getComponent(UITransform);
        if (viewportTransform) {
            this.viewportWidth = viewportTransform.contentSize.width;
            this.viewportHeight = viewportTransform.contentSize.height;
        }
    }

    private onTouchMove(event: EventTouch): void {
        if (!this.worldRoot || !this.worldRoot.isValid) return;

        this.refreshSizes();
        const touches = event.getAllTouches();

        if (touches.length >= 2) {
            this.handlePinchZoom(touches[0].getUILocation(), touches[1].getUILocation());
            return;
        }

        const delta = event.getUIDelta();
        const pos = this.worldRoot.position.clone();
        pos.x += delta.x;
        pos.y += delta.y;
        this.worldRoot.setPosition(this.clampPosition(pos));
    }

    private handlePinchZoom(a: Vec2, b: Vec2): void {
        if (!this.worldRoot || !this.worldRoot.isValid) return;

        const distance = Vec2.distance(a, b);
        if (this.lastPinchDistance <= 0) {
            this.lastPinchDistance = distance;
            return;
        }

        const factor = distance / this.lastPinchDistance;
        this.lastPinchDistance = distance;

        const currentScale = this.worldRoot.scale.x;
        const nextScale = Math.max(this.minScale, Math.min(this.maxScale, currentScale * factor));
        this.worldRoot.setScale(nextScale, nextScale, 1);
        this.worldRoot.setPosition(this.clampPosition(this.worldRoot.position.clone()));
    }

    private onTouchEnd(): void {
        this.lastPinchDistance = 0;
    }

    private clampPosition(pos: Vec3): Vec3 {
        if (!this.worldRoot || !this.worldRoot.isValid) return pos;

        const scale = this.worldRoot.scale.x;
        const scaledWidth = this.mapWidth * scale;
        const scaledHeight = this.mapHeight * scale;

        const maxX = Math.max(0, (scaledWidth - this.viewportWidth) / 2);
        const maxY = Math.max(0, (scaledHeight - this.viewportHeight) / 2);

        pos.x = Math.max(-maxX, Math.min(maxX, pos.x));
        pos.y = Math.max(-maxY, Math.min(maxY, pos.y));
        return pos;
    }
}
