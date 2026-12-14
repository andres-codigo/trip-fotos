import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'path'
import fs from 'fs'
import os from 'os'
import { configDefaults } from 'vitest/config'

import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const NODE_TESTS = 'src/**/!(use*).test.js'

const getHttpsConfig = () => {
	const keyPath = './certs/localhost.key'
	const certPath = './certs/localhost.crt'
	if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
		return {
			key: fs.readFileSync(keyPath),
			cert: fs.readFileSync(certPath),
		}
	}
	return undefined
}

// Checks if Cypress is running to conditionally set HTTPS config
// If Cypress is not running, it will use the HTTPS configuration if available, otherwise it will fall back to HTTP.
const isCypress = !!process.env.CYPRESS
const httpsConfig = !isCypress ? getHttpsConfig() : undefined

const vendorChunks = {
	react: ['react', 'react-dom'],
	redux: ['redux', '@reduxjs/toolkit', 'react-redux', 'redux-persist'],
	router: ['react-router-dom', 'react-router'],
	firebase: ['firebase', '@firebase'],
	analytics: ['@vercel/analytics'],
	speedInsights: ['@vercel/speed-insights'],
}

// The database origin differs per environment, so its preconnect comes from the env rather than index.html; crossorigin because fetch sends no credentials
const preconnectDatabase = () => {
	let databaseUrl
	return {
		name: 'preconnect-database',
		configResolved: (config) => {
			databaseUrl = config.env.VITE_BACKEND_BASE_URL
		},
		transformIndexHtml: () =>
			URL.canParse(databaseUrl)
				? [
						{
							tag: 'link',
							attrs: {
								rel: 'preconnect',
								href: new URL(databaseUrl).origin,
								crossorigin: true,
							},
							injectTo: 'head',
						},
					]
				: [],
	}
}

export default defineConfig({
	server: {
		host: true,
		port: 3000,
		open: process.env.VITE_OPEN === 'true',
		https: httpsConfig,
	},
	preview: {
		host: true,
		port: 3001,
		// The E2E runner serves its build here, headless
		open: !isCypress,
		https: httpsConfig,
	},
	plugins: [react(), tailwindcss(), preconnectDatabase()],
	resolve: {
		alias: {
			'@': resolve(__dirname, 'src'),
		},
		extensions: ['.js', '.jsx', '.json', '.mjs', '.svg'],
	},
	build: {
		sourcemap: false,
		rollupOptions: {
			output: {
				// Vite 8's default bundler (Rolldown) only supports the
				// function form of manualChunks, not the object-map shorthand.
				manualChunks(id) {
					if (!id.includes('node_modules')) return
					// Imported on demand by the upload and delete thunks, so kept out of the first-load firebase chunk
					if (/node_modules\/@?firebase\/storage\//.test(id)) return

					for (const [chunk, packages] of Object.entries(
						vendorChunks,
					)) {
						if (
							packages.some((pkg) =>
								id.includes(`node_modules/${pkg}/`),
							)
						) {
							return chunk
						}
					}
				},
			},
		},
	},
	test: {
		globals: true,
		// Tests never start App Check, whatever .env holds
		env: { VITE_APP_CHECK_SITE_KEY: '' },
		// Setting up jsdom costs about 2s a file, so tests that need no DOM (any .test.js but a hook's use*.test.js) run in node
		projects: [
			{
				extends: true,
				test: {
					name: 'dom',
					environment: 'jsdom',
					exclude: [...configDefaults.exclude, NODE_TESTS],
					setupFiles: [
						'./src/testUtils/vitest/jsdomPolyfills.js',
						'./src/testUtils/vitest/testingLibrarySetup.js',
						'./src/testUtils/vitest/failOnConsole.js',
					],
				},
			},
			{
				extends: true,
				test: {
					name: 'node',
					environment: 'node',
					include: [NODE_TESTS],
					setupFiles: ['./src/testUtils/vitest/failOnConsole.js'],
				},
			},
		],
		// Performance optimisations - uses worker threads for parallel test execution
		// 2 in CI; locally half the cores, at most 4, as /verify runs Vitest beside the build, ESLint and knip and more workers ran the container out of memory
		pool: 'threads',
		maxWorkers: process.env.CI
			? 2
			: Math.min(4, Math.max(1, Math.ceil(os.cpus().length / 2))),
		// Optimises file watching - ignores coverage reports, dependencies, and E2E tests
		// Faster file watching and change detection
		watch: {
			ignored: ['**/coverage/**', '**/node_modules/**', '**/cypress/**'],
		},
		// Improves test isolation - automatically clears and restores mocks between tests
		clearMocks: true,
		restoreMocks: true,
		testTimeout: 10000,
		hookTimeout: 10000,
		coverage: {
			provider: 'v8',
			reportsDirectory: './coverage',
			reporter: ['text', 'html'],
			thresholds: {
				global: {
					branches: 75,
					functions: 80,
					lines: 80,
					statements: 80,
				},
			},
			exclude: [
				'node_modules/**',
				'dist/**',
				'cypress/**',
				'**/*.config.*',
				'**/*.cy.jsx',
				'**/index.jsx',
				'**/LoadingFallback.jsx',
				'**/testUtils/**',
				// Exclude Cypress test helpers from coverage
				'**/constants/**',
				'**/__tests__/**/test-utilities/**',
			],
		},
	},
})
