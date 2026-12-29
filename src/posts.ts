import { getCollection, type CollectionEntry } from 'astro:content';

type Post = CollectionEntry<'post'>;
export const topicKinds = ['category', 'topic', 'tag'] as const;
export type TopicKind = typeof topicKinds[number];

export function postSlug({ id, data }: Post) {
    const name = id.slice(id.lastIndexOf('/') + 1);
    const date = data.pubDate.toISOString().slice(0, 10);
    return `${date}-${name}`;
}

export function topicSlug(label: string) {
    // Keep Unicode letters and give programming labels like C++ and C# distinct URLs.
    const slug = label.toLowerCase().replaceAll('++', 'pp').replaceAll('#', '-sharp')
        .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
    if (!slug) throw new Error(`Category, topic and tag names must contain a letter or number. Received "${label}".`);
    return slug;
}

export function topicPath(kind: TopicKind, label: string) {
    return `/post/${kind}/${topicSlug(label)}/`;
}

export function topicsFor(posts: Post[], kind: TopicKind) {
    const groups = new Map<string, { label: string; posts: Post[] }>();
    for (const post of posts) {
        const labels = kind === 'tag' ? post.data.tags : [post.data[kind]];
        for (const label of labels) {
            if (!label) continue;
            const slug = topicSlug(label);
            const group = groups.get(slug);
            if (!group) {
                groups.set(slug, { label, posts: [post] });
            } else if (group.label.toLowerCase() !== label.toLowerCase()) {
                throw new Error(`Archive URL conflict at /post/${kind}/${slug}/ for "${group.label}" and "${label}".`);
            } else if (group.posts.at(-1) !== post) {
                group.posts.push(post);
            }
        }
    }
    return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label, 'en'));
}

export async function getPosts() {
    const posts = await getCollection('post');
    return posts.sort((a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime());
}
