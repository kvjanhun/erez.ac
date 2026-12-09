const LABEL_OVERRIDES: Record<string, string> = {
	amazonwebservices: 'AWS',
	angular: 'Angular',
	apachekafka: 'Apache Kafka',
	azure: 'Azure',
	bash: 'Bash',
	biome: 'Biome',
	bun: 'Bun',
	cplusplus: 'C++',
	csharp: 'C#',
	css3: 'CSS3',
	deno: 'Deno',
	docker: 'Docker',
	express: 'Express',
	fastapi: 'FastAPI',
	figma: 'Figma',
	firebase: 'Firebase',
	flask: 'Flask',
	git: 'Git',
	github: 'GitHub',
	githubactions: 'GitHub Actions',
	go: 'Go',
	googlecloud: 'Google Cloud',
	graphql: 'GraphQL',
	html5: 'HTML5',
	java: 'Java',
	javascript: 'JavaScript',
	kubernetes: 'Kubernetes',
	linux: 'Linux',
	mongodb: 'MongoDB',
	mysql: 'MySQL',
	nextjs: 'Next.js',
	nginx: 'NGINX',
	nodejs: 'Node.js',
	npm: 'npm',
	nuxt: 'Nuxt',
	openai: 'OpenAI',
	playwright: 'Playwright',
	pnpm: 'pnpm',
	postgresql: 'PostgreSQL',
	python: 'Python',
	react: 'React',
	redis: 'Redis',
	rust: 'Rust',
	sqlite: 'SQLite',
	svelte: 'Svelte',
	tailwindcss: 'Tailwind CSS',
	terraform: 'Terraform',
	typescript: 'TypeScript',
	vitejs: 'Vite',
	vitest: 'Vitest',
	vuejs: 'Vue.js',
	webassembly: 'WebAssembly'
};

/** Human-readable default name for an Iconify key (editors can still rename it). */
export function techLabel(key: string): string {
	const bare = key.replace(/^(?:logos|simple-icons|devicon):/, '').replace(/-icon$/, '');
	const compact = bare.replace(/-/g, '');
	if (LABEL_OVERRIDES[compact]) return LABEL_OVERRIDES[compact];
	return bare
		.split('-')
		.filter(Boolean)
		.map((part) => part.charAt(0).toUpperCase() + part.slice(1))
		.join(' ');
}
