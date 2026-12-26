// One printing press for the whole film: three inks from the 2024 poster, plus paper white.
// uFlat = 1 prints exactly the old poster; at 0 light, windows and distance come in.
import * as THREE from '../vendor/three.js';

export const SLATE = '#29414B', TEAL = '#085871', RED = '#DF2318';

export const shared = {
    uFlat: { value: 1 }, uTime: { value: 0 }, uDot: { value: 4 },
    uBend: { value: 0 }, uTwist: { value: 0 }, uFall: { value: 0 },
};

const bend = /* glsl */`
    uniform float uBend, uTwist;
    // Everything below the falling man can be curled and wrung out
    vec3 dream(vec3 p, inout vec3 n) {
        float s = max(0., -p.y);
        float w = s * uTwist, c = cos(w), d = sin(w);
        p.xz = mat2(c, d, -d, c) * p.xz;
        n.xz = mat2(c, d, -d, c) * n.xz;
        if (abs(uBend) > 1e-6 && s > 0.) {
            float a = s * uBend, ca = cos(a), sa = sin(a);
            p = vec3(p.x, -sa / uBend - p.z * sa, -(1. - ca) / uBend + p.z * ca);
            n = vec3(n.x, n.y * ca - n.z * sa, n.y * sa + n.z * ca);
        }
        return p;
    }`;

const print = /* glsl */`
    uniform float uFlat, uDot, uTime;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
    // A halftone screen: v = how much of the second ink
    float dots(float v) {
        vec2 q = mat2(.7071, .7071, -.7071, .7071) * gl_FragCoord.xy / uDot;
        float d = length(fract(q) - .5) * 1.25;
        float e = fwidth(q.x) * 1.2;
        return smoothstep(d - e, d + e, v);
    }
    float grain() { return (hash(floor(gl_FragCoord.xy / 1.5)) - .5) * .035 * (1. - uFlat); }`;

/* ------------------------------------------------------------------- city */

export function cityMaterial() {
    return new THREE.ShaderMaterial({
        uniforms: { ...shared, uSlate: { value: new THREE.Color(SLATE).convertLinearToSRGB() }, uTeal: { value: new THREE.Color(TEAL).convertLinearToSRGB() }, uFar: { value: 1050 } },
        vertexShader: /* glsl */`
            attribute vec4 aCell; // seed, how loose it hangs, is it the back wall, unused
            uniform float uFlat, uFall;
            varying vec3 vN, vP; varying float vSeed, vDeep, vBack;
            ${bend}
            void main() {
                vec4 w = instanceMatrix * vec4(position, 1.);
                vP = position; vSeed = aCell.x; vBack = aCell.z;
                vN = normalize(mat3(instanceMatrix) * (normal / vec3(1., 1., 40.)));
                // Endless: whole storeys wrap from the bottom back to the top
                float loose = (1. - uFlat) * aCell.y;
                w.y += mod(uFall + loose, ${149.5.toFixed(1)});
                vP.x = w.x; vP.z = w.z; vP.y = position.y;
                vec3 n = vN;
                w.xyz = dream(w.xyz, n);
                vec4 v = viewMatrix * w;
                vDeep = length(v.xyz);
                gl_Position = projectionMatrix * v;
            }`,
        fragmentShader: /* glsl */`
            uniform vec3 uSlate, uTeal; uniform float uFar;
            varying vec3 vN, vP; varying float vSeed, vDeep, vBack;
            ${print}
            void main() {
                vec3 flatInk = mix(uTeal, uSlate, vBack);
                vec3 n = normalize(vN);
                // Tops catch the light, undersides and north walls lose it
                float light = .5 + n.y * .42 + n.x * .16 + n.z * .1;
                // Some buildings are slate, some catch more sky than others
                vec3 ink = mix(uTeal, uSlate, step(.62, fract(vSeed * 7.3)) * .8);
                vec3 hi = ink * mix(1.08, 1.5, fract(vSeed * 3.7)) + vec3(0., .02, .03), lo = ink * .42;
                vec3 col = mix(lo, ink, dots(smoothstep(.1, .72, light)));
                col = mix(col, hi, step(.5, n.y) * .85);
                // Windows, on whatever faces the street
                float along = abs(n.x) > abs(n.z) ? vP.z : vP.x;
                if (abs(n.y) < .5) {
                    vec2 g = vec2(along / 5.2, vP.y / 3.1), id = floor(g) + vSeed * 57., f = fract(g);
                    float near = 1. - smoothstep(320., 620., vDeep);
                    float pane = step(.2, f.x) * step(f.x, .8) * step(.25, f.y) * step(f.y, .8) * near;
                    float lamp = step(.955, hash(id));
                    col = mix(col, mix(uSlate * .62, vec3(1.), lamp), pane * (.75 + .25 * lamp));
                }
                float fog = 1. - exp(-pow(vDeep / uFar, 1.6) * 2.6);
                col = mix(col, uSlate, dots(fog * 1.02) * .35 + fog * .65);
                gl_FragColor = vec4(mix(col, flatInk, uFlat) + grain(), 1.);
            }`,
    });
}

/* ------------------------------------------------ the man, letters, the top */

export function redMaterial({ bends = false, stripes = false, fog = 0 } = {}) {
    return new THREE.ShaderMaterial({
        uniforms: { ...shared, uRed: { value: new THREE.Color(RED).convertLinearToSRGB() }, uSpin: { value: 0 }, uBlur: { value: 0 }, uMirror: { value: 0 }, uSlate: { value: new THREE.Color(SLATE).convertLinearToSRGB() } },
        defines: { ...(bends && { BENDS: 1 }), ...(stripes && { STRIPES: 1 }), ...(fog && { FOG: fog.toFixed(1) }) },
        vertexShader: /* glsl */`
            varying vec3 vN, vW, vP;
            ${bend}
            void main() {
                vec4 w = modelMatrix * vec4(position, 1.);
                vN = mat3(modelMatrix) * normal; vP = position;
                #ifdef BENDS
                w.xyz = dream(w.xyz, vN);
                #endif
                vW = w.xyz;
                gl_Position = projectionMatrix * viewMatrix * w;
            }`,
        fragmentShader: /* glsl */`
            uniform vec3 uRed, uSlate; uniform float uSpin, uBlur, uMirror;
            varying vec3 vN, vW, vP;
            ${print}
            void main() {
                vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
                float light = dot(n, normalize(vec3(-.55, .75, .5))) * .5 + .5;
                vec3 lo = uRed * vec3(.5, .35, .45), hi = min(vec3(1.), uRed * 1.1 + vec3(.06, .14, .1));
                vec3 col = mix(lo, uRed, dots(smoothstep(.2, .62, light)));
                col = mix(col, hi, dots(smoothstep(.8, 1.05, light)));
                #ifdef STRIPES
                float a = atan(vP.z, vP.x) + uSpin, r = length(vP.xz);
                float mark = smoothstep(.86, .9, cos(a * 3.)) * smoothstep(9., 14., r);
                col = mix(col, lo, mix(mark, .13, uBlur));
                #endif
                col = mix(col, uRed, uFlat);
                #ifdef FOG
                float d = length(cameraPosition - vW);
                col = mix(col, uSlate, (1. - uFlat) * smoothstep(500., FOG, d) * .8);
                #endif
                col = mix(col, uSlate * .8, uMirror);
                gl_FragColor = vec4(col + grain(), 1.);
            }`,
    });
}

/* -------------------------------------------------------------- corridor */

// The four walls of the second sketch: slate and teal, turn about, with a light at the end
export function corridorMaterial() {
    return new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: { ...shared, uRun: { value: 0 }, uGlow: { value: .1 }, uSlate: { value: new THREE.Color(SLATE).convertLinearToSRGB() }, uTeal: { value: new THREE.Color(TEAL).convertLinearToSRGB() }, uRed: { value: new THREE.Color(RED).convertLinearToSRGB() } },
        vertexShader: /* glsl */`
            varying vec3 vP, vN, vW;
            void main() { vP = position; vN = normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: /* glsl */`
            uniform vec3 uSlate, uTeal, uRed; uniform float uRun, uGlow;
            varying vec3 vP, vN, vW;
            ${print}
            float box(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return max(d.x, d.y); }
            void main() {
                bool side = abs(vN.x) > .5;
                float u = side ? vP.z : vP.x, y = vP.y - uRun, seg = floor(y / 150.), v = y - seg * 150.;
                float deep = length(cameraPosition - vW), px = deep * .0016;
                vec3 ink = side ? (vN.x > 0. ? uTeal : uSlate) : uTeal, other = side ? (vN.x > 0. ? uSlate : uTeal) : uSlate;
                if (!side && vN.z < 0.) { ink = uSlate; other = uTeal; }
                vec3 col = ink;
                if (side) {
                    // Hotel doors, skirting and a rail
                    float door = box(vec2(v, u), vec2(75., 12.), vec2(21., 46.));
                    col = mix(col, ink * .55, 1. - smoothstep(4., 4. + px, door));
                    col = mix(col, mix(ink, other, .75), 1. - smoothstep(0., px, door));
                    float panel = min(box(vec2(v, u), vec2(75., -12.), vec2(14., 14.)), box(vec2(v, u), vec2(75., 30.), vec2(14., 18.)));
                    col = mix(col, ink * .7, (1. - smoothstep(0., px, abs(panel) - .8)));
                    col = mix(col, vec3(1.), 1. - smoothstep(0., px, length(vec2(v - 90., u - 14.)) - 2.2));
                    float gap = box(vec2(v, u), vec2(75., 58.6), vec2(20., .9));
                    col = mix(col, vec3(1.), (1. - smoothstep(0., px, gap)) * step(.4, hash(vec2(seg, vN.x))));
                    float rail = min(abs(abs(v - 75.) - 26.) > 0. && abs(v - 75.) > 26. ? abs(u - 14.) - 1.4 : 9., 60. - u - 5.);
                    col = mix(col, ink * .55, 1. - smoothstep(0., px, rail));
                } else if (vN.z > 0.) {
                    // Runner on the floor
                    float a = abs(u);
                    col = mix(col, uSlate * .8, 1. - smoothstep(30., 30. + px, a));
                    col = mix(col, vec3(1.), .8 * (1. - smoothstep(0., px, abs(a - 25.) - .7)));
                } else {
                    float lamp = box(vec2(v, u), vec2(0.), vec2(16., 9.));
                    lamp = min(lamp, box(vec2(v, u), vec2(150., 0.), vec2(16., 9.)));
                    col = mix(col, vec3(1.), 1. - smoothstep(0., px, lamp));
                }
                // Corners fall away, distance burns out
                float edge = min(60. - abs(u), 40.) / 40.;
                col *= mix(.62, 1., dots(edge * 1.3));
                float rib = min(v, 150. - v);
                col = mix(col, ink * .5, 1. - smoothstep(3., 3. + px, rib));
                float glow = pow(clamp(deep / mix(2300., 520., uGlow), 0., 1.), 2.2);
                col = mix(col, vec3(1.), dots(glow * 1.05) * .5 + glow * .5);
                gl_FragColor = vec4(col + grain(), 1.);
            }`,
    });
}

/* ------------------------------------------------------------------ limbo */

export function seaMaterial() {
    return new THREE.ShaderMaterial({
        transparent: true,
        uniforms: { ...shared, uWave: { value: 0 }, uSlate: { value: new THREE.Color(SLATE).convertLinearToSRGB() }, uTeal: { value: new THREE.Color(TEAL).convertLinearToSRGB() } },
        vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: /* glsl */`
            uniform vec3 uSlate, uTeal; uniform float uWave;
            varying vec3 vW;
            ${print}
            void main() {
                float d = length(vW.xz), far = length(cameraPosition - vW);
                // Rings run out from under the top, and break when it wobbles
                float ring = sin(d * .16 - uTime * 3.2 + sin(atan(vW.z, vW.x) * 5.) * uWave * 1.6);
                float line = smoothstep(.93 - uWave * .25, 1., ring) * exp(-d / (150. + uWave * 160.));
                float lap = smoothstep(.985, 1., sin(vW.z * .21 + sin(vW.x * .013 + uTime * .5) * 3.)) * smoothstep(100., 400., d) * .35;
                vec3 col = mix(uTeal, uSlate, dots(smoothstep(250., 1500., far)));
                col = mix(col, vec3(1.), max(line * .75, lap));
                gl_FragColor = vec4(col + grain(), max(.8, max(line, lap)));
            }`,
    });
}

export function skylineMaterial() {
    return new THREE.ShaderMaterial({
        uniforms: { ...shared, uInk: { value: new THREE.Color(TEAL).convertLinearToSRGB() }, uSlate: { value: new THREE.Color(SLATE).convertLinearToSRGB() }, uMirror: { value: 0 } },
        vertexShader: 'varying vec3 vW; varying vec3 vN; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: /* glsl */`
            uniform vec3 uInk, uSlate; uniform float uMirror;
            varying vec3 vW, vN;
            ${print}
            void main() {
                float h = abs(vW.y);
                vec3 col = mix(uInk * 1.25, uInk * .8, dots(smoothstep(0., 330., h)));
                float far = smoothstep(900., 2200., -vW.z + 400.);
                col = mix(col, uSlate, far * .62);
                gl_FragColor = vec4(mix(col, uSlate, uMirror * .4) + grain(), 1.);
            }`,
    });
}
