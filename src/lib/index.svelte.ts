import { writable, type Writable } from 'svelte/store';
import { Wave } from 'wave-js';
import type { ContextMenu } from '$lib/common.js';

class Manager {
	wave: Writable<Wave | undefined> = writable();
	tempo: Writable<number | undefined> = writable();
	contextMenu: Writable<ContextMenu> = writable();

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

	}

	async loadWave(file: File) {
		const buffer = await file.arrayBuffer();
		const wave = Wave.decode(buffer);
		this.wave.set(wave);
	}

	async saveWave(): Promise<File> {
		throw 'not implemented!';
	}
}

export const manager = new Manager();
