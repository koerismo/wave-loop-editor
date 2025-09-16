<script lang="ts">
	import { manager } from '$lib/index.svelte.js';
	import { initViewport, viewport } from '$lib/viewport.svelte.js';
	import { onMount } from 'svelte';

	let self: HTMLDivElement;
	onMount(() => {
		initViewport(self);
	});
</script>

<div bind:this={self} id="viewport-container">
</div>

<style>
	div {
		box-sizing: border-box;
		width: 100vw;
		overflow: hidden;
	}
</style>