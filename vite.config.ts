import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
	plugins: [sveltekit()],
	test: {
		include: ['tests/**/*.{test,spec}.{js,ts}'],
		environment: 'jsdom',
		globals: true,
		alias: {
			'$lib': path.resolve('./src/lib'),
			'$stores': path.resolve('./src/lib/stores'),
			'$components': path.resolve('./src/lib/components'),
			'$services': path.resolve('./src/lib/services'),
			'$converters': path.resolve('./src/lib/converters'),
			'$utils': path.resolve('./src/lib/utils'),
			'$types': path.resolve('./src/lib/types'),
		},
		setupFiles: ['tests/setup.ts'],
	},
	build: {
		target: 'es2022'
	},
	optimizeDeps: {
		exclude: ['echarts']
	}
});
