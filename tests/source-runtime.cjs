// Node-only adapter for source tests. Scene deserialization, rendering and
// touch dispatch are verified separately in Creator.
const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');

require.extensions['.ts'] = function (mod, filename) {
    const source = fs.readFileSync(filename, 'utf8');
    const { outputText } = ts.transpileModule(source, {
        compilerOptions: { target: ts.ScriptTarget.ES2019, module: ts.ModuleKind.CommonJS, experimentalDecorators: true },
    });
    mod._compile(outputText, filename);
};

class Signals {
    handlers = [];
    on(type, fn, self) { this.handlers.push({ type, fn, self }); }
    off(type, fn, self) {
        this.handlers = this.handlers.filter(h => !(h.type === type && h.fn === fn && h.self === self));
    }
    emit(type, ...args) {
        for (const h of this.handlers.slice()) if (type === h.type) h.fn.call(h.self, ...args);
    }
}
class Vec3 {
    constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); }
    clone() { return new Vec3(this.x, this.y, this.z); }
    set(x, y, z) { Object.assign(this, { x, y, z }); return this; }
    add(b) { return this.set(this.x + b.x, this.y + b.y, this.z + b.z); }
    multiplyScalar(k) { return this.set(this.x*k, this.y*k, this.z*k); }
    lengthSqr() { return this.x**2 + this.y**2 + this.z**2; }
    normalize() { return this.multiplyScalar(1 / (Math.sqrt(this.lengthSqr()) || 1)); }
    static subtract(out, a, b) { return out.set(a.x-b.x, a.y-b.y, a.z-b.z); }
    static multiplyScalar(out, a, k) { return out.set(a.x*k, a.y*k, a.z*k); }
    static distance(a,b) { return Math.hypot(a.x-b.x, a.y-b.y, a.z-b.z); }
}
let serial = 0;
class Node extends Signals {
    static EventType = { TOUCH_START:'start', TOUCH_MOVE:'move', TOUCH_END:'end', TOUCH_CANCEL:'cancel' };
    position = new Vec3();
    scale = 1;
    active = true;
    isValid = true;
    children = [];
    uuid = String(++serial);
    addChild(node) { node.parent = this; this.children.push(node); }
    get activeInHierarchy() { return this.active && (this.parent?.activeInHierarchy ?? true); }
    get worldScale() { return this.scale * (this.parent?.worldScale ?? 1); }
    get worldPosition() {
        const pos = this.position.clone();
        return this.parent ? pos.multiplyScalar(this.parent.worldScale).add(this.parent.worldPosition) : pos;
    }
    inverseTransformPoint(out, pos) {
        return Vec3.subtract(out, pos, this.worldPosition).multiplyScalar(1 / this.worldScale);
    }
    setScale(x) { this.scale = x; }
    setPosition(x,y,z) { this.position = x instanceof Vec3 ? x.clone() : new Vec3(x,y,z); }
    getComponent(Type) { return this.component instanceof Type ? this.component : null; }
    destroy() { this.isValid = false; }
    getSiblingIndex() { return 0; }
    setSiblingIndex() {}
}
class Component {
    constructor() { this.node = new Node(); this.node.component = this; }
    getComponent(t) { return this.node.getComponent(t); }
}
class Button extends Component { static EventType = { CLICK:'click' }; }
const store = new Map();
const director = new Signals();
const cc = {
    _decorator: { ccclass: () => t => t, property: (...args) => args.length === 1 ? () => {} : undefined },
    Tween: { stopAllByTarget() {} },
    tween: () => ({ to() { return this; }, call(fn) { this.done = fn; return this; }, start() { this.done?.(); } }),
    Enum: x => x, ccenum: x => x, director, Vec3, Node, Component, Button,
    Label: Component, Prefab: class {}, Slider: Component, AudioSource: Component, AudioClip: class {},
    sys: { localStorage: { getItem: k => store.get(k) ?? null, setItem: (k,v) => store.set(k,v) } },
    randomRange: (min,max) => (min+max)/2, instantiate: makeNode => makeNode(),
};
const originalLoad = Module._load;
Module._load = function (request, ...args) {
    return request === 'cc' ? cc : originalLoad.call(this, request, ...args);
};
module.exports = { cc, store };
