import type { Wave } from 'wave-js';
import { bitsMaxValue } from './common';

export class AudioManager {
	protected ctx: AudioContext;
	protected buffer?: AudioBuffer;
	protected node: AudioBufferSourceNode;
	protected startTime = 0;
	protected pauseTime = 0;
	playing = false;

	constructor() {
		this.ctx = new AudioContext({ sampleRate: 44100 });
		this.node = this.ctx.createBufferSource();
		this.node.connect(this.ctx.destination);
	}

	loadWave(wave: Wave) {
		if (this.playing) { this.stop() }

		const channelCount = wave.cached_fmt!.channelCount;
		const sampleCount = wave.getLengthSamples();
		const bytesPerSample = Math.round(wave.cached_fmt!.sigBitsPerSample / 8);

		this.buffer = this.ctx.createBuffer(
			channelCount,
			sampleCount,
			wave.cached_fmt!.sampleRate,
		);

		const samples = wave.cached_data!.reinterpret(wave.cached_fmt!.sigBitsPerSample);
		const sampleMax = bitsMaxValue(wave.cached_fmt!.sigBitsPerSample);
		const step = wave.cached_fmt!.blockAlign;
		console.log(bytesPerSample, wave.cached_fmt!.sampleRate, step);

		// De-interlace audio
		for (let chan=0; chan<channelCount; chan++) {
			const data = this.buffer.getChannelData(chan);
			for (let i=0, idx=chan*bytesPerSample; i<sampleCount; i++, idx+=step) {
				data[i] = samples[idx] / sampleMax;
			}
		}

		this.node.buffer = this.buffer;
	}

	setLoopEnabled(enable: boolean) {
		this.node.loop = enable;
	}

	setLoopRegion(startS: number, endS: number) {
		this.node.loopStart = startS;
		this.node.loopEnd = endS;
	}
	
	toggle() {
		if (this.playing) this.pause();
		else this.play();
	}

	play(offset: number=this.pauseTime) {
		if (!this.buffer)
			throw 'Attempted to start audio without a loaded file!';

		if (this.node) {
			this.node.disconnect();
			this.node = this.ctx.createBufferSource();
			this.node.buffer = this.buffer;
			this.node.connect(this.ctx.destination);
		}

		console.log(offset);
		this.node.start(0, offset);
		this.startTime = this.ctx.currentTime - offset;
		this.playing = true;
	}

	pause() {
		if (!this.playing) return;
		this.node.stop();
		this.pauseTime = this.ctx.currentTime - this.startTime;
		this.playing = false;
	}
	
	stop() {
		if (this.playing)
			this.node.stop();
		this.playing = false;
		this.pauseTime = 0;
	}

	getCurrentTime(): number {
		if (this.playing)
			return this.ctx.currentTime - this.startTime;
		return this.pauseTime;
	}
}
