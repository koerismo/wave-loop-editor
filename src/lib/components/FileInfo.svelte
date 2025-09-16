<script lang="ts">
	import { tagToString, Wave } from 'wave-js';
	let wave: Wave | undefined;
</script>

<div>
	{#if wave}
	<ul>
		{#each wave.chunks as chunk}
		<li>{tagToString(chunk.tag)}</li>
		{/each}
	</ul>
	{/if}
</div>