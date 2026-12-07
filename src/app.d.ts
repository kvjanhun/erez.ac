/// <reference types="unplugin-icons/types/svelte" />
import type { AdminSession } from '$lib/server/auth/session';

declare global {
	namespace App {
		interface Locals {
			admin: AdminSession | null;
		}
		namespace Superforms {
			type Message = {
				ok?: boolean;
				saved?: string;
				error?: string;
				updatedAt?: string;
			};
		}
	}
}
