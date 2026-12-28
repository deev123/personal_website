import { defineConfig } from 'vite';
import { dirname } from 'node:path';
import { projectsDir, renderProjects } from './build/projects.js';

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
        configureServer(server) {
            server.watcher.on('all', (event, file) => {
                if (dirname(file) === projectsDir && (file.endsWith('.md') || file.endsWith('order.txt'))) {
                    server.ws.send({ type: 'full-reload' });
                }
            });
        }
    }]
});
