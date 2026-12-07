declare module 'virtual:open-source-license-texts' {
	export type LicenseId = 'OFL-1.1' | 'MIT' | 'ISC' | 'Apache-2.0';
	export const LICENSE_TEXTS: Record<LicenseId, string>;
}
