<script lang="ts">
	let { value = $bindable(), placeholder, oninput, onkeydown }: { value?: string, placeholder?: string, oninput?: (e: any) => void, onkeydown?: (e: KeyboardEvent) => void } = $props();
</script>

<input bind:value={value} {placeholder}  {oninput} {onkeydown} class="
	p-1 rounded-none bg-neutral-700
	border-0 outline-0 border-b-1 border-neutral-900
	text-neutral-400
	focus:border-b-orange-500
	focus:bg-neutral-600
	focus:text-neutral-100
	" type="number" />
