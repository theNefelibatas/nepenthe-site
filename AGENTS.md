# Repository guidelines

- Obtain the user's consent before installing any dependencies, software, or third-party libraries. Never commit on your own on the main or release branches.
- Keep author-maintained posts and media in `content/`. Use Markdown for regular posts and MDX for posts with interactive components. Keep components and site logic in `src/`.
- Store posts in `content/post/<year>/<slug>.md(x)`. Use quoted calendar dates such as `pubDate: '2026-12-29'` for both `pubDate` and `updatedDate`. The publication date and slug determine the URL. Preserve it when editing the title, category, or body.
- Keep drafts in their final paths with `draft: true`. Publish by changing the flag to `false` without moving files. Reserve `content/post/preview/` for permanent test posts. Production builds must exclude drafts, previews, and their unreferenced media.
- Place post-specific media in `content/assets/post/<year>/<slug>/` and media shared across posts in `content/assets/shared/`. Check references before moving or deleting assets.
- Each post may have one `category`, one `topic`, and multiple `tags`. Tag order does not indicate hierarchy.
- Use the same color theme for pages, syntax highlighting, and illustrations. Keep each standalone SVG in a single file with embedded styles and an opaque background. Match the canvas dimensions to the viewBox. Visually check light and dark themes and narrow screens after changes.
