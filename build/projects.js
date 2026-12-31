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

// Project detail files are authored locally and may include raw HTML.
const detailMarkdown = new MarkdownIt({ html: true });
detailMarkdown.renderer.rules.strong_open = markdown.renderer.rules.strong_open;
detailMarkdown.renderer.rules.strong_close = markdown.renderer.rules.strong_close;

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
    const image = availableMedia(project.image);
    const video = availableMedia(project.video);
    const [summary, ...details] = body.split(/^<!-- more -->\s*$/m);
    const description = markdown.render(summary);
    const detailSource = details.join('\n');
    const detail = detailMarkdown.render(detailSource);
    if (!title && !description && !image && !video) return null;

    const slug = file.slice(0, -3);
    return {
        id: text(project.id) || `card-${slug}`,
        title: title || slug.replace(/[-_]+/g, ' '),
        slug, image, video, description, detail, hasDetail: details.length > 0,
        moreLabel: text(project.moreLabel) || 'Read more',
        technologies: Array.isArray(project.technologies) ? project.technologies : [],
        footerTitle: text(project.footerTitle) || undefined,
        footerHref: text(project.footerHref) || undefined
    };
}

// Escape plain text from YAML so characters like < and & display literally.
// The description is already HTML, so insert it directly to preserve links and spans.
function renderCard({ id, slug, title, image, video, description, technologies, hasDetail, moreLabel }) {
    const thumbnail = image || !video
        ? `<img src="/media/${escape(image || 'project-placeholder.svg')}" alt="${image ? escape(title) : ''}">`
        : `<video src="/media/${escape(video)}" aria-label="${escape(title)}" preload="metadata" muted controls playsinline></video>`;
    return `<article class="project-card" id="${escape(id)}">
    <div class="project-thumbnail">${thumbnail}</div>
    <div class="project-info">
      <h3>${escape(title)}</h3>
      ${description}
      ${hasDetail ? `<a class="project-more" href="/project/${escape(slug)}/" aria-label="${escape(moreLabel)}: ${escape(title)}">${escape(moreLabel)} →</a>` : ''}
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

export function loadProjects() {
    // Unlisted projects appear last, in filename order.
    const order = readFileSync(resolve(projectsDir, 'order.txt'), 'utf8').trim().split(/\s+/);
    const rank = file => {
        const index = order.indexOf(file);
        return index === -1 ? order.length : index;
    };
    return readdirSync(projectsDir)
        .filter(file => file.endsWith('.md'))
        .sort((a, b) => rank(a) - rank(b))
        .map(loadProject)
        .filter(Boolean);
}

export function renderProjects(html) {
    const projects = loadProjects();
    return html
        .replace('<!-- PROJECT_CARDS -->', () => projects.map(renderCard).join('\n  '))
        .replace('<!-- PROJECT_LINKS -->', () => projects.map(renderLink).join('\n          '));
}

// Detail pages are static HTML, and work without browser JavaScript.
export function renderDetail(project, css = '/styles.css') {
    const { id, title, detail, technologies } = project;
    const cardHref = `/#${encodeURIComponent(id)}`;
    return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)} | David Cain</title><link rel="stylesheet" href="${escape(css)}"></head>
<body><header class="detail-header"><div class="wrap"><a class="name" href="/">David Cain</a><a href="/#projects">All projects</a></div></header>
<main class="wrap project-detail"><a href="${escape(cardHref)}">← Back to projects</a><h1>${escape(title)}</h1>
${technologies.length ? `<ul class="chips">${technologies.map(tag => `<li>${escape(String(tag))}</li>`).join('')}</ul>` : ''}
<div class="detail-copy">${detail}</div></main>
<footer><div class="wrap"><a href="${escape(cardHref)}">← Back to projects</a></div></footer></body></html>`;
}
