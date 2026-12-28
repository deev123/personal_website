import { defineConfig } from 'vite';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import MarkdownIt from 'markdown-it';
import { parse } from 'yaml';

// Vite runs this file in Node.js. The browser receives the finished HTML,
// so visitors can read the projects even with JavaScript disabled.
const projectsDir = resolve('projects');
const markdown = new MarkdownIt();
const escape = markdown.utils.escapeHtml;

// Render **highlighted words** with the same yellow styling as the original cards.
markdown.renderer.rules.strong_open = () => '<span class="yellow-text">';
markdown.renderer.rules.strong_close = () => '</span>';

function loadProject(file) {
    const source = readFileSync(resolve(projectsDir, file), 'utf8');

    // Each file starts with YAML metadata between two lines of --- (front matter).
    // match[0] includes the delimiters. match[1] contains just the YAML.
    // The optional \r lets the pattern handle Windows and Unix line endings.
    const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
    if (!match) throw new Error(`${file}: missing YAML front matter`);

    // Turn the YAML into a JavaScript object and flag missing data before rendering.
    const project = parse(match[1]);
    const { title, image, order, technologies } = project;
    if (!title || !image || !Number.isFinite(order) || !Array.isArray(technologies)) {
        throw new Error(`${file}: expected title, image, order and technologies`);
    }
    if (!existsSync(resolve('images', image))) {
        throw new Error(`${file}: missing images/${image}`);
    }

    return {
        ...project,
        // Keep existing anchors. Without an explicit ID, boids.md becomes card-boids.
        id: project.id ?? `card-${file.slice(0, -3)}`,
        // Skip the entire front matter block and convert the remaining Markdown to HTML.
        description: markdown.render(source.slice(match[0].length))
    };
}

// Escape plain text from YAML so characters like < and & display literally.
// The description is already HTML, so insert it directly to preserve links and spans.
function renderCard({ id, title, image, description, technologies }) {
    return `<div class="project-card" id="${escape(id)}">
    <h1>${escape(title)}</h1>
    <div class="project-thumbnail">
      <img src="/images/${escape(image)}" alt="${escape(title)}">
    </div>
    ${description}
    <ul class="chips">
      ${technologies.map(tag => `<li>${escape(String(tag))}</li>`).join('\n      ')}
    </ul>
  </div>`;
}

// Footer links normally use the card title and jump to its ID. A project can
// override either default in YAML, as this-site.md does for the home page link.
function renderLink({ id, title, footerTitle = title, footerHref = '#' + id }) {
    return `<a href="${escape(footerHref)}">${escape(footerTitle)}</a>`;
}

export default defineConfig({
    plugins: [{
        name: 'portfolio-projects',
        // Vite calls this hook when serving index.html in development and when
        // building dist/index.html. The source index.html keeps its placeholders.
        transformIndexHtml: {
            // Run early so Vite can find the generated <img> tags, copy the images
            // into dist/assets and rewrite their URLs during the production build.
            order: 'pre',
            handler(html) {
                const projects = readdirSync(projectsDir)
                    .filter(file => file.endsWith('.md'))
                    .map(loadProject)
                    .sort((a, b) => a.order - b.order);
                // Render the same sorted list twice to keep cards and footer links in sync.
                return html
                    .replace('<!-- PROJECT_CARDS -->', () => projects.map(renderCard).join('\n  '))
                    .replace('<!-- PROJECT_LINKS -->', () => projects.map(renderLink).join('\n          '));
            }
        },
        // Development only. We read Markdown directly from disk, so tell Vite to
        // reload the page when a project is added, edited or deleted. The next
        // request runs transformIndexHtml again with the updated files.
        configureServer(server) {
            server.watcher.on('all', (event, file) => {
                if (dirname(file) === projectsDir && file.endsWith('.md')) {
                    server.ws.send({ type: 'full-reload' });
                }
            });
        }
    }]
});
