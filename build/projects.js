import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import MarkdownIt from 'markdown-it';
import { parse } from 'yaml';

// Vite runs this file in Node.js. The browser receives the finished HTML,
// so visitors can read the projects even with JavaScript disabled.
export const projectsDir = resolve('projects');
const markdown = new MarkdownIt();
const escape = markdown.utils.escapeHtml;

// Render **highlighted words** with the same yellow styling as the original cards.
markdown.renderer.rules.strong_open = () => '<span class="keyword">';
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
    const { title, image, order, technologies } = project ?? {};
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
    return `<article class="project-card" id="${escape(id)}">
    <div class="project-thumbnail">
      <img src="/images/${escape(image)}" alt="${escape(title)}">
    </div>
    <div class="project-info">
      <h3>${escape(title)}</h3>
      ${description}
      <ul class="chips">
        ${technologies.map(tag => `<li>${escape(String(tag))}</li>`).join('\n        ')}
      </ul>
    </div>
  </article>`;
}

// Footer links normally use the card title and jump to its ID. A project can
// override either default in YAML, as this-site.md does for the home page link.
function renderLink({ id, title, footerTitle = title, footerHref = '#' + id }) {
    return `<a href="${escape(footerHref)}">${escape(footerTitle)}</a>`;
}

export function renderProjects(html) {
    const projects = readdirSync(projectsDir)
        .filter(file => file.endsWith('.md'))
        .map(loadProject)
        .sort((a, b) => a.order - b.order);
    // Render the same sorted list twice to keep cards and footer links in sync.
    return html
        .replace('<!-- PROJECT_CARDS -->', () => projects.map(renderCard).join('\n  '))
        .replace('<!-- PROJECT_LINKS -->', () => projects.map(renderLink).join('\n          '));
}
