<script lang="ts">
import '@fontsource-variable/sora';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/jetbrains-mono';
import '$lib/styles/tokens.css';
import '$lib/styles/base.css';
import type { Snippet } from 'svelte';

const { children }: { children: Snippet } = $props();
</script>

{@render children()}
