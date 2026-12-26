// Everything you hear is made here. Off until you ask for it.
let ctx, out, wind, windTone, hum, humGain, noise, on = false;

function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain();
    out.gain.value = 0;
    const glue = ctx.createDynamicsCompressor();
    out.connect(glue).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    windTone = ctx.createBiquadFilter();
    windTone.type = 'bandpass';
    windTone.Q.value = .7;
    wind = ctx.createGain();
    wind.gain.value = 0;
    s.connect(windTone).connect(wind).connect(out);
    s.start();

    hum = ctx.createOscillator();
    hum.type = 'triangle';
    const over = ctx.createOscillator(), overGain = ctx.createGain();
    over.type = 'sine';
    overGain.gain.value = .3;
    humGain = ctx.createGain();
    humGain.gain.value = 0;
    hum.connect(humGain);
    over.connect(overGain).connect(humGain);
    humGain.connect(out);
    hum.start();
    over.start();
    hum.over = over;
}

export function toggle() {
    if (!ctx) build();
    ctx.resume();
    on = !on;
    out.gain.setTargetAtTime(on ? .9 : 0, ctx.currentTime, .08);
    return on;
}

// speed 0..1, how open the air is; top 0..1, how fast it spins
export function air(speed, top) {
    if (!on) return;
    const t = ctx.currentTime;
    wind.gain.setTargetAtTime(speed * .28, t, .2);
    windTone.frequency.setTargetAtTime(260 + speed * 900, t, .2);
    humGain.gain.setTargetAtTime(top * .1, t, .1);
    hum.frequency.setTargetAtTime(90 + top * 190, t, .1);
    hum.over.frequency.setTargetAtTime((90 + top * 190) * 3.01, t, .1);
}

// The horn. Low brass that opens up, with enough edge for small speakers.
export function horn(depth = 0, level = 1) {
    if (!on) return;
    const t = ctx.currentTime, root = 58.27 * 2 ** (-depth * 2 / 12), length = 2.6;
    const drive = ctx.createWaveShaper(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    drive.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 3));
    f.type = 'lowpass';
    f.Q.value = 1.4;
    f.frequency.setValueAtTime(140, t);
    f.frequency.exponentialRampToValueAtTime(2100, t + .16);
    f.frequency.exponentialRampToValueAtTime(260, t + length);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(.5 * level, t + .05);
    g.gain.exponentialRampToValueAtTime(.001, t + length);
    for (const [ratio, a] of [[1, .3], [1.006, .3], [2, .2], [1.994, .2], [3, .12], [4.01, .1]]) {
        const o = ctx.createOscillator(), v = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(root * ratio * .97, t);
        o.frequency.linearRampToValueAtTime(root * ratio, t + .09);
        v.gain.value = a;
        o.connect(v).connect(drive);
        o.start(t);
        o.stop(t + length);
    }
    drive.connect(f).connect(g).connect(out);
}

export function knock(level = .5) {
    if (!on) return;
    const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise;
    f.type = 'bandpass';
    f.frequency.value = 420;
    f.Q.value = 2.5;
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(.001, t + .16);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random());
    s.stop(t + .2);
}
