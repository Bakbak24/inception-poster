// Spin the top and the paper around the poster falls asleep.
(() => {
    const totem = document.getElementById('totem'), text = document.getElementById('totem-text');
    let busy = false;

    if (sessionStorage.getItem('awake')) {
        sessionStorage.removeItem('awake');
        totem.classList.add('fallen');
        text.textContent = 'You are awake.';
        setTimeout(() => {
            if (busy) return;
            totem.classList.remove('fallen');
            text.textContent = 'Or are you?';
        }, 5000);
    }

    document.getElementById('totem-spin').addEventListener('click', () => {
        if (busy) return;
        busy = true;
        totem.classList.remove('fallen');
        document.body.classList.add('asleep');
        const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const left = document.getElementById('building-left'), walls = [left, document.getElementById('building-right')];
        const leave = () => {
            // How far the buildings are into their pattern, so the dream carries on from there
            const y = new DOMMatrix(getComputedStyle(left).transform).m42, far = ((17.7 - y) % 149.5 + 149.5) % 149.5;
            sessionStorage.setItem('fall', far / 150);
            location.assign('remastered/');
        };
        if (calm) return leave();

        // Time slows down until he hangs still in the pose in which the dream begins
        document.querySelectorAll('#man, #man *').forEach(limb => {
            const now = getComputedStyle(limb).transform;
            if (now !== 'none') limb.animate([{ transform: now }, { transform: 'none' }], { duration: 900, easing: 'ease-in-out', fill: 'forwards' });
        });
        const slow = 150 / (left.getBBox().height * .85 / 2), start = performance.now();
        const brake = () => {
            const t = Math.min(1, (performance.now() - start) / 900);
            walls.forEach(b => b.getAnimations().forEach(a => { a.playbackRate = 1 + (slow - 1) * t * (2 - t); }));
            if (t < 1) requestAnimationFrame(brake);
        };
        brake();
        setTimeout(() => document.body.classList.add('deep'), 650);
        setTimeout(leave, 1050);
    });

    addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
})();
