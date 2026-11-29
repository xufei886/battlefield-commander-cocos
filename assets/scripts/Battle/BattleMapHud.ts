import { TUTORIAL_EVENT } from '../Core/TutorialProgress';
import { _decorator, Button, Color, Component, director, EventTouch, Graphics, instantiate, Label, Node, Prefab, UITransform, Vec3 } from 'cc';
import { BattleWorldCameraController } from './BattleWorldCameraController';
import { BaseActor } from './BaseActor';
import { ResourcePointActor } from './ResourcePointActor';
import { BattleTargetActor } from './BattleTargetActor';
import { BattleEvents } from './BattleEvents';
import { OwnerType } from '../Core/GameTypes';
const { ccclass, property } = _decorator;
const colors = ['#c9c2b5','#ff6960','#5797ff','#b58aff','#ff9847','#78d68e','#f1d058','#65d7dc','#fc9cc5'];

@ccclass('BattleMapHud')
export class BattleMapHud extends Component {
    @property(BattleWorldCameraController) cameraRig: BattleWorldCameraController | null = null;
    @property(Graphics) chart: Graphics | null = null;
    @property(Prefab) marker: Prefab | null = null;
    @property([BaseActor]) bases: BaseActor[] = [];
    @property([ResourcePointActor]) resources: ResourcePointActor[] = [];
    @property(Button) home: Button | null = null;
    @property(Button) alert: Button | null = null;
    @property(Button) zoom: Button | null = null;

    private marks: { actor: BattleTargetActor; label: Label }[] = [];
    private threatened: BaseActor | null = null;
    private alertAge = 0;
    private local = new Vec3();

    protected start(): void {
        if (!this.chart || !this.marker) return;
        for (const actor of [...this.bases, ...this.resources]) {
            const node = instantiate(this.marker);
            this.chart.node.addChild(node);
            const label = node.getComponent(Label)!;
            label.string = this.bases.includes(actor as BaseActor) ? '■' : '●';
            this.marks.push({ actor, label });
        }
        this.refresh();
        this.schedule(this.refresh, 0.2);
    }
    protected onEnable(): void {
        this.chart?.node.on(Node.EventType.TOUCH_END, this.navigate, this);
        this.home?.node.on(Button.EventType.CLICK, this.focusHome, this);
        this.alert?.node.on(Button.EventType.CLICK, this.focusAlert, this);
        this.zoom?.node.on(Button.EventType.CLICK, this.adjustZoom, this);
        director.on(TUTORIAL_EVENT, this.onBattleEvent, this);
        director.on(BattleEvents.BaseUnderAttack, this.warn, this);
    }
    protected onDisable(): void {
        this.chart?.node?.off(Node.EventType.TOUCH_END, this.navigate, this);
        this.home?.node?.off(Button.EventType.CLICK, this.focusHome, this);
        this.alert?.node?.off(Button.EventType.CLICK, this.focusAlert, this);
        this.zoom?.node?.off(Button.EventType.CLICK, this.adjustZoom, this);
        director.off(TUTORIAL_EVENT, this.onBattleEvent, this);
        director.off(BattleEvents.BaseUnderAttack, this.warn, this);
    }
    private onBattleEvent(event: string): void {
        if (event === 'result') this.node.active = false;
    }
    private focusHome(): void {
        const base = this.bases.find(b => b.owner === OwnerType.Player);
        if (base) this.focus(base);
    }
    private focusAlert(): void {
        if (this.threatened?.owner === OwnerType.Player) this.focus(this.threatened);
    }
    private focus(base: BaseActor): void {
        const rig = this.cameraRig!;
        rig.worldRoot!.inverseTransformPoint(this.local, base.node.worldPosition);
        rig.focus(this.local.x, this.local.y);
        this.refresh();
    }
    private adjustZoom(): void {
        const rig = this.cameraRig!;
        rig.zoomTo(rig.worldRoot!.scale.x >= rig.maxScale - 0.01 ? rig.minScale : rig.worldRoot!.scale.x + 0.25);
        this.refresh();
    }
    private warn(base: BaseActor): void {
        if (!this.bases.includes(base)) return;
        if (!this.threatened || this.alertAge < 4 || this.threatened === base) {
            this.threatened = base;
            this.alertAge = 6;
        }
    }
    private refresh(dt = 0): void {
        const rig = this.cameraRig, g = this.chart;
        if (!rig?.worldRoot || !g) return;
        this.alertAge -= dt;
        if (this.alertAge <= 0 || this.threatened?.owner !== OwnerType.Player) this.threatened = null;
        if (this.alert) this.alert.node.active = !!this.threatened;
        const box = g.node.getComponent(UITransform)!;
        const scale = Math.min(box.width / rig.mapWidth, box.height / rig.mapHeight);
        const w = rig.mapWidth * scale, h = rig.mapHeight * scale;
        g.clear();
        g.fillColor = new Color(20,35,46,235);
        g.rect(-w/2,-h/2,w,h);
        g.fill();
        const z = rig.worldRoot.scale.x;
        const viewW = Math.min(w,rig.viewportWidth*scale/z), viewH = Math.min(h,rig.viewportHeight*scale/z);
        const pos = rig.worldRoot.position;
        g.lineWidth = 2;
        g.strokeColor = Color.WHITE;
        g.rect(-pos.x*scale/z-viewW/2, -pos.y*scale/z-viewH/2, viewW,viewH);
        g.stroke();
        for (const {actor, label} of this.marks) {
            rig.worldRoot.inverseTransformPoint(this.local, actor.node.worldPosition);
            label.node.setPosition(this.local.x*scale,this.local.y*scale,0);
            label.color = new Color(colors[actor.owner]);
        }
    }
    private navigate(event: EventTouch): void {
        const box = this.chart!.node.getComponent(UITransform)!;
        const point = event.getUILocation();
        const local = box.convertToNodeSpaceAR(new Vec3(point.x,point.y,0));
        const rig = this.cameraRig!;
        const scale = Math.min(box.width/rig.mapWidth, box.height/rig.mapHeight);
        rig.focus(local.x/scale,local.y/scale);
        this.refresh();
    }
}
