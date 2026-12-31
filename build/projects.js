import { readFileSync, readdirSync, statSync } from 'node:fs';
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

function text(value) {
    return typeof value === 'string' ? value.trim() : '';
}

function availableMedia(value) {
    const name = text(value);
    return name && statSync(resolve('media', name), { throwIfNoEntry: false })?.isFile()
        ? name : '';
}

function loadProject(file) {
    const source = readFileSync(resolve(projectsDir, file), 'utf8');
    const match = source.match(/^---\r?\n([\s\S]*?)(?<=\n)---(?:\r?\n|$)/);
    let project = {};
    let body = source;
    if (match) {
        body = source.slice(match[0].length);
        try {
            project = parse(match[1]) ?? {};
        } catch {
            console.warn(`Skipping ${file} due to invalid YAML`);
            return null;
        }
    }

    const title = text(project.title);
    const video = availableMedia(project.video);
    const image = availableMedia(project.image);
    const description = markdown.render(body);
    if (!title && !description && !video && !image) return null;

    const slug = file.slice(0, -3);
    return {
        id: text(project.id) || `card-${slug}`,
        title: title || slug.replace(/[-_]+/g, ' '),
        video, image, description,
        technologies: Array.isArray(project.technologies) ? project.technologies : [],
        footerTitle: text(project.footerTitle) || undefined,
        footerHref: text(project.footerHref) || undefined
    };
}

// Escape plain text from YAML so characters like < and & display literally.
// The description is already HTML, so insert it directly to preserve links and spans.
function renderCard({ id, title, image, video, description, technologies }) {
    const thumbnail = video
        ? `<video src="/media/${escape(video)}" aria-label="${escape(title)}" preload="metadata" muted controls playsinline></video>`
        : `<img src="/media/${escape(image || 'project-placeholder.svg')}" alt="${image ? escape(title) : ''}">`;
    return `<article class="project-card" id="${escape(id)}">
    <div class="project-thumbnail">${thumbnail}</div>
    <div class="project-info">
      <h3>${escape(title)}</h3>
      ${description}
      ${technologies.length ? `<ul class="chips">
        ${technologies.map(tag => `<li>${escape(String(tag))}</li>`).join('\n        ')}
      </ul>` : ''}
    </div>
  </article>`;
}

// Footer links normally use the card title and jump to its ID. A project can
// override either default in YAML, as this-site.md does for the home page link.
function renderLink({ id, title, footerTitle = title, footerHref = '#' + id }) {
    return `<a href="${escape(footerHref)}">${escape(footerTitle)}</a>`;
}

export function renderProjects(html) {
    // Unlisted projects appear last, in filename order.
    const order = readFileSync(resolve(projectsDir, 'order.txt'), 'utf8').trim().split(/\s+/);
    const rank = file => {
        const index = order.indexOf(file);
        return index === -1 ? order.length : index;
    };
    const projects = readdirSync(projectsDir)
        .filter(file => file.endsWith('.md'))
        .sort((a, b) => rank(a) - rank(b))
        .map(loadProject)
        .filter(Boolean);
    // Render the same sorted list twice to keep cards and footer links in sync.
    return html
        .replace('<!-- PROJECT_CARDS -->', () => projects.map(renderCard).join('\n  '))
        .replace('<!-- PROJECT_LINKS -->', () => projects.map(renderLink).join('\n          '));
}
