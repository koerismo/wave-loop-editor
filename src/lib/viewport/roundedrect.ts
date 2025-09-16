import { Bounds, Matrix, MeshGeometry, Point } from 'pixi.js';

export class RoundedRectGeometry extends MeshGeometry {
	protected _rect_bounds: Bounds;

	constructor(
		width: number, height: number,
		protected readonly radius: number,
		protected readonly bevelVertCount: number=0
	) {
		const vertCount = 8 + bevelVertCount * 4;
		const vertsPerEdge = 2 + bevelVertCount;

		const edgeAndCurve = (x1: number, y1: number, x2: number, y2: number, buffer: Float32Array, idx: number) => {
			buffer[idx] = x1;   // Straight line start
			buffer[idx+1] = y1; //
			buffer[idx+2] = x2; // Straight line end
			buffer[idx+3] = y2; //

			const vecForward = new Point(x2 - x1, y2 - y1);
			vecForward.normalize(vecForward);
			vecForward.multiplyScalar(radius, vecForward);
			const vecRight = new Point(vecForward.y, -vecForward.x);

			// Transforms the cos/sin position to match up with the rect.
			const cornerTransform = new Matrix(
				vecForward.x, vecForward.y,
				vecRight.x,   vecRight.y,
				x2 - vecRight.x, // Inset pivot point into the square so that the arc lines up
				y2 - vecRight.y);

			const vtx = new Point(0, 0);

			for (let i=0, v=4; i<bevelVertCount; i++, v+=2) {
				const ang = (1.0 - (i + 1) / (bevelVertCount + 1)) * (Math.PI * 0.5);
				vtx.set(Math.cos(ang), Math.sin(ang));
				cornerTransform.apply(vtx, vtx);
				buffer[idx + v]   = vtx.x;
				buffer[idx + v+1] = vtx.y;
			}
		}

		const positions = new Float32Array(vertCount * 2);
		const uvs = new Float32Array(vertCount * 2);

		edgeAndCurve(radius, 0,					width - radius, 0,			positions, 0);					// Top edge, top-right corner
		edgeAndCurve(width, radius, 			width, height - radius,		positions, vertsPerEdge * 2);	// Right edge, bottom-right corner
		edgeAndCurve(width - radius, height, 	radius, height,				positions, vertsPerEdge * 4);	// Bottom edge, bottom-left coerner
		edgeAndCurve(0, height - radius, 		0, radius,					positions, vertsPerEdge * 6);	// Left edge, top-left corner

		for (let i=0, idx=0; i<vertCount; i++, idx+=2) {
			uvs[idx] = positions[idx] / width;
			uvs[idx+1] = positions[idx+1] / height;
		}

		const indices = new Uint32Array(vertCount);
		const begin_top_left_bl = vertsPerEdge * 3 + 1;
		const begin_bottom_left_tl = vertsPerEdge * 3;

		indices[0] = begin_top_left_bl;
		indices[1] = begin_bottom_left_tl;
		for (let line=1, i=2; i<vertCount-1; line++, i+=2) {
			const idx_top = begin_top_left_bl + line;
			const idx_bottom = begin_bottom_left_tl - line;
			indices[i]   = idx_top % vertCount;
			indices[i+1] = idx_bottom;
		}

		super({
			positions,
			uvs,
			indices,
			topology: 'triangle-strip'
		});

		this._rect_bounds = new Bounds(0, 0, width, height);
	}

	get width(): number { return this._rect_bounds.width; }
	set width(width: number) {
		this._rect_bounds.width = width;
		this.recalculateMesh();
	}
	
	get height(): number { return this._rect_bounds.height; }
	set height(height: number) {
		this._rect_bounds.height = height;
		this.recalculateMesh();
	}

	get bounds(): Bounds {
		return this._rect_bounds;
	}

	recalculateMesh() {
		const verts = this.positions;

		const edgeVertCount = 2 + this.bevelVertCount;
		const c1_end = edgeVertCount;
		const c2_start = edgeVertCount + 2;
		const c2_end = edgeVertCount * 2 + 2;
		const c3_start = edgeVertCount * 2 + 2;
		const c3_end = edgeVertCount * 3 + 2;

		for (let i=1; i<c1_end; i++) {

		}
	}
}
