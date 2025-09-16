<script lang="ts">
	import type { ContextMenu } from '$lib/common.js';
	import { manager } from '$lib/index.svelte';
	import { onMount } from 'svelte';
	import ContextMenuString from './ContextMenuString.svelte';
	
	let menu: ContextMenu | undefined = $state();

	function hideMenu() {
		menu = undefined;
	}

	manager.contextMenu.subscribe(ctxMenu => {
		menu = ctxMenu;
	});

	function menuClick(event: MouseEvent) {
		event.stopPropagation();
	}

	onMount(() => {
		document.addEventListener('mousedown', event => {
			hideMenu();
		});
		document.addEventListener('wheel', event => {
			hideMenu();
		});
	});

</script>

{#if menu}
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div id="context-menu"
	style:left={menu.x + 'px'}
	style:top={menu.y + 'px'}
	class="flex flex-col bg-neutral-800 border border-neutral-500 text-neutral-400 text-xs"
	onmousedown={menuClick}>
	<div id="context-menu-header" class="flex justify-between gap-2 bg-neutral-900">
		<button class="hover:text-neutral-50 font-bold pe-2" onclick={hideMenu}>&cross;</button>
		<span>{menu.name}</span>
	</div>
{#each Object.entries(menu.fields) as [key, value], idx}
{#if !value.type}
		<button class="hover:text-neutral-50" onclick={() => { hideMenu(); value.action() }}>{key}</button>
	{:else if value.type === 'string'}
		<ContextMenuString {...value} onEnter={hideMenu} placeholder={key}></ContextMenuString>
	{:else}
		<span>NOIMP</span>
	{/if}
{/each}
</div>
{/if}

<style lang="scss">
	div#context-menu {
		position: fixed;

		& > button {
			padding: 0.3rem 0.5rem;
			text-align: left;
		}

		& > div#context-menu-header {
			padding: 0.1rem 0.5rem;
			font-size: 0.9em;
		}

		button {
			cursor: pointer;
		}
	}
</style>