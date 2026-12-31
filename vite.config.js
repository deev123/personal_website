import { defineConfig } from 'vite';
import { dirname, resolve, posix } from 'node:path';
import { readFileSync, readdirSync } from 'node:fs';
import { projectsDir, renderProjects, loadProjects, renderDetail } from './build/projects.js';

export default defineConfig({
    plugins: [{
        name: 'portfolio-projects',
        // Vite calls this hook when serving index.html in development and when
        // building dist/index.html. The source index.html keeps its placeholders.
        transformIndexHtml: {
            // Run early so Vite can find the generated media tags, copy the files
            // into dist/assets and rewrite their URLs during the production build.
            order: 'pre',
            handler: renderProjects
        },
        // Development only. We read Markdown directly from disk, so tell Vite to
        // reload the page when a project is added, edited or deleted. The next
        // request runs transformIndexHtml again with the updated files.
        generateBundle(_, bundle) {
            const css = Object.values(bundle).find(file => file.type === 'asset' && file.fileName.endsWith('.css'));
            const projects = loadProjects().filter(project => project.hasDetail);
            // Raw HTML can reference any media file, so preserve their paths.
            const copyMedia = (directory = '') => {
                for (const entry of readdirSync(resolve('media', directory), { withFileTypes: true })) {
                    const name = posix.join(directory, entry.name);
                    if (entry.isDirectory()) copyMedia(name);
                    else if (entry.isFile()) this.emitFile({
                        type: 'asset', fileName: `media/${name}`, source: readFileSync(resolve('media', name))
                    });
                }
            };
            copyMedia();
            for (const project of projects) {
                this.emitFile({ type: 'asset', fileName: `project/${project.slug}/index.html`,
                    source: renderDetail(project, '/' + css.fileName) });
            }
        },
        configureServer(server) {
            server.middlewares.use((req, res, next) => {
                const match = req.url.split('?')[0].match(/^\/project\/([^/]+)\/?$/);
                if (!match) return next();
                const project = loadProjects().find(item => item.slug === match[1] && item.hasDetail);
                if (!project) return next();
                res.setHeader('Content-Type', 'text/html; charset=utf-8');
                res.end(renderDetail(project));
            });
            server.watcher.on('all', (event, file) => {
                if (dirname(file) === projectsDir && (file.endsWith('.md') || file.endsWith('order.txt'))) {
                    server.ws.send({ type: 'full-reload' });
                }
            });
        }
    }]
});
