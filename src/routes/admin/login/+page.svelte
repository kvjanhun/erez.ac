<script lang="ts">
import ShieldCheckIcon from '~icons/hugeicons/security-check';
import type { PageData } from './$types';

const { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>Admin Sign In — erez.ac</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<main class="login-wrap">
	<section class="login-card">
		<div class="login-head">
			<ShieldCheckIcon width={20} height={20} aria-hidden="true" />
			<span>erez.ac / admin</span>
		</div>

		<h1>Sign in to Admin Studio</h1>
		<p class="sub">Restricted to the single allowlisted administrator Google account.</p>

		{#if data.errorMessage}
			<p class="err" role="alert">{data.errorMessage}</p>
		{/if}

		<div class="actions">
			{#if data.oauthReady}
				<a href="/admin/auth/google" class="btn-solid full">Continue with Google</a>
			{:else}
				<p class="hint">
					Configure <code>GOOGLE_OAUTH_CLIENT_ID</code> and <code>GOOGLE_OAUTH_CLIENT_SECRET</code> to
					enable Google sign-in.
				</p>
			{/if}

			{#if data.devBypassEnabled}
				<form method="POST" action="?/devLogin">
					<button type="submit" class="btn-ghost full">Local Dev Sign-In (Bypass)</button>
				</form>
			{/if}
		</div>

		<a href="/" class="back-link">← Back to erez.ac</a>
	</section>
</main>

<style>
	.login-wrap {
		min-block-size: 100dvh;
		display: grid;
		place-items: center;
		padding: 1.5rem;
	}

	.login-card {
		inline-size: min(26rem, 100%);
		background: var(--surface);
		border: 1px solid var(--border-strong);
		border-radius: 12px;
		padding: 2rem;
		display: grid;
		gap: 1.15rem;
	}

	.login-head {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		font-family: var(--font-mono);
		font-size: 0.78rem;
		color: var(--accent-on-surface);
	}

	h1 {
		font-family: var(--font-head);
		font-size: 1.4rem;
		font-weight: 500;
		letter-spacing: -0.02em;
	}

	.sub {
		color: var(--ink-muted);
		font-size: 0.92rem;
	}

	.err {
		padding: 0.65rem 0.85rem;
		border: 1px solid var(--status-err);
		border-radius: 8px;
		font-size: 0.88rem;
	}

	.hint {
		font-size: 0.84rem;
		color: var(--ink-muted);
		background: var(--tint);
		padding: 0.75rem;
		border-radius: 8px;
	}

	.actions {
		display: grid;
		gap: 0.65rem;
	}

	.full {
		inline-size: 100%;
		box-sizing: border-box;
	}

	.back-link {
		font-family: var(--font-mono);
		font-size: 0.76rem;
		color: var(--ink-muted);
		text-decoration: none;
	}
	.back-link:hover {
		color: var(--ink);
	}
</style>
