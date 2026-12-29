type Point = { x: number; y: number };
const center = { x: 0, y: 0 };
const maxZoom = 8;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export function enableImageLightbox(dialog: HTMLDialogElement) {
    const images = document.querySelectorAll<HTMLImageElement>('.prose p > img:only-child, .prose figure > img');
    if (!images.length) return;

    const stage = dialog.querySelector<HTMLElement>('.stage')!;
    const full = stage.querySelector('img')!;
    const button = (name: string) => dialog.querySelector<HTMLButtonElement>('.' + name)!;
    const zoomIn = button('in'), zoomOut = button('out'), reset = button('reset');
    let scale = 1, x = 0, y = 0;

    // Keep the point under the cursor or between the fingers stationary while zooming.
    function move(nextScale: number, from = center, to = from) {
        const next = Math.min(maxZoom, Math.max(1, nextScale));
        const ratio = next / scale;
        // Cover the original image area even when the image is smaller than the stage.
        const dx = full.offsetWidth * (next - 1) / 2;
        const dy = full.offsetHeight * (next - 1) / 2;
        x = Math.max(-dx, Math.min(dx, to.x + (x - from.x) * ratio));
        y = Math.max(-dy, Math.min(dy, to.y + (y - from.y) * ratio));
        scale = next;
        full.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
        full.classList.toggle('zoomed', scale > 1);
        reset.textContent = Math.round(scale * 100) + '%';
        zoomOut.disabled = scale === 1;
        zoomIn.disabled = scale === maxZoom;
    }
    zoomIn.onclick = () => move(scale * 1.5);
    zoomOut.onclick = () => move(scale / 1.5);
    reset.onclick = () => move(1);
    button('close').onclick = () => dialog.close();
    dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
    const resize = new ResizeObserver(() => move(scale));

    const position = (event: MouseEvent) => {
        const rect = stage.getBoundingClientRect();
        return { x: event.clientX - rect.x - rect.width / 2, y: event.clientY - rect.y - rect.height / 2 };
    };
    stage.addEventListener('wheel', event => {
        event.preventDefault();
        const delta = event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : 16);
        move(scale * Math.exp(-delta * .002), position(event));
    }, { passive: false });

    const pointers = new Map<number, Point>();
    let tap = false, onImage = false;
    stage.onpointerdown = event => {
        if (event.button !== 0 || pointers.size >= 2) return;
        stage.setPointerCapture(event.pointerId);
        pointers.set(event.pointerId, position(event));
        tap = pointers.size === 1;
        onImage = event.target === full;
    };
    stage.onpointermove = event => {
        const previous = pointers.get(event.pointerId);
        if (!previous) return;
        const current = position(event);
        if (tap && distance(current, previous) < 5) return;
        tap = false;
        pointers.set(event.pointerId, current);
        const other = [...pointers.values()].find(point => point !== current);
        if (other) {
            const ratio = distance(current, other) / Math.max(1, distance(previous, other));
            move(scale * ratio, midpoint(previous, other), midpoint(current, other));
        } else if (scale > 1) {
            move(scale, previous, current);
        }
    };
    stage.onpointerup = event => {
        if (!pointers.delete(event.pointerId) || !tap) return;
        if (onImage) move(scale > 1 ? 1 : 2, position(event));
        else dialog.close();
    };
    stage.onpointercancel = stage.onlostpointercapture = event => pointers.delete(event.pointerId);
    dialog.onclose = () => {
        pointers.clear();
        resize.disconnect();
        full.removeAttribute('srcset');
        full.removeAttribute('src');
    };

    for (const [index, img] of images.entries()) {
        const zoom = document.createElement('button');
        zoom.type = 'button';
        zoom.className = 'zoom';
        zoom.lang = 'en';
        zoom.setAttribute('aria-label', 'Enlarge image');
        zoom.setAttribute('aria-haspopup', 'dialog');
        if (img.alt) {
            img.lang = img.closest('[lang]')?.getAttribute('lang') ?? document.documentElement.lang;
            img.id ||= `post-image-${index + 1}`;
            zoom.setAttribute('aria-describedby', img.id);
        }
        img.before(zoom);
        zoom.append(img);
        zoom.onclick = () => {
            full.alt = img.alt;
            full.lang = img.lang;
            if (img.srcset) full.srcset = img.srcset;
            full.src = img.src;
            dialog.showModal();
            move(1);
            resize.observe(stage);
        };
    }
}
