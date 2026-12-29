import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import mdx from '@astrojs/mdx';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

// Keep the dev server's unversioned images separate from previously cached /_image URLs.
const previewImages = {
  name: 'preview-images',
  hooks: {
    'astro:config:setup'({ command, updateConfig }) {
      if (command !== 'dev') return;
      updateConfig({
        image: { endpoint: { route: '/_preview-image', entrypoint: './src/previewImage.ts' } },
      });
    },
  },
};

function articleElements() {
  return (tree) => {
    function visit(node) {
      if (node.tagName === 'img' && node.properties.src) {
        if (/\.svg$/i.test(node.properties.src)) {
          // Vector figures scale without extra files.
          node.properties.layout = 'none';
        } else {
          // Match MDX's Astro Image defaults so Markdown shares the same generated URLs.
          node.properties.fit ??= 'cover';
          node.properties.position ??= 'center';
          node.properties.sizes ??= 'auto, (max-width: 800px) calc(100vw - 40px), 760px';
        }
      }
      // Reserve space for the copy action before the browser runs any scripts.
      if (node.tagName === 'pre' && node.properties.dataLanguage) {
        const lang = node.properties.dataLanguage;
        const plain = /^(?:plaintext|text|txt|plain)$/i.test(lang);
        return {
          type: 'element', tagName: 'div', properties: { className: ['listing'] },
          children: [
            {
              type: 'element', tagName: 'div', properties: { className: ['code-bar'], lang: 'en' },
              children: plain ? [] : [{ type: 'text', value: lang === 'cpp' ? 'C++' : lang }],
            },
            node,
          ],
        };
      }
      if (node.children) node.children = node.children.map(visit);
      if (node.tagName === 'table') {
        return {
          type: 'element', tagName: 'div', properties: { className: ['table-scroll'] },
          children: [node],
        };
      }
      return node;
    }
    visit(tree);
  };
}

export default defineConfig({
  site: 'https://nepenthe.site',
  integrations: [mdx(), previewImages],
  devToolbar: { enabled: false },
  image: {
    layout: 'constrained',
    breakpoints: [400, 640, 760, 1080, 1280, 1520],
  },
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [articleElements, rehypeKatex],
    }),
    shikiConfig: {
      themes: { light: 'github-light-default', dark: 'github-dark-dimmed' },
      defaultColor: false,
    },
  },
});
