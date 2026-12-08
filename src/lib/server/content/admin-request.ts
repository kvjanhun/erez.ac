import type { ContactMessage, SiteContent } from '$lib/schemas/content';
import { getContentStore, getFreshSiteContent } from './repository';

interface RequestCache {
	site?: Promise<SiteContent>;
	messages?: Promise<ContactMessage[]>;
}

const requestCaches = new WeakMap<App.Locals, RequestCache>();

function getCache(locals: App.Locals): RequestCache {
	let entry = requestCaches.get(locals);
	if (!entry) {
		entry = {};
		requestCaches.set(locals, entry);
	}
	return entry;
}

/** Coalesces fresh site reads between /admin/(studio) layout and child page loads within one request. */
export function getAdminRequestSite(locals: App.Locals): Promise<SiteContent> {
	const cache = getCache(locals);
	if (!cache.site) {
		cache.site = getFreshSiteContent();
	}
	return cache.site;
}

/** Coalesces inbox reads between /admin/(studio) layout and /admin/messages within one request. */
export function getAdminRequestMessages(locals: App.Locals): Promise<ContactMessage[]> {
	const cache = getCache(locals);
	if (!cache.messages) {
		cache.messages = getContentStore().getMessages();
	}
	return cache.messages;
}
