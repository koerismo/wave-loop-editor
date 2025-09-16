<script lang="ts">
	import type { ContextMenuItem } from '$lib/common.js';
	let { value, type, action, onEnter, placeholder='' }: ContextMenuItem & { onEnter: () => void, placeholder?: string } = $props();
	let self: HTMLInputElement; 

	function onKeyDown(e: KeyboardEvent) {
		if (e.key === ' ') {
			e.stopPropagation();
		}
		if (e.key === 'Enter' || e.key === 'Return') {
			e.preventDefault();
			onSubmit();
			onEnter();
		}
	}

	function onSubmit() {
		action(self!.value);
	}
</script>

<div>
<input type="text" class="bg-neutral-900 hover:bg-neutral-700 p-1 focus:outline-1 outline-orange-400 focus:bg-neutral-700" {placeholder} bind:this={self} {value} onblur={onSubmit} onkeydown={onKeyDown} />
</div>

<style lang="scss">
	input {
		padding: 0.3rem 0.5rem;
		font-size: 0.9em;
	}
</style>