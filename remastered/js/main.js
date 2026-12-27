import * as THREE from '../vendor/three.js';
import { Fall, Corridor, Limbo, makeMan, clamp, mix, ramp } from './dreams.js';
import { shared } from './ink.js';
import { toggle, air, horn, knock } from './sound.js';

const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const END = 5.7;            // how deep it goes, in screens of scrolling
const INTO_TITLE = 2.8, INTO_LIGHT = 4.9;

const stage = $('stage'), print = $('print'), poster = $('poster'), veil = $('veil'), hint = $('hint'), verdict = $('verdict');
const captions = [...document.querySelectorAll('.dream')];
const LINES = {
    spinning: 'Ten hours asleep, ten years down here.',
    falling: 'Wait. Is it falling?',
    still: 'No...',
    again: 'Still spinning. Still dreaming.',
    down: 'You are awake.',
};

let renderer;
try {
    renderer = new THREE.WebGLRenderer({ canvas: stage, antialias: true, powerPreference: 'high-performance' });
} catch {
    document.body.classList.add('flat');
}
if (renderer) start();

function start() {
    let ratio = Math.min(devicePixelRatio, 2);
    const camera = new THREE.PerspectiveCamera();
    const man = makeMan();
    const fall = new Fall(man), corridor = new Corridor(man, knock);
    const limbo = new Limbo(mood => { verdict.textContent = LINES[mood]; });
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let T = 0, level = 0, waking = 0, wokeFrom = 0;

    // Measured from the page, not the window: on a phone those differ by the address bar.
    // Resizing wipes the canvas, so only when something changed, and only right before drawing.
    let size = '';
    const fit = () => {
        const w = stage.clientWidth, h = stage.clientHeight, seen = parseFloat(getComputedStyle(poster).height) || h;
        if (size === (size = [w, h, seen, ratio].join())) return;
        renderer.setPixelRatio(ratio);
        renderer.setSize(w, h, false);
        camera.aspect = w / seen;
        camera.setViewOffset(w, seen, 0, 0, w, h);
        shared.uDot.value = Math.max(3, 3.6 * ratio);
    };
    let stale = true;
    addEventListener('resize', () => { stale = true; });

    const depth = () => clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)) * END;
    const dream = () => (T < INTO_TITLE ? fall : T < INTO_LIGHT ? corridor : limbo);

    /* ------------------------------------------------------------ hands */

    let held = null;
    addEventListener('pointerdown', e => {
        if (e.target.closest('a, button') || T < .7) return;
        held = [e.clientX, e.clientY];
        document.body.classList.add('held');
        if (dream() === limbo) limbo.spin(.35);
    });
    addEventListener('pointermove', e => {
        pointer.tx = e.clientX / innerWidth * 2 - 1;
        pointer.ty = 1 - e.clientY / innerHeight * 2;
        if (!held) return;
        dream().drag(e.clientX - held[0], e.clientY - held[1]);
        held = [e.clientX, e.clientY];
    });
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => {
        held = null;
        document.body.classList.remove('held');
        fall.bend.tx = fall.bend.ty = 0;
    });
    addEventListener('keydown', e => {
        const side = { ArrowLeft: -40, ArrowRight: 40 }[e.key];
        if (side && T > .7) dream().drag(side, 0);
    });

    $('sound').addEventListener('click', () => { $('sound').textContent = toggle() ? 'Sound is on' : 'Sound is off'; });
    $('spin').addEventListener('click', () => limbo.spin(1));
    for (const b of document.querySelectorAll('.wake')) b.addEventListener('click', e => {
        e.preventDefault();
        if (waking) return;
        if (calm || T < .4) return leave();
        waking = .0001;
        wokeFrom = T;
        limbo.topple();
        horn(0);
        document.body.classList.add('waking');
    });
    function leave() {
        sessionStorage.setItem('awake', '1');
        location.assign('../');
    }
    addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

    /* ------------------------------------------------------------- film */

    let last = 0, sum = 0, frames = 0, clock = 0, warm = 0;
    renderer.setAnimationLoop(now => {
        const dt = Math.min(.05, (now - last) / 1000 || .016), real = (now - last) / 1000;
        last = now;
        clock += dt;
        shared.uTime.value = clock;
        for (const k of ['x', 'y']) pointer[k] += (pointer['t' + k] - pointer[k]) * (1 - Math.exp(-4 * dt));

        // Two frames behind the printed poster to warm up, then take over exactly where it is
        const swap = warm < 3 && ++warm === 3;
        if (warm < 3 || swap) {
            clock = sum = frames = 0;
            const walls = $('walls').getAnimations()[0];
            if (walls) shared.uFall.value = (walls.effect.getComputedTiming().progress || 0) * 149.5 - dt * 150;
        }

        if (waking) {
            // The kick: let it fall over, then straight up through every dream
            waking += dt;
            const wait = wokeFrom > INTO_LIGHT ? .9 : .1;
            T = mix(wokeFrom, 0, ramp(wait, wait + 2.1, waking));
            if (waking > wait + 2.25) { waking = -1; renderer.setAnimationLoop(null); return leave(); }
        } else if (warm === 3 && !swap) T += (depth() - T) * (1 - Math.exp(-(calm ? 20 : 5) * dt));

        const next = T < .3 ? 0 : T < INTO_TITLE ? 1 : T < INTO_LIGHT ? 2 : 3;
        if (next !== level) {
            if (next > level) horn(next - 1);
            level = next;
        }
        const now3d = dream();
        if (stale) { stale = false; fit(); }
        now3d.update(T, dt, clock, camera, pointer, camera.aspect, calm);
        camera.updateProjectionMatrix();
        renderer.render(now3d.scene, camera);
        if (swap) print.remove();
        air(level === 0 ? .25 : level === 1 ? 1 : level === 2 ? .55 : .12, level === 3 ? clamp(limbo.energy) : 0);

        /* paper on top */
        poster.style.opacity = 1 - ramp(.05, .34, T);
        poster.style.transform = `scale(${1 + ramp(0, .5, T) * .6})`;
        hint.style.opacity = 1 - ramp(.02, .15, T);
        const red = ramp(2.68, 2.79, T) * (1 - ramp(2.82, 3.05, T)), white = ramp(4.6, 4.88, T) * (1 - ramp(4.92, 5.25, T));
        veil.style.background = red > 0 ? '#DF2318' : '#fff';
        veil.style.opacity = Math.max(red, white);
        [[.95, 2.25], [3, 4.4], [5.1, 9]].forEach(([from, to], i) => {
            const show = !waking && T > from && T < to;
            captions[i].classList.toggle('shown', show);
            captions[i].inert = !show;
        });

        sum += real;
        if (++frames === 50) {
            if (sum / 50 > .026 && ratio > .8) { ratio = Math.max(.75, ratio * .8); stale = true; }
            sum = frames = 0;
        }
    });
}
