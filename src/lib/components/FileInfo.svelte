<script lang="ts">
	import { manager } from '$lib/index.svelte.js';
	import { tagToString } from 'wave-js';
</script>

<div>
	{#if manager.wave}
	<ul>
		{#each manager.wave.chunks as chunk}
		<li>{tagToString(chunk.tag)}</li>
		{/each}
	</ul>
	{/if}
</div>