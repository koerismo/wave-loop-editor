import { writable, type Writable } from 'svelte/store';
import { Wave } from 'wave-js';
import type { ContextMenu } from '$lib/common.js';
import { viewport } from './viewport.svelte';

class Manager {
	// wave: Writable<Wave | undefined> = writable();
	tempo: Writable<number | undefined> = writable();
	contextMenu: Writable<ContextMenu> = writable();
	filename: string | undefined;

	e_input: HTMLInputElement = document.createElement('input');

	constructor() {
		this.e_input.type = 'file';
		this.e_input.accept = '.wav';
	}
	
	askLoad() {
		this.e_input.oninput = () => {
			const files = this.e_input.files!;
			if (files.length === 0) return;
			this.loadWave(files[0]);
		}
		this.e_input.click();
	}
	
	askSave() {
		const file = this.saveWave();
		if (!file) return;
		const a = document.createElement('a');
		a.download = this.filename!;
		a.href = URL.createObjectURL(file);
		a.oncancel = () => console.log('cancelled!');
		a.onabort = () => console.log('aborted!');
		a.click();
		a.remove();
	}
	
	async loadWave(file: File) {
		const buffer = await file.arrayBuffer();
		const wave = Wave.decode(buffer);
		this.filename = file.name;
		viewport!.updateFile(wave);
		// this.wave.set(wave);
	}

	saveWave(): File | null {
		const success = viewport!.writeMarkersToFile();
		if (!success) return null;
		const buffer = viewport!.file!.encode();
		return new File([buffer], this.filename!, { endings: 'native', type: 'audio/wav' })
	}
}

export const manager = new Manager();
