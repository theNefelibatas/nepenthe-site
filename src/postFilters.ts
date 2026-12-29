import { SITE_TITLE } from './consts';

export function enableFilters(archive: HTMLElement) {
    const form = archive.querySelector('form')!;
    const count = archive.querySelector('output')!;
    const reset = archive.querySelector<HTMLButtonElement>('.list-title [data-clear]')!;
    const empty = archive.querySelector<HTMLElement>('.empty')!;
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    const categories = Array.from(form.querySelectorAll<HTMLInputElement>('[name="category"]'));
    const topicBar = form.querySelector<HTMLElement>('.topics')!;
    const topics = Array.from(topicBar.querySelectorAll('button'));
    let activeTopic: HTMLButtonElement | undefined;
    const applied = form.querySelector<HTMLElement>('.applied')!;
    const match = form.querySelector<HTMLElement>('.match')!;
    const matchAll = match.querySelector<HTMLInputElement>('[value="all"]')!;
    const matchAny = match.querySelector<HTMLInputElement>('[value="any"]')!;
    const picker = form.querySelector('details')!;
    const summary = picker.querySelector('summary')!;
    const search = picker.querySelector<HTMLInputElement>('input[type="search"]')!;
    const available = picker.querySelector<HTMLElement>('.available')!;
    const selectedCount = form.querySelector<HTMLElement>('.selection-count')!;
    const options = picker.querySelector<HTMLElement>('.options')!;
    const notFound = options.querySelector('p')!;
    const chips = form.querySelector<HTMLElement>('.selected')!;
    const chipTemplate = form.querySelector('template')!.content.querySelector('button')!;
    const tags = Array.from(options.querySelectorAll('label'), label => ({
        label,
        name: label.querySelector('span')!.textContent!,
        input: label.querySelector('input')!,
        count: label.querySelector('small')!,
    }));
    const years = Array.from(archive.querySelectorAll<HTMLElement>('.year'), section => ({
        section,
        rows: Array.from(section.querySelectorAll<HTMLLIElement>('li[data-tags]'), row => ({
            row,
            category: row.dataset.category,
            topic: row.dataset.topic,
            tags: new Set(row.dataset.tags?.split(' ').filter(Boolean)),
        })),
    }));

    function searchTags() {
        const term = search.value.trim().toLowerCase().replace(/^#/, '');
        let found = false;
        for (const { label, name, input } of tags) {
            label.hidden = input.disabled || !name.toLowerCase().includes(term);
            if (!label.hidden) found = true;
        }
        notFound.hidden = found;
        options.scrollTop = 0;
    }

    // Scope topics by category, then tags by both. Tag selections must never
    // hide alternatives needed for "Match any".
    function updateScope(category: string) {
        const rows = years.flatMap(year => year.rows).filter(row => !category || row.category === category);
        const availableTopics = new Set(rows.map(row => row.topic).filter(Boolean));
        for (const topic of topics) {
            topic.hidden = !availableTopics.has(topic.value);
            if (topic.hidden && activeTopic === topic) activeTopic = undefined;
            topic.setAttribute('aria-pressed', String(activeTopic === topic));
        }
        topicBar.hidden = !availableTopics.size;
        const counts = new Map<string, number>();
        for (const row of rows) {
            if (activeTopic && activeTopic.value !== row.topic) continue;
            for (const tag of row.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
        }
        for (const { input, count } of tags) {
            const total = counts.get(input.value) ?? 0;
            input.disabled = !total;
            if (!total) input.checked = false;
            count.textContent = String(total);
        }
        available.textContent = String(counts.size);
        picker.hidden = !counts.size;
        search.value = '';
        searchTags();
    }

    function removeButton({ input, name }: typeof tags[number]) {
        const chip = chipTemplate.cloneNode(true) as HTMLButtonElement;
        chip.querySelector('span')!.textContent = name;
        chip.title = `Remove tag ${name}`;
        chip.setAttribute('aria-label', chip.title);
        chip.addEventListener('click', () => {
            input.checked = false;
            render('tags');
            summary.focus({ preventScroll: true });
        });
        return chip;
    }

    function render(source: 'scope' | 'tags' | 'url') {
        const current = categories.find(input => input.checked && input.value);
        const category = current?.value ?? '';
        if (source !== 'tags') updateScope(category);
        const selected = tags.filter(tag => tag.input.checked);
        selectedCount.textContent = String(selected.length);
        selectedCount.hidden = applied.hidden = !selected.length;
        chips.replaceChildren(...selected.map(removeButton));
        match.hidden = selected.length < 2;
        if (match.hidden) matchAll.checked = true;
        const any = matchAny.checked;
        const values = selected.map(tag => tag.input.value);
        let total = 0;
        for (const { section, rows } of years) {
            const previous = total;
            for (const entry of rows) {
                const matches = any
                    ? values.some(tag => entry.tags.has(tag))
                    : values.every(tag => entry.tags.has(tag));
                entry.row.hidden = Boolean(category && entry.category !== category)
                    || Boolean(activeTopic && entry.topic !== activeTopic.value) || !matches;
                if (!entry.row.hidden) total++;
            }
            section.hidden = total === previous;
        }
        count.textContent = total + (total === 1 ? ' post' : ' posts');
        reset.disabled = !category && !activeTopic && !selected.length;
        empty.hidden = total !== 0;

        // Use a static page for one filter and query parameters for combinations.
        const url = new URL('/post/', location.href);
        if (category) url.searchParams.set('category', category);
        if (activeTopic) url.searchParams.set('topic', activeTopic.value);
        for (const tag of values) url.searchParams.append('tag', tag);
        if (any) url.searchParams.set('match', 'any');
        if (url.searchParams.size === 1) {
            const [kind, slug] = url.searchParams.entries().next().value!;
            url.pathname += `${kind}/${slug}/`;
            url.search = '';
        }
        if (source === 'url') {
            url.hash = location.hash;
            if (location.href !== url.href) history.replaceState(history.state, '', url);
        } else if (location.href !== url.href) history.pushState(null, '', url);
        const topic = current?.labels?.[0]?.textContent?.trim() ?? activeTopic?.textContent ?? selected[0]?.name;
        document.title = (topic && !url.search ? topic + ' · ' : '') + 'Posts · ' + SITE_TITLE;
        if (canonical) canonical.href = new URL(url.pathname, canonical.href).href;
    }

    function readLocation() {
        picker.open = false;
        const url = new URL(location.href);
        const [, , kind, slug] = decodeURI(url.pathname).split('/');
        const category = kind === 'category' ? slug : url.searchParams.get('category');
        const topic = kind === 'topic' ? slug : url.searchParams.get('topic');
        activeTopic = topics.find(button => button.value === topic);
        const selected = kind === 'tag' ? [slug] : url.searchParams.getAll('tag');
        for (const input of categories) input.checked = input.value === category;
        if (!categories.some(input => input.checked)) categories[0]!.checked = true;
        for (const { input } of tags) input.checked = selected.includes(input.value);
        if (url.searchParams.get('match') === 'any') matchAny.checked = true;
        else matchAll.checked = true;
        render('url');
    }

    archive.querySelectorAll('[data-clear]').forEach(button => {
        button.addEventListener('click', () => {
            categories[0]!.checked = true;
            activeTopic = undefined;
            for (const { input } of tags) input.checked = false;
            render('scope');
        });
    });
    for (const topic of topics) {
        topic.addEventListener('click', () => {
            activeTopic = activeTopic === topic ? undefined : topic;
            render('scope');
        });
    }
    form.addEventListener('submit', event => event.preventDefault());
    form.addEventListener('change', event => {
        if (event.target instanceof HTMLInputElement && event.target !== search) {
            render(event.target.name === 'category' ? 'scope' : 'tags');
        }
    });
    search.addEventListener('input', searchTags);
    summary.addEventListener('click', event => {
        if (picker.open) return;
        // Sort while closed. The native toggle event may run after the first paint.
        event.preventDefault();
        const sorted = [...tags].sort((a, b) => Number(b.input.checked) - Number(a.input.checked));
        options.append(...sorted.map(tag => tag.label));
        search.value = '';
        searchTags();
        picker.open = true;
        options.scrollTop = 0;
        if (matchMedia('(pointer: fine)').matches) search.focus({ preventScroll: true });
    });
    window.addEventListener('popstate', readLocation);
    readLocation();
}
