export function musicControl(button, options, failed) {
    const audio = new Audio();
    audio.loop = true;
    audio.volume = Number.isFinite(options.volume) ? Math.max(0, Math.min(1, options.volume)) : 0.25;
    let enabled = false, revision = 0;
    async function update() {
        const request = ++revision;
        button.setAttribute('aria-pressed', String(enabled));
        if (!enabled || document.hidden) {
            audio.pause();
            return;
        }
        try {
            if (!options.file)
                throw Error('music.file');
            if (!audio.src || audio.error)
                audio.src = options.file;
            await audio.play();
        }
        catch {
            if (request !== revision)
                return;
            enabled = false;
            button.setAttribute('aria-pressed', 'false');
            failed();
        }
    }
    button.onclick = () => { enabled = !enabled; void update(); };
    document.addEventListener('visibilitychange', update);
}
