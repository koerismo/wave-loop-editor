import { Bounds, Geometry, NineSliceGeometry, NineSliceSprite, type NineSliceGeometryOptions } from "pixi.js";

export class UV2x_NineSliceGeometry extends NineSliceGeometry {
	protected _bounds: Bounds = new Bounds(0, 0, 0, 0);

	constructor(options?: NineSliceGeometryOptions) {
		super(options);
		const buffer_UV2 = new Float32Array(this.uvs.length);
		this.addAttribute('aUV2', { buffer: buffer_UV2, format: 'float32x2', stride: 8, offset: 0 });
		this.updateUvs();
	}

	get uvs2(): Float32Array {
		return this.attributes.aUV2.buffer.data as Float32Array;
	}

	public update(options: NineSliceGeometryOptions): void {
		super.update(options);
		this._bounds.set(0, 0, this.width, this.height);
	}

	public updatePositions(): void {
		super.updatePositions();
	}

	public updateUvs(): void {
		if (!this.attributes.aUV2) return;
		super.updateUvs();
		const uvs = this.attributes.aUV2.buffer.data;

		// Referenced from
		// https://github.com/pixijs/pixijs/blob/dev/src/scene/sprite-nine-slice/NineSliceGeometry.ts#L151

		// Creates second UV channel which is used for stretching
		// an image across the entire rounded rect

		uvs[0] = uvs[8] = uvs[16] = uvs[24] = 0;
		uvs[1] = uvs[3] = uvs[5] = uvs[7] = 0;

		uvs[6] = uvs[14] = uvs[22] = uvs[30] = 1;
		uvs[25] = uvs[27] = uvs[29] = uvs[31] = 1;

		// Typescript has forced my hand. long live "protected"
		// Inverse dimension w/h
		const _idw = 1.0 / (<any>this).width;
		const _idh = 1.0 / (<any>this).height;

		uvs[2] = uvs[10] = uvs[18] = uvs[26] = _idw * this._leftWidth;
		uvs[9] = uvs[11] = uvs[13] = uvs[15] = _idh * this._topHeight;

		uvs[4] = uvs[12] = uvs[20] = uvs[28] = 1 - (_idw * this._leftWidth);
		uvs[17] = uvs[19] = uvs[21] = uvs[23] = 1 - (_idh * this._topHeight);

		this.getBuffer('aUV2').update();
	}
}
