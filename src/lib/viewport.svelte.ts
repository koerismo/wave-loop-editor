import { Application, BufferImageSource, Mesh, PlaneGeometry, Shader, Texture, type TextureShader, Sprite, Assets, FederatedPointerEvent, Color, UniformGroup, FederatedWheelEvent, Point, Container, Text, Geometry, Bounds, type AttributeOptions, Matrix, MeshGeometry, NineSliceGeometry, Graphics, Rectangle } from 'pixi.js';
import 'pixi.js/math-extras';
import { manager } from './index.svelte.js';
import { type ContextMenu, bitsMaxValue, clamp } from './common.js';
import { AudioManager } from './audio.js';

import { ChunkTagsBE, Cue, CueChunk, DataChunk, FormatChunk, ListChunk, ListChunk_ADTL, ListChunk_ADTL_LABL, SampleChunk, SampleLoop, SampleLoopType, type Wave } from 'wave-js';
import waveVertShader from '$lib/shaders/wave.vert?raw';
import waveFragShader from '$lib/shaders/wave.frag?raw';

import vertShader from '$lib/shaders/generic.vert?raw';
import testFragShader from '$lib/shaders/uv.frag?raw';

import RobotoFont from '$lib/assets/Roboto_SemiCondensed-Medium.ttf?url';

import MarkerTexture from '$lib/assets/tex/Marker.png';
// import NinePatchMaskTexture from '$lib/assets/tex/NinePatchMask.png';

export const enum DragMode {
	Invalid = -1,
	None = 0,
	Marker = 1,
	Timeline = 2,
}

let waveShader: Shader;
function getWaveShader(): Shader {
	// TODO: Per-instance uniforms? We need this to load in multiple clips
	if (!waveShader) {
		waveShader = Shader.from({
			gl: {
				fragment: waveFragShader,
				vertex: waveVertShader,
			},
			resources: {
				uWaveIntensity: Texture.EMPTY.source,
				// uRectMask: Texture.from(NinePatchMask).source,
				uniforms: new UniformGroup({
					uColor0: { type: 'vec4<f32>', value: new Color(0x333333) },
					uColor1: { type: 'vec4<f32>', value: new Color(0x888888) },
				})
			}
		});
	}
	return waveShader;
}

let testShader: Shader;
function getTestShader(): Shader {
	if (!testShader) {
		testShader = Shader.from({
			gl: {
				fragment: testFragShader,
				vertex: vertShader,
			}
		})
	}
	return testShader;
}

/** For 1 second of audio, how long should a clip be in world units? */
const PX_PER_SEC_1X = 50.0;

/** The height of the top bar. */
const TOP_BAR_HEIGHT = 32.0;

/** The height of a wav clip. */
const CLIP_HEIGHT = 100.0;

/** Used to identify tempo cues. */
const RE_TEMPO = /^Tempo\: (\d{1,3}(?:\.\d{1,3})?)$/;

/** Zoom constants. */
const ZOOM_MIN = 0.25;
const ZOOM_MAX = 6.0;

class WaveClip extends Mesh<PlaneGeometry, Shader> {
	public readonly duration: number;

	constructor(public file: Wave) {
		const seconds = file.getLengthSeconds();
		super({
			geometry: new PlaneGeometry({ width: seconds * PX_PER_SEC_1X, height: CLIP_HEIGHT }),
			texture: Texture.WHITE,
			shader: getWaveShader(),
			y: TOP_BAR_HEIGHT,
		});

		this.duration = seconds;
		this._shader!.resources.uWaveIntensity = this.createWaveTexture(Math.min(seconds * 25.0, 1024), true);
	}

	createWaveTexture(width: number=512, detectPeaks: boolean=true): BufferImageSource {
		if (!this.file) throw 'whoops (attempted to make texture without active file?)';
		const buffer = new Uint8Array(width);

		const c_fmt = this.file.cached_fmt!;
		const c_data = this.file.cached_data!;
		const samples = c_data.reinterpret(c_fmt.sigBitsPerSample);
		const sampleMax = bitsMaxValue(c_fmt.sigBitsPerSample);

		const sampleCount = this.file.getLengthSamples();
		const sampleWindow = Math.floor(sampleCount / width);

		for (let x=0; x<width; x++) {
			const sampleIndex = Math.round(x / width * (sampleCount - 1));
			const bufferIndex = sampleIndex * c_fmt.channelCount;
			let peakSample = samples[bufferIndex];

			if (detectPeaks) {
				for (let j=bufferIndex+1; j<bufferIndex+sampleWindow; j++) {
					const sample = samples[j];
					if (sample > peakSample) peakSample = sample;
				}
			}

			buffer[x] = Math.round(Math.abs(peakSample) / sampleMax * 255);
		}

		const source = new BufferImageSource({
			resource: buffer,
			format: 'r8unorm',
			width: width,
			height: 1,
			autoGenerateMipmaps: true,
			minFilter: 'linear',
			magFilter: 'linear',
			mipmapFilter: 'linear'
		});

		return source;
	}

	setZoomAndPosition(zoom: number, position: number) {
		this.scale.x = zoom;
		this.position.x = -position * zoom;
	}
}

class WaveMarker extends Container {
	protected loop_id: number = -1;

	constructor(
		public time: number,
		public label: string,
		protected viewport: Viewport,
	) {
		super();
		this.setSelected(false);
		this.setZoomAndPosition(1, 0);
		this.addChild(new Text({
			style: {
				fill: 0xffffff,
				fontSize: 16,
				fontFamily: 'RobotoCondensed'
			},
			resolution: 2 * devicePixelRatio,
			text: label,
			x: 6,
			y: TOP_BAR_HEIGHT * 0.5,
			anchor: { x: 0.0, y: 0.5 },
		}));

		this.addChild(new Sprite({
			x: -1,
			width: 2,
			y: 4,
			height: CLIP_HEIGHT + TOP_BAR_HEIGHT * 2 - 8,
			texture: Texture.WHITE,
			tint: 0xcccccc,
			alpha: 0.9,
		}))

		this.addChild(new Sprite({
			texture: Texture.from(MarkerTexture),
			tint: 0xffffff,
			width: 16,
			height: 32,
			x: 0,
			y: CLIP_HEIGHT + TOP_BAR_HEIGHT * 2,
			anchor: { x: 0.5, y: 0.0 }
		}))
	}

	setZoomAndPosition(zoom: number, position: number) {
		this.position.x = (this.time * PX_PER_SEC_1X - position) * zoom;
	}

	/** Sets this marker to the given viewport role. */
	setLoopMarker(id: -1 | 0 | 1) {
		if (this.loop_id !== -1) {
			this.viewport.setLoopMarker(undefined, this.loop_id);
		}
		if (id !== -1) {
			this.viewport.setLoopMarker(this, id);
		}
	}

	setLoopRole(id: -1 | 0 | 1) {
		this.loop_id = id;
		this.updateTint(false);
		console.log('Set to role:', this.loop_id, this.viewport);
	}

	setSelected(s: boolean) {
		this.updateTint(s);
	}

	updateTint(s: boolean) {
		if (s) {
			this.tint = 0xffffff;
		}
		else {
			switch (this.loop_id) {
				case 0:
					this.tint = 0x66ff66;
					break;
				case 1:
					this.tint = 0xff6666;
					break;
				default:
					this.tint = 0x888888;
			}
		}
	}

	setTime(time: number) {
		this.time = time;
		this.setZoomAndPosition(this.viewport.viewZoom, this.viewport.viewPosition);
	}

	setLabel(label: string) {
		this.label = label;
		(this.children[0] as Text).text = label;
	}

	deleteMarker() {
		if (this.loop_id !== -1)
			this.viewport.setLoopMarker(undefined, this.loop_id);
	}

	getFastGlobalBounds(skipUpdate: boolean, bounds: Bounds): Bounds {
		const point = this.getGlobalPosition(undefined, skipUpdate);
		const y = point.y + CLIP_HEIGHT + TOP_BAR_HEIGHT * 2;
		bounds.set(point.x - 8, y, point.x + 8, y + 38);
		return bounds;
	}

	getContextMenu(): ContextMenu {
		const fields: ContextMenu['fields'] = {
			'Name': { type: 'string', value: this.label, action: this.setLabel.bind(this) },
			'Delete': { action: () => { this.deleteMarker(); this.removeFromParent() } },
		};
		if (this.loop_id !== -1)
			fields['Mark None'] = { action: () => this.setLoopMarker(-1) }
		else {
			if ((this.viewport.end_marker?.time ?? Infinity) > this.time)
				fields['Mark Start'] = { action: () => this.setLoopMarker(0) }
			if ((this.viewport.start_marker?.time ?? -Infinity) < this.time)
				fields['Mark End'] = { action: () => this.setLoopMarker(1) }
		}

		return {
			name: 'Marker',
			x: this.viewport.toScreenX(this.x),
			y: this.viewport.toScreenY(this.y + CLIP_HEIGHT + TOP_BAR_HEIGHT * 2 + 40),
			fields,
		}
	}
}

export class Viewport {
	initPromise: Promise<void>;
	app: Application;
	appReady: boolean = false;
	file?: Wave;

	grid!: Graphics;
	loopRegion!: Sprite;

	tempo_enable: boolean = false;
	tempo_bpm: number = 120;

	clip?: WaveClip;
	markers: WaveMarker[] = [];

	drag_mode = DragMode.None;

	selected_marker?: WaveMarker;
	start_marker?: WaveMarker;
	end_marker?: WaveMarker

	viewZoom: number = 1.0;
	viewPosition: number = 0.0;

	audio: AudioManager;

	mouse_held_position = new Point(-100, -100);
	mouse_held_start = 0;

	constructor(
		public element: HTMLDivElement,
	) {
		this.audio = new AudioManager();
		this.app = new Application();
		this.initPromise = this.init();

		manager.tempo.subscribe(tempo => {
			this.setTempo(tempo);
		});

		// manager.wave.subscribe(wave => {
		// 	if (!wave) return;
		// 	this.updateFile(wave);
		// });
	}

	async init() {
		const app = this.app;
		await app.init({ resizeTo: this.element, eventMode: 'none', backgroundColor: 0x111111, resolution: devicePixelRatio, autoDensity: true });
		this.element.appendChild(this.app.canvas);

		// app.stage.eventMode = 'static';
		app.canvas.addEventListener('mousemove', this.onMouseMove.bind(this));
		app.canvas.addEventListener('wheel', this.onMouseWheel.bind(this));
		app.canvas.addEventListener('mousedown', this.onMouseDown.bind(this));
		app.canvas.addEventListener('mouseup', this.onMouseUp.bind(this));
		app.canvas.addEventListener('contextmenu', this.onContextMenu.bind(this));

		// TODO: Move somewhere else
		document.addEventListener('keydown', event => {
			if (event.key === ' ') {
				this.audio.toggle();
				event.preventDefault();
			}
		});

		this.grid = new Graphics();
		app.stage.addChild(this.grid);

		this.loopRegion = new Sprite({ x: 0, y: 0, width: 0, height: 0, texture: Texture.WHITE, tint: 0x999999, alpha: 0.3 });
		app.stage.addChild(this.loopRegion);

		await Promise.allSettled([
			// Assets.load(NinePatchMaskTexture),
			Assets.load(MarkerTexture),
			Assets.load({
				src: RobotoFont,
				data: {
					family: 'RobotoCondensed', // optional
				}
			}),
		]);


		const cursor = new Sprite({
			x: 10,
			y: 0,
			texture: Texture.WHITE,
			width: 1,
			height: app.screen.height,
			tint: 0xffffff,
			alpha: 0.5,
			zIndex: 10,
		});

		app.stage.addChild(cursor);

		app.ticker.add(() => {
			cursor.x = (this.audio.getCurrentTime() * PX_PER_SEC_1X - this.viewPosition) * this.viewZoom;
		});

		// @ts-expect-error amogus
		globalThis.waveViewport = this;
		this.appReady = true;
	}
	
	toTimelineX(m: number): number {
		return (m - this.app.canvas.offsetLeft) / this.viewZoom + this.viewPosition;
	}
	
	toWorldX(m: number): number {
		return m - this.app.canvas.offsetLeft;
	}

	toWorldY(m: number): number {
		return m - this.app.canvas.offsetTop;
	}

	toScreenX(m: number): number {
		return m + this.app.canvas.offsetLeft;
	}

	toScreenY(m: number): number {
		return m + this.app.canvas.offsetTop;
	}

	setTempo(tempo?: number) {
		if (tempo == null) {
			this.tempo_enable = false;
		}
		else {
			this.tempo_enable = true;
			this.tempo_bpm = tempo;
		}
		if (this.appReady)
			this.updateViewportItems();
	}

	async updateFile(file: Wave): Promise<{ error: string | null; }> {
		this.file = file;

		const fmt = file.getChunk<FormatChunk>(ChunkTagsBE.FMT);
		const data = file.getChunk<DataChunk>(ChunkTagsBE.DATA);
		if (!fmt || !data) return { error: 'File is missing data/format chunks!' };
		if (fmt.compressionCode > 1) return { error: 'Cannot decode compressed WAVE.' };

		console.log('File is', file.getLengthSeconds(), 'seconds long');

		if (this.clip) { this.clip.removeFromParent(); this.clip.destroy(); }
		this.clip = new WaveClip(file);
		this.app.stage.addChild(this.clip);

		this.markersFromFile(file);
		this.updateViewportItems();

		this.audio.loadWave(file);
	
		return { error: null };
	}

	markersFromFile(file: Wave) {
		for (const m of this.markers) {
			m.removeFromParent();
			m.deleteMarker();
		}

		this.markers.length = 0;

		const fmtChunk = file.cached_fmt!;
		const cueChunk = file.getChunk<CueChunk>(ChunkTagsBE.CUE);
		if (!cueChunk) return;
		
		const cueNames: Record<number, string> = {};
		const listChunk = file.getChunk<ListChunk>(ChunkTagsBE.LIST);
		if (listChunk && listChunk.body.tag === ChunkTagsBE.adtl) {
			const adtlChunk = listChunk.body as ListChunk_ADTL;
			for (const chunk of adtlChunk.chunks) {
				if (chunk.tag !== ChunkTagsBE.labl) continue;
				const lablChunk = chunk as ListChunk_ADTL_LABL;
				cueNames[lablChunk.cueId] = lablChunk.cueLabel;
			}
		}

		let tempoCueId: number = -1;
		tempo: if (cueChunk.cues.length && cueChunk.cues[0].position === 0) {
			const cue = cueChunk.cues[0];
			const name = cueNames[cue.id];
			if (!name) break tempo;
			
			const tempoMatch = name.match(RE_TEMPO);
			if (!tempoMatch) break tempo;

			// Tempo match!
			const tempo = parseFloat(tempoMatch[1]);
			if (isNaN(tempo)) throw 'whoops';
			manager.tempo.set(tempo);
			tempoCueId = cue.id;
			console.log('Using tempo', tempo, 'from file!');
		}

		// Pick up on loops
		const smplChunk = file.getChunk<SampleChunk>(ChunkTagsBE.SMPL);
		const loop: SampleLoop | undefined = smplChunk?.sampleLoops[0];

		for (const cue of cueChunk.cues) {
			if (cue.id === tempoCueId) continue;
			const name = cueNames[cue.id] ?? 'M' + cue.id;
			const time = cue.position / fmtChunk.sampleRate;
			const marker = this.createMarker(time, name);

			if (loop) {
				if (!this.start_marker && cue.position === loop.start)
					this.setLoopMarker(marker, 0);
				else if (!this.end_marker && cue.position === loop.end)
					this.setLoopMarker(marker, 1);
			}
		}

		if (loop) {
			if (!this.start_marker) {
				console.log('No cues matched loop start! Creating fallback...')
				const time = loop.start / fmtChunk.sampleRate;
				this.setLoopMarker(this.createMarker(time, 'Loop Start'), 0);
			}
			if (!this.end_marker) {
				console.log('No cues matched loop end! Creating fallback...')
				const time = loop.end / fmtChunk.sampleRate;
				this.setLoopMarker(this.createMarker(time, 'Loop End'), 1);
			}
		}
	}

	writeMarkersToFile(): boolean {
		const file = this.file!;

		const fmtChunk = file.cached_fmt!;
		const sampleRate = fmtChunk.sampleRate;
		
		let cueChunk = file.getChunk<CueChunk>(ChunkTagsBE.CUE);
		if (!cueChunk) file.addChunk(cueChunk = new CueChunk([]));
		else cueChunk.cues.length = 0;

		const markers = this.markers.toSorted((a, b) => a.time - b.time);
		
		// If true, cues should be bumped up by 1 to
		// make room for the tempo cue
		const hasTempoCue = this.tempo_enable;
		const cue0 = 1 + +hasTempoCue;
		let loopStartId = -1;

		// Cues

		if (hasTempoCue) {
			cueChunk.cues.push(new Cue(1, 0, ChunkTagsBE.DATA, 0, 0, 0));
		}
		
		for (let i=0; i<markers.length; i++) {
			const byteOffset = Math.floor(markers[i].time * sampleRate);
			if (loopStartId === -1 && markers[i] === this.start_marker) loopStartId = i+cue0;
			cueChunk.cues.push(new Cue(i+cue0, byteOffset, ChunkTagsBE.DATA, 0, 0, byteOffset));
		}

		// Labels

		let listChunk = file.getChunk<ListChunk>(ChunkTagsBE.LIST);
		if (!listChunk) file.addChunk(listChunk = new ListChunk(new ListChunk_ADTL([])));
		let adtlChunk = listChunk.body as ListChunk_ADTL;
		if (listChunk.body.tag != ChunkTagsBE.adtl) listChunk.body = new ListChunk_ADTL([]);

		adtlChunk.chunks.length = 0;

		if (hasTempoCue) {
			adtlChunk.chunks.push(new ListChunk_ADTL_LABL(1, 'Tempo: '+this.tempo_bpm.toFixed(2)));
		}

		for (let i=0; i<markers.length; i++) {
			if (markers[i].label.length === 0) continue;
			adtlChunk.chunks.push(new ListChunk_ADTL_LABL(i+cue0, markers[i].label));
		}

		// Loop region

		if (this.start_marker && this.end_marker) {
			if (this.start_marker.time >= this.end_marker.time) {
				alert('Loop start/end points cannot overlap!');
				return false;
			}

			let smplChunk = file.getChunk<SampleChunk>(ChunkTagsBE.SMPL);
			if (!smplChunk) {
				const samplePeriod = Math.round(1_000_000_000 / fmtChunk.sampleRate);
				file.addChunk(smplChunk = new SampleChunk(samplePeriod, [], undefined))
			}

			const startOffset = Math.round(this.start_marker.time * sampleRate);
			const endOffset = Math.round(this.end_marker.time * sampleRate);

			smplChunk.sampleLoops = [
				new SampleLoop(loopStartId, SampleLoopType.Forward, startOffset, endOffset, 0, 0),
			];
		}

		return true;
	}

	createMarker(time: number, label: string) {
		const marker = new WaveMarker(time, label, this);
		this.app.stage.addChild(marker);
		this.markers.push(marker);
		this.updateViewportItems();
		return marker;
	}

	/** Sets the specified marker as the given role */
	setLoopMarker(marker: WaveMarker | undefined, role: number) {
		switch (role) {
			case 0:
				if (this.start_marker)
					this.start_marker.setLoopRole(-1);
				this.start_marker = marker;
				break;
			case 1:
				if (this.end_marker)
					this.end_marker.setLoopRole(-1);
				this.end_marker = marker;
				break;
			default:
				throw 'Invalid loop marker role!';
		}

		if (marker)
			marker.setLoopRole(role);

		this.updateLoopRegion();
	}

	snapToGrid(time: number, threshold=0.2) {
		if (!this.tempo_enable) return clamp(time, 0, this.clip?.duration ?? Infinity);
		const increment = this.getGridIncrement();
		return this.snapToIncrement(time, increment, threshold / this.viewZoom);
	}

	snapToIncrement(time: number, increment: number, threshold: number): number {
		const t = time % increment;
		if (t < threshold || t - increment > -threshold) return Math.round(time / increment) * increment;
		return time;
	}

	getGridDivision() {
		return Math.pow(2, Math.round(Math.log2(this.viewZoom)));
	}

	getGridBaseIncrement() {
		if (this.tempo_enable) return 120 / this.tempo_bpm;
		return 1;
	}

	getGridIncrement() {
		return this.getGridBaseIncrement() / this.getGridDivision();
	}

	updateLoopRegion() {
		if (this.start_marker && this.end_marker) {
			this.loopRegion.width = this.end_marker.x - this.start_marker.x;
			this.loopRegion.x = this.start_marker.x;
			this.loopRegion.y = TOP_BAR_HEIGHT * 2 + CLIP_HEIGHT;
			this.loopRegion.height = TOP_BAR_HEIGHT;
			this.loopRegion.visible = true;
			this.audio.setLoopRegion(this.start_marker.time, this.end_marker.time);
			this.audio.setLoopEnabled(true);
		}
		else {
			this.loopRegion.visible = false;
			this.audio.setLoopEnabled(false);
		}
	}

	updateGrid() {
		const g = this.grid, screen = this.app.screen;
		const increment = PX_PER_SEC_1X * this.getGridIncrement() * this.viewZoom;
		const start = (-this.viewPosition * this.viewZoom) % increment;
		g.clear();
		let lineCount = 0;
		for (let i=start; i<screen.right; i+=increment, lineCount++) {
			g.moveTo(i, screen.top + TOP_BAR_HEIGHT);
			g.lineTo(i, screen.bottom - TOP_BAR_HEIGHT);
			if (lineCount > 63) break;
		}
		g.stroke({ pixelLine: true, color: 0xffffff, alpha: 0.2 });
	}
		
	updateViewportItems() {
		this.viewPosition = clamp(this.viewPosition, -2 * PX_PER_SEC_1X, ((this.clip?.duration ?? 30) + 2) * PX_PER_SEC_1X);
		this.updateGrid();
		if (this.clip)
			this.clip.setZoomAndPosition(this.viewZoom, this.viewPosition);
		for (const marker of this.markers)
			marker.setZoomAndPosition(this.viewZoom, this.viewPosition);
		this.updateLoopRegion();
	}

	async onMouseMove(event: MouseEvent) {
		const x = this.toTimelineX(event.clientX);
		if (this.drag_mode !== DragMode.None && event.buttons) {
			switch (this.drag_mode) {
				case DragMode.Timeline:
					this.viewPosition -= event.movementX / this.viewZoom;
					this.updateViewportItems();
					break;
				case DragMode.Marker:
					if (!this.selected_marker) throw 'whoops';
					this.selected_marker.setTime(this.snapToGrid(x / PX_PER_SEC_1X));
					break;
			}
		}
	}

	onContextMenu(event: PointerEvent) {
		const posX = this.toWorldX(event.clientX);
		const posY = this.toWorldY(event.clientY);

		const bounds = new Bounds();
		let selected: WaveMarker | undefined;

		for (let i=0; i<this.markers.length; i++) {
			const marker = this.markers[i];
			if (marker.getFastGlobalBounds(false, bounds).containsPoint(posX, posY)) {
				selected = marker;
				break;
			}
		}

		event.preventDefault();

		if (selected) {
			manager.contextMenu.set(selected.getContextMenu());
		}
		else {
			manager.contextMenu.set(this.getContextMenu(event.clientX, event.clientY));
		}

	}

	getContextMenu(x: number, y: number): ContextMenu {
		return {
			name: 'Viewport',
			x, y,
			fields: {
				'New Marker': { action: () => {
					console.log('Making new marker...', x, this.toTimelineX(x));
					this.createMarker(this.toTimelineX(x) / PX_PER_SEC_1X, 'Untitled');
				} }
			}
		}
	}

	onMouseDown(event: MouseEvent) {
		if (this.selected_marker)
			this.selected_marker.setSelected(false);

		const posX = this.toWorldX(event.clientX);
		const posY = this.toWorldY(event.clientY);

		this.mouse_held_position.set(posX, posY);
		this.mouse_held_start = Date.now();

		const bounds = new Bounds();
		let selected: WaveMarker | undefined;

		for (let i=0; i<this.markers.length; i++) {
			const marker = this.markers[i];
			if (marker.getFastGlobalBounds(false, bounds).containsPoint(posX, posY)) {
				selected = marker;
				break;
			}
		}

		if (selected) {
			this.selected_marker = selected;
			this.drag_mode = DragMode.Marker;
			selected.setSelected(true);
		}
		else {
			this.drag_mode = DragMode.Timeline;
		}
	}

	onMouseUp(event: MouseEvent) {

		// Timeout click after being held for 10 seconds
		if (Date.now() - this.mouse_held_start < 5_000) {
			const posX = this.toWorldX(event.clientX);
			const posY = this.toWorldY(event.clientY);
	
			this.mouse_held_position.x -= posX;
			this.mouse_held_position.y -= posY;
			const d = this.mouse_held_position.magnitudeSquared();
			if (d < 5) {
				this.onMouseClick(event);
				return;
			}
		}

		this.drag_mode = DragMode.None;
		if (this.selected_marker) {
			this.selected_marker.setSelected(false);
			this.selected_marker = undefined;

			// Swap if end is before the start.
			if (this.start_marker && this.end_marker && this.end_marker.time < this.start_marker.time) {
				this.start_marker.setLoopRole(1);
				this.end_marker.setLoopRole(0);
				const tmp = this.end_marker;
				this.end_marker = this.start_marker;
				this.start_marker = tmp;
			}

			this.updateLoopRegion();
		}
	}

	onMouseClick(event: MouseEvent) {
		if (event.button === 2) return;
		const x = this.toTimelineX(event.clientX) / PX_PER_SEC_1X;
		this.audio.seek(x);
		event.preventDefault();
	}

	onMouseWheel(event: WheelEvent) {
		// TODO: This only works because the canvas starts at x=0, FIX FOR Y AXIS!
		const zoomPosition = this.toTimelineX(event.clientX);
		// const zoomPosition = (event.clientX - this.app.canvas.offsetLeft) / this.viewZoom - this.viewPosition;
		

		// Zoom
		if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
			const oldZoom = this.viewZoom;
			this.viewZoom = clamp(10 ** (Math.log10(this.viewZoom) + event.deltaY * 0.0004), ZOOM_MIN, ZOOM_MAX);
			this.viewPosition = (this.viewPosition - zoomPosition) * (oldZoom / this.viewZoom) + zoomPosition;
		}

		// Scroll
		else {
			this.viewPosition += event.deltaX / this.viewZoom;
		}

		this.updateViewportItems();
	}
}

export let viewport: Viewport | null = null;

export function initViewport(element: HTMLDivElement) {
	viewport = new Viewport(element);
}
