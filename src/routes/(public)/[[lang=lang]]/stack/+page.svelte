<script lang="ts">
import { UI_COPY, pickLocale } from '$lib/i18n/ui';
import type { StackGroup } from '$lib/schemas/content';
import MonitorIcon from '~icons/hugeicons/computer';
import DatabaseIcon from '~icons/hugeicons/database-02';
import ShieldIcon from '~icons/hugeicons/security-check';
import ServerIcon from '~icons/hugeicons/server-stack-02';
import type { PageData } from './$types';

const { data }: { data: PageData } = $props();
const copy = $derived(UI_COPY[data.locale]);
const groups = $derived(data.content.stack);

function resolveGroupIcon(name: StackGroup['icon']) {
	switch (name) {
		case 'server':
			return ServerIcon;
		case 'database':
			return DatabaseIcon;
		case 'shield':
			return ShieldIcon;
		default:
			return MonitorIcon;
	}
}
</script>

<section class="stage-stack" aria-labelledby="stack-heading">
	<h1 id="stack-heading" class="stage-h2">{copy.stack.heading}</h1>

	<div class="stage-card stage-card-flush stack-ledger">
		{#each groups as group (group.id)}
			{@const Icon = resolveGroupIcon(group.icon)}
			<div class="stack-group">
				<h2 class="stack-cat">
					<span class="cat-icon" aria-hidden="true">
						<Icon width={16} height={16} />
					</span>
					<span>{pickLocale(group.category, data.locale)}</span>
				</h2>

				<ul class="stack-entries" role="list">
					{#each group.entries as entry (entry.name)}
						<li class="stack-entry">
							<div class="stack-entry-head">
								<h3>{entry.name}</h3>
								<span>{entry.tag}</span>
							</div>
							<p>{pickLocale(entry.note, data.locale)}</p>
						</li>
					{/each}
				</ul>
			</div>
		{/each}
	</div>
</section>

<style>
	.stack-group {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.75rem 1.75rem;
		padding: var(--card-pad);
	}

	.stack-group + .stack-group {
		border-block-start: 1px solid var(--border);
	}

	@media (min-width: 44rem) {
		.stack-group {
			grid-template-columns: 11.5rem minmax(0, 1fr);
			align-items: start;
		}
	}

	.stack-cat {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		font-family: var(--font-mono);
		font-size: 0.74rem;
		font-weight: 400;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--ink-muted);
	}

	.cat-icon {
		color: var(--accent-on-surface);
	}

	.stack-entries {
		display: grid;
		gap: 0.95rem;
	}

	.stack-entry {
		display: grid;
		gap: 0.2rem;
	}

	.stack-entry-head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 1rem;
	}

	.stack-entry-head h3 {
		font-family: var(--font-head);
		font-weight: 500;
		font-size: 1rem;
		letter-spacing: -0.015em;
	}

	.stack-entry-head span {
		font-family: var(--font-mono);
		font-size: 0.7rem;
		color: var(--ink-muted);
	}

	.stack-entry p {
		font-size: 0.9rem;
		color: var(--ink-muted);
	}
</style>
