import { glob } from "astro/loaders";
import { defineCollection } from "astro:content";
import { z } from "astro/zod";

const articles = '**/*.{md,mdx}';
const files = glob({
    base: './content/post',
    pattern: import.meta.env.DEV ? articles : [articles, '!preview/**'],
});
const calendarDate = z.iso.date().pipe(z.coerce.date());
const optionalLabel = z.string().trim().nullish().transform(value => value || undefined);
const post = defineCollection({
    loader: {
        name: 'posts',
        async load(context) {
            await files.load(context);
            if (import.meta.env.DEV) return;

            // Filter before Astro generates its asset and MDX import lists.
            // Filtering in getStaticPaths alone still publishes draft media.
            for (const [id, entry] of context.store.entries()) {
                if (entry.data.draft) context.store.delete(id);
            }
        },
    },
    schema: z.object({
        title: z.string(),
        lang: z.string().trim().min(1).default('zh-CN'),
        category: optionalLabel,
        topic: optionalLabel,
        tags: z.array(z.string().trim().min(1)).default([]).transform(tags => [...new Set(tags)]),
        description: z.string(),
        pubDate: calendarDate,
        updatedDate: calendarDate.optional(),
        draft: z.boolean().default(false),
    }),
});

export const collections = { post, };
