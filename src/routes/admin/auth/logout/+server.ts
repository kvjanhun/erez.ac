import { clearAdminSessionCookie } from '$lib/server/auth/session';
import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = ({ cookies }) => {
	clearAdminSessionCookie(cookies);
	throw redirect(303, '/admin/login');
};
