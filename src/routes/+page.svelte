<script lang="ts">
	import Button from '$lib/components/Button.svelte';
	import Viewport from '$lib/components/Viewport.svelte';
	import { manager } from '$lib/index.svelte.js';
	import FileInfo from '$lib/components/FileInfo.svelte';
	import { viewport } from '$lib/viewport.svelte';
	import ContextMenu from '$lib/components/ContextMenu.svelte';

	let tempoValue = $state('');

	manager.tempo.subscribe(tempo => {
		tempoValue = tempo?.toFixed(2) ?? '';
	});

	function tempoKeyDown(e: KeyboardEvent) {
		if (e.key === 'Return' || e.key === 'Enter') {
			e.preventDefault();
			(<HTMLInputElement> e.target!).blur();
			tempoApply();
		}
	}

	function tempoApply() {
		if (!tempoValue)
			return viewport!.setTempo();
		let p = parseFloat(tempoValue);
		if (p < 1) p = 1;
		if (p > 120) p /= (2 ** Math.floor(Math.log2(p / 120)));
		tempoValue = p.toFixed(2);
		viewport!.setTempo(p);
	}

</script>

<main class="flex flex-col text-sm">
	<div class="flex gap-4 p-2 bg-neutral-700 justify-between items-center">
		<div class="flex gap-2">
			<Button onclick={() => manager.askLoad()}>Load &uparrow;</Button>
			<Button onclick={() => manager.askSave()}>Save &downarrow;</Button>
		</div>
		<div class="flex items-center gap-2">
			<span>Tempo</span>
			<input bind:value={tempoValue} placeholder="Unset" onblur={tempoApply} onkeydown={tempoKeyDown} class="
				p-1 rounded-none bg-neutral-700
				border-0 outline-0 border-b-1 border-neutral-900
				text-neutral-400
				focus:border-b-orange-500
				focus:bg-neutral-600
				focus:text-neutral-100
				" type="number" />
		</div>
	</div>

	<div id="sidebar">

	</div>
	<div id="primary">
		<Viewport></Viewport>
		<FileInfo></FileInfo>
	</div>
	<ContextMenu></ContextMenu>
</main>

