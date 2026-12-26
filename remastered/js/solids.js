// Turns the flat outlines of the poster into things with a back, without changing their front.
import * as THREE from '../vendor/three.js';
import { WALL, TITLE, MAN } from './shapes.js';

const FLOOR = 149.5; // the building pattern repeats after this many units

// Poster units, y down -> world units, y up, with the middle of the poster at the origin
const X = x => x - 126.5, Y = y => 178.5 - y;

/* -------------------------------------------------------------- buildings */

// The jagged edge as steps: [y, how far it sticks out]
function ledges() {
    const reach = y => {
        let best = 0;
        for (let i = 0; i < WALL.length; i++) {
            const [ax, ay] = WALL[i], [bx, by] = WALL[(i + 1) % WALL.length];
            if ((ay > y) !== (by > y)) best = Math.max(best, ax + (y - ay) / (by - ay) * (bx - ax));
        }
        return best;
    };
    const steps = [];
    for (let y = 0; y < FLOOR; y += .5) {
        const r = reach(11.3 + y);
        if (!steps.length || Math.abs(steps.at(-1)[1] - r) > .7) steps.push([y, r]);
    }
    return steps;
}
const STEPS = ledges();
export { STEPS, FLOOR };

// One period of wall: x is how far it reaches into the street, y goes down from 0, z is 0..1
export function wallGeometry() {
    const outline = [[-6, 0]];
    STEPS.forEach(([y, r], i) => {
        const next = STEPS[i + 1]?.[0] ?? FLOOR;
        outline.push([r, y], [r, next]);
    });
    outline.push([-6, FLOOR]);
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, -y)));
    return new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
}

/* ------------------------------------------------------------------ title */

export function titleGeometries() {
    const path = pts => pts.map(([x, y]) => new THREE.Vector2(X(x), Y(y)));
    return TITLE.map(([outer, ...holes]) => {
        const shape = new THREE.Shape(path(outer));
        shape.holes = holes.filter(h => h.length > 3).map(h => new THREE.Path(path(h)));
        const g = new THREE.ExtrudeGeometry(shape, { depth: 14, bevelEnabled: false });
        g.translate(0, 0, -14);
        return g;
    });
}

/* -------------------------------------------------------------------- man */

// Blows an outline up like a balloon: deep where it is wide, nothing at the edge.
// Seen from the front it is still exactly the outline.
function inflate(points, pivot, puff) {
    const S = 2.2, pad = 3;
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    const x0 = Math.min(...xs) - pad / S, y0 = Math.min(...ys) - pad / S;
    const w = Math.ceil((Math.max(...xs) - x0) * S) + pad, h = Math.ceil((Math.max(...ys) - y0) * S) + pad;

    // Coverage, supersampled
    const k = 4, c = document.createElement('canvas');
    c.width = w * k;
    c.height = h * k;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.beginPath();
    points.forEach(([x, y]) => g.lineTo((x - x0) * S * k, (y - y0) * S * k));
    g.fill();
    const px = g.getImageData(0, 0, c.width, c.height).data;
    const cover = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let sum = 0;
        for (let v = -2; v < 2; v++) for (let u = -2; u < 2; u++) {
            const X4 = x * k + u, Y4 = y * k + v;
            if (X4 >= 0 && Y4 >= 0) sum += px[(Y4 * c.width + X4) * 4 + 3];
        }
        cover[y * w + x] = sum / (16 * 255);
    }

    // Soap film over the outline (Poisson, solved by over-relaxation)
    const H = new Float32Array(w * h);
    for (let n = 0; n < 260; n++) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        if (cover[i] < .5) continue;
        H[i] += 1.88 * ((H[i - 1] + H[i + 1] + H[i - w] + H[i + w] + 1) / 4 - H[i]);
    }

    const position = [], normal = [];
    const at = (x, y) => {
        const xi = Math.min(w - 2, Math.max(1, Math.round(x))), yi = Math.min(h - 2, Math.max(1, Math.round(y))), i = yi * w + xi;
        return [(H[i + 1] - H[i - 1]) / 2, (H[i + w] - H[i - w]) / 2];
    };
    const vertex = (v, side) => {
        const z = v.edge ? 0 : Math.sqrt(2 * Math.max(0, H[v.i])) / S * puff;
        const [gx, gy] = at(v.x, v.y);
        const n = new THREE.Vector3(-gx, gy, side * (v.edge ? .02 : z * S / puff / puff + .02)).normalize();
        position.push(v.x / S + x0 - pivot[0], -(v.y / S + y0 - pivot[1]), side * z);
        normal.push(n.x, n.y, n.z);
    };
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
        const corners = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]].map(([a, b]) => ({ x: a, y: b, i: b * w + a, m: cover[b * w + a] - .5 }));
        const poly = [];
        corners.forEach((a, n) => {
            const b = corners[(n + 1) % 4];
            if (a.m > 0) poly.push(a);
            if ((a.m > 0) !== (b.m > 0)) {
                const t = a.m / (a.m - b.m);
                poly.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, edge: true });
            }
        });
        for (let n = 1; n < poly.length - 1; n++) {
            for (const v of [poly[0], poly[n + 1], poly[n]]) vertex(v, 1);
            for (const v of [poly[0], poly[n], poly[n + 1]]) vertex(v, -1);
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    return geometry;
}

// name, joint it turns on, what it hangs from, depth, how round
const LIMBS = [
    ['body', [126.5, 160], null, 0, .8],
    ['left-under-arm', [139, 141], 'body', 7, 1],
    ['left-fore-arm', [116, 133], 'left-under-arm', 0, 1],
    ['left-under-arm_2', [139, 152], 'body', -7, 1],
    ['right-fore-arm', [114, 151.5], 'left-under-arm_2', 0, 1],
    ['right-under-leg', [117, 181], 'body', -6, 1],
    ['right-fore-leg', [106, 206], 'right-under-leg', 0, 1],
    ['left-under-leg', [113, 174], 'body', 6, 1],
    ['left-fore-leg', [81, 176], 'left-under-leg', 0, 1],
];

export function buildMan(material) {
    const joints = {}, pivots = {}, root = new THREE.Group();
    for (const [name, pivot, parent, z, puff] of LIMBS) {
        const joint = new THREE.Group(), from = parent ? pivots[parent] : [126.5, 178.5];
        joint.position.set(pivot[0] - from[0], from[1] - pivot[1], z);
        joint.add(new THREE.Mesh(inflate(MAN[name], pivot, puff), material));
        (parent ? joints[parent] : root).add(joint);
        joints[name] = joint;
        pivots[name] = pivot;
    }
    return { root, joints };
}
