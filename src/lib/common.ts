export interface ContextMenuItem {
	type?: 'string' | 'int' | 'float' | 'boolean';
	value?: string | number | boolean;
	action: (arg?: any) => void;
}

export interface ContextMenu {
	name: string;
	x: number;
	y: number;
	fields: Record<string, ContextMenuItem>;
}

export function clamp(x: number, a: number, b: number) {
	return x <= a ? a : x >= b ? b : x;
}

export function bitsMaxValue(bits: number): number {
	switch (bits) {
		case 16: return 0x8000;
		case 32: return 0x80000000;
		default: return 0xff;
	}
}
