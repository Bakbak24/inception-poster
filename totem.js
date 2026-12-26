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
        // Falling faster and faster
        const falling = document.querySelectorAll('#building-left, #building-right');
        let rate = 1;
        const pull = calm ? 0 : setInterval(() => {
            rate *= 1.09;
            falling.forEach(b => b.getAnimations().forEach(a => a.updatePlaybackRate(rate)));
        }, 60);
        setTimeout(() => { clearInterval(pull); location.assign('remastered/'); }, calm ? 0 : 950);
    });

    addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
})();
