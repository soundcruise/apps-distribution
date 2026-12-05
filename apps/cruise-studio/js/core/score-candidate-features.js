/* Candidate edition policy. Pro admission is independently enforced by Studio. */
Object.defineProperty(window.CruiseStudio, 'releaseFeatures', {
    value: Object.freeze({scoreVersion:"0.253.2", creation:true, allows:id => id !== 'preDtm'})
});

(() => {
    const start = Date.parse('2026-12-01T00:00:00+09:00');
    const end = Date.parse('2027-01-01T00:00:00+09:00');
    function update() {
        const now = Date.now();
        document.documentElement.classList.toggle('score-new-release', now >= start && now < end);
        const boundary = now < start ? start : end;
        if (now < boundary) setTimeout(update, Math.min(boundary - now, 2147483647));
    }
    update();
})();
