<script lang="ts">
	let { children, onclick=undefined } = $props();
</script>

<button {onclick} class="
	p-1 px-2 bg-neutral-700 border-1 border-neutral-900
	hover:bg-neutral-600
">{@render children()}</button>