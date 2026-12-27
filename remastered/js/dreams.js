// Three dreams, one for each sketch in the 2024 design file: the fall, the corridor, the top.
import * as THREE from '../vendor/three.js';
import { wallGeometry, titleGeometries, buildMan, FLOOR } from './solids.js';
import { cityMaterial, redMaterial, corridorMaterial, seaMaterial, skylineMaterial, shared, SLATE, TEAL } from './ink.js';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const ramp = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rand = seed => { const v = Math.sin(seed * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
const UP = new THREE.Vector3(0, 1, 0);

function posterScene() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(SLATE);
    return scene;
}

/* ---------------------------------------------------------- 1. the fall */

export class Fall {
    constructor(man) {
        this.scene = posterScene();
        this.man = man;
        const wall = wallGeometry(), ink = cityMaterial();
        // [x, z, turn, back wall?] for every column of buildings
        const sides = [], back = [], front = [];
        for (let i = 0; i < 7; i++) {
            sides.push([-126.5, -140 + i * 40, 0, 0], [126.5, -100 + i * 40, Math.PI, 0]);
            back.push([-140 + (i + 1) * 40, -205, -Math.PI / 2, 1]);
            front.push([-140 + i * 40, 205, Math.PI / 2, 0]);
        }
        this.street = this.columns(wall, ink, [...sides, ...back], 0);
        this.behind = this.columns(wall, ink, front, 50);
        // On a wide screen the paper simply goes on
        const paper = new THREE.MeshBasicMaterial({ color: TEAL });
        this.margins = [-1, 1].map(s => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(1600, 3000), paper);
            m.position.set(s * (126.4 + 800), 0, 140);
            return m;
        });

        // The title hangs on the stem of its P, because that is where you will go in
        this.title = new THREE.Group();
        const red = redMaterial({ bends: true, fog: 1400 });
        for (const g of titleGeometries()) this.title.add(new THREE.Mesh(g.translate(6.85, 113.1, 0), red));
        this.title.children.forEach(m => { m.frustumCulled = false; });
        this.scene.add(this.street, this.behind, ...this.margins, this.title);
        this.bend = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
    }

    columns(geometry, material, list, seed) {
        const rows = 14, g = geometry.clone(), mesh = new THREE.InstancedMesh(g, material, list.length * rows);
        const cell = new Float32Array(list.length * rows * 4), m = new THREE.Matrix4(), q = new THREE.Quaternion();
        list.forEach(([x, z, turn, isBack], c) => {
            const s = c + seed + 1;
            for (let r = 0; r < rows; r++) {
                const i = c * rows + r;
                m.compose(new THREE.Vector3(x, (4 - r) * FLOOR, z), q.setFromAxisAngle(UP, turn), new THREE.Vector3(1, 1, 40));
                mesh.setMatrixAt(i, m);
                cell.set([rand(s), rand(s + 40) * FLOOR, isBack, rand(s + 80) * 24 - 12], i * 4);
            }
        });
        g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 4));
        mesh.frustumCulled = false;
        return mesh;
    }

    drag(dx, dy) {
        this.bend.tx = clamp(this.bend.tx + dx * .0000045, -.004, .004);
        this.bend.ty = clamp(this.bend.ty - dy * .0000045, -.0026, .0026);
    }

    // T: 0 the poster, 1 looking down, 2.8 inside the title
    update(T, dt, time, camera, pointer, aspect, calm) {
        const tip = ramp(.3, 1, T), angle = tip * 1.42;
        const flat = 1 - ramp(.32, .75, T);
        shared.uFlat.value = flat;
        shared.uFall.value += dt * mix(150, 330, tip) * (calm ? .35 : 1);

        const b = this.bend, hold = ramp(.7, 1.2, T) * (1 - ramp(2.1, 2.4, T));
        const baseX = Math.sin(time * .23) * .0007, baseY = ramp(1.1, 1.9, T) * .0009 + Math.sin(time * .31) * .0003;
        for (const [k, base] of [['x', baseX], ['y', baseY]]) {
            b['v' + k] += ((b['t' + k] + base * (calm ? 0 : 1) - b[k]) * 30 - b['v' + k] * 7) * dt;
            b[k] += b['v' + k] * dt;
        }
        shared.uTwist.value = b.x * hold;
        shared.uBend.value = b.y * hold;

        /* title: falls away under him, then comes up to meet him */
        const away = ramp(.35, 1.05, T) * 760, back = ramp(2.15, 2.8, T);
        this.title.rotation.x = -angle - (Math.PI / 2 - 1.42) * tip;
        this.title.position.set(mix(-6.85, 0, back), mix(-113.1 - away, -40, back), 150 * (1 - ramp(.32, .62, T)));
        this.title.scale.setScalar(Math.exp(ramp(2.1, 2.8, T) * Math.log(190)) * mix(1, .6, ramp(.32, .62, T)));

        /* man */
        const { root, joints } = this.man, loose = (1 - flat) * (calm ? .3 : 1);
        if (root.parent !== this.scene) this.scene.add(root);
        root.scale.setScalar(1);
        const life = ramp(0, 1.6, time); // he starts in the pose of the printed poster
        root.position.set(Math.sin(time * 1.05) * 2.5 * life, Math.cos(time * 1.05) * 2 * life, 0);
        root.rotation.set(-angle + Math.sin(time * .7) * .32 * loose, Math.sin(time * .53) * .42 * loose, Math.sin(time * .41) * .3 * loose);
        this.man.flail(time, life);

        /* camera: miles away with a long lens, which is what flat means */
        const far = Math.exp(mix(Math.log(9000), Math.log(230), ramp(0, .5, T))) + 80000 * (1 - ramp(0, .12, T));
        const high = mix(Math.max(357, 253 / aspect), Math.max(300, 175 / aspect), tip);
        const yaw = pointer.x * .12 * tip, look = angle + pointer.y * .07 * tip;
        camera.position.set(Math.sin(yaw) * far * Math.cos(look), Math.sin(look) * far, Math.cos(look) * Math.cos(yaw) * far);
        camera.up.set(0, Math.cos(look), -Math.sin(look));
        camera.lookAt(0, 0, 0);
        camera.fov = 2 * Math.atan(high / 2 / far) * 180 / Math.PI;
        camera.near = Math.max(4, far - 420);
        camera.far = far + 2200;
        this.behind.visible = T > .62;
        this.behind.position.z = 0;
        this.margins.forEach(m => { m.visible = T < .72; });
    }
}

/* ------------------------------------------------------ 2. the corridor */

export class Corridor {
    constructor(man, knock) {
        this.scene = posterScene();
        this.man = man;
        this.knock = knock;
        this.ink = corridorMaterial();
        this.room = new THREE.Mesh(new THREE.BoxGeometry(120, 3400, 120), this.ink);
        this.room.position.y = -1400;
        this.room.frustumCulled = false;
        this.scene.add(this.room);
        this.turn = { now: 0, to: 0, auto: 0 };
        this.body = { x: 0, z: 0, vx: 8, vz: 0, spin: 0 };
    }

    drag(dx) { this.turn.to -= dx * .006; }

    update(T, dt, time, camera, pointer, aspect, calm) {
        shared.uFlat.value = 0;
        const t = this.turn;
        t.auto += dt * (calm ? 0 : .16);
        const before = t.now;
        t.now += (t.to + t.auto - t.now) * (1 - Math.exp(-6 * dt));
        this.room.rotation.y = t.now;
        this.ink.uniforms.uRun.value += dt * (calm ? 40 : 170) * mix(1, 2.4, ramp(4, 4.9, T));
        this.ink.uniforms.uGlow.value = mix(.12, 1, ramp(3.7, 4.8, T));

        // He is loose in the room: down stays down while the walls go round
        const b = this.body, c = Math.cos(t.now), s = Math.sin(t.now), wall = 29;
        b.vz += 150 * dt;
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        let x = b.x * c - b.z * s, z = b.x * s + b.z * c, vx = b.vx * c - b.vz * s, vz = b.vx * s + b.vz * c, hit = 0;
        const slide = (t.now - before) / Math.max(dt, .001) * wall;
        if (Math.abs(x) > wall) { hit = Math.max(hit, vx * Math.sign(x)); x = wall * Math.sign(x); vx *= -.32; vz += (-Math.sign(x) * slide - vz) * .1; }
        if (Math.abs(z) > wall) { hit = Math.max(hit, vz * Math.sign(z)); z = wall * Math.sign(z); vz *= -.32; vx += (Math.sign(z) * slide - vx) * .1; }
        b.x = x * c + z * s; b.z = -x * s + z * c;
        b.vx = (vx * c + vz * s) * .998; b.vz = -vx * s + vz * c;
        if (hit > 55) this.knock(clamp(hit / 220, .1, .7));

        const { root } = this.man;
        if (root.parent !== this.scene) this.scene.add(root);
        b.spin += (clamp(-b.vx * .012, -.9, .9) - b.spin) * (1 - Math.exp(-4 * dt));
        root.scale.setScalar(.4);
        root.position.set(b.x, 0, b.z);
        root.rotation.set(-Math.PI / 2 + Math.sin(time * .8) * .22, Math.sin(time * .6) * .3, b.spin);
        this.man.flail(time * .75, 1.25);

        const far = 165, high = Math.max(172, 122 / aspect);
        camera.position.set(pointer.x * 9, far, pointer.y * -9);
        camera.up.set(0, 0, -1);
        camera.lookAt(pointer.x * -6, -200, pointer.y * 6);
        camera.fov = 2 * Math.atan(high / 2 / far) * 180 / Math.PI;
        camera.near = 4;
        camera.far = 4000;
    }
}

/* ----------------------------------------------------------- 3. the top */

// The outline of the second sketch: [distance from the axis, height above the tip]
const LOWER = [[0, 0], [7, 1], [13, 6], [19, 17], [25, 30], [33, 42], [45, 51], [59, 57], [70, 60.5], [74.5, 63.5]];
const UPPER = [[74.5, 68], [71, 72], [59, 77], [44, 82.5], [33, 90], [25, 102], [20, 117], [16, 134], [13, 150], [10.5, 161], [6.5, 168.5], [0, 171]];

function topGeometry() {
    const smooth = pts => new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(46).map(p => new THREE.Vector2(Math.max(0, p.x), p.y));
    return new THREE.LatheGeometry([...smooth(LOWER), new THREE.Vector2(70, 64.2), new THREE.Vector2(70, 67.3), ...smooth(UPPER)], 96);
}

export class Limbo {
    constructor(onChange) {
        this.scene = posterScene();
        this.onChange = onChange;
        const g = topGeometry();
        this.inks = [redMaterial({ stripes: true }), redMaterial({ stripes: true })];
        this.inks[1].uniforms.uMirror.value = .25;
        this.top = new THREE.Mesh(g, this.inks[0]);
        const twin = new THREE.Mesh(g, this.inks[1]);
        this.twin = twin;
        this.upside = new THREE.Group();
        this.upside.scale.y = -1;
        this.upside.add(twin);

        this.sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), seaMaterial());
        this.sea.rotation.x = -Math.PI / 2;

        // The same buildings, on their backs: a coast that nobody lives on
        const wall = wallGeometry().rotateZ(Math.PI / 2), spots = [];
        for (const [z, size] of [[-620, 1.6], [-1050, 4.2], [-1500, 7.5]]) {
            const wide = FLOOR * size, n = Math.ceil(3800 / wide);
            for (let i = 0; i < n; i++) spots.push([(i - n / 2) * wide + rand(z + i) * 40, z - rand(i + z * 2) * 160, size, size * mix(.55, 1.5, rand(i * 3.3 + z))]);
        }
        const skyline = mirror => {
            const ink = skylineMaterial(), m = new THREE.InstancedMesh(wall, ink, spots.length), q = new THREE.Quaternion();
            ink.uniforms.uMirror.value = mirror;
            spots.forEach(([x, z, sx, sy], i) => m.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(sx, sy, 90))));
            m.frustumCulled = false;
            return m;
        };
        this.upside.add(skyline(1));
        this.scene.add(this.top, skyline(0), this.upside, this.sea);
        this.energy = 1;
        this.angle = 0;
        this.sway = 0;
        this.mood = 'spinning';
        this.fallen = 0;
    }

    drag(dx) { if (Math.abs(dx) > 2) this.spin(.02 * Math.abs(dx)); }

    spin(push = 1) {
        if (this.mood === 'down') return;
        this.energy = Math.min(1.25, this.energy + push);
        if (this.energy > .5) this.say('spinning');
    }

    say(mood) {
        if (mood !== this.mood) this.onChange(this.mood = mood);
    }

    // The kick: only this makes it fall
    topple() { this.say('down'); }

    update(T, dt, time, camera, pointer, aspect, calm) {
        shared.uFlat.value = 0;
        if (this.mood === 'down') {
            this.energy = Math.max(0, this.energy - dt * 1.6);
            this.fallen = Math.min(1, this.fallen + dt * 1.5);
        } else if (this.mood === 'still') {
            this.energy += dt * .75;
            if (this.energy >= 1) this.say('again');
        } else {
            this.energy -= dt / 13;
            if (this.energy < .34) this.say('falling');
            if (this.energy < .05) this.say('still');
        }
        const e = clamp(this.energy);
        this.angle += dt * (3 + 27 * e) * (calm ? .3 : 1);
        this.sway += dt * mix(2.2, 5, e);
        const lean = this.fallen ? mix(.3, 1.13, this.fallen ** 2) : .02 + .4 * ramp(.5, .04, e);
        const wobble = 1 - ramp(.05, .55, e);
        for (const m of [this.top, this.twin]) {
            m.quaternion.setFromAxisAngle(new THREE.Vector3(Math.cos(this.sway), 0, Math.sin(this.sway)), lean);
        }
        for (const ink of this.inks) {
            ink.uniforms.uSpin.value = this.angle;
            ink.uniforms.uBlur.value = ramp(.45, .85, e);
        }
        this.sea.material.uniforms.uWave.value = wobble;

        const far = mix(900, 400, ramp(4.9, 5.5, T)), high = Math.max(330, 205 / aspect);
        const yaw = pointer.x * .16 + (calm ? 0 : Math.sin(time * .11) * .1);
        const eye = 84 + pointer.y * 26, middle = aspect < .8 ? 62 : 74;
        camera.position.set(Math.sin(yaw) * far, eye, Math.cos(yaw) * far);
        camera.up.set(0, 1, 0);
        camera.lookAt(0, middle, 0);
        camera.fov = 2 * Math.atan(high / 2 / 400) * 180 / Math.PI;
        camera.near = 10;
        camera.far = 5200;
        this.wobble = wobble;
    }
}

/* ------------------------------------------------------------- the man */

export function makeMan() {
    const man = buildMan(redMaterial());
    const j = man.joints, wave = (time, seconds, phase = 0) => Math.sin(time / seconds * Math.PI + phase);
    // Same limbs, same timing as the CSS of 2024, but from the joints
    man.flail = (time, amount) => {
        const a = amount * (1 - shared.uFlat.value * .35);
        j['left-under-arm'].rotation.z = wave(time, 3) * .24 * a;
        j['left-fore-arm'].rotation.z = wave(time, 3, .6) * .34 * a;
        j['left-under-arm_2'].rotation.z = wave(time, 2.5) * .4 * a;
        j['right-fore-arm'].rotation.z = wave(time, 2.5, .7) * .42 * a;
        j['right-under-leg'].rotation.z = wave(time, 2) * .13 * a;
        j['right-fore-leg'].rotation.z = wave(time, 2, .5) * .27 * a;
        j['left-under-leg'].rotation.z = wave(time, 2.3) * .17 * a;
        j['left-fore-leg'].rotation.z = wave(time, 2.3, .8) * .25 * a;
    };
    return man;
}
