import type { Wave } from 'wave-js';
import { bitsMaxValue } from './common';

export class AudioManager {
	protected ctx: AudioContext;
	protected buffer?: AudioBuffer;
	protected node?: AudioBufferSourceNode;
	protected startTime = 0;
	protected pauseTime = 0;
	playing = false;

	protected loop = false;
	protected loopStart = 0;
	protected loopEnd = 0;

	constructor() {
		this.ctx = new AudioContext({ sampleRate: 44100 });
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

		// De-interlace audio
		for (let chan=0; chan<channelCount; chan++) {
			const data = this.buffer.getChannelData(chan);
			for (let i=0, idx=chan; i<sampleCount; i++, idx+=channelCount) {
				data[i] = samples[idx] / sampleMax;
			}
		}

		this.refreshNode();
	}

	setLoopEnabled(enable: boolean) {
		this.loop = enable;
		if (this.node)
			this.node.loop = enable;
	}

	setLoopRegion(startS: number, endS: number) {
		this.loopStart = startS;
		this.loopEnd = endS;
		if (this.node) {
			this.node.loopStart = startS;
			this.node.loopEnd = endS;
		}
	}
	
	toggle() {
		if (this.playing) this.pause();
		else this.play();
	}

	refreshNode() {
		if (this.node) {
			this.node.disconnect();
		}

		this.node = this.ctx.createBufferSource();
		this.node.buffer = this.buffer!;
		this.node.connect(this.ctx.destination);
		this.node.loop = this.loop;
		this.node.loopStart = this.loopStart;
		this.node.loopEnd = this.loopEnd;
	}

	play(offset: number=this.pauseTime) {
		if (!this.buffer)
			throw 'Attempted to start audio without a loaded file!';

		this.refreshNode();
		this.node!.start(0, offset);
		this.startTime = this.ctx.currentTime - offset;
		this.playing = true;
	}

	pause() {
		if (!this.playing) return;
		this.node!.stop();
		this.pauseTime = this.ctx.currentTime - this.startTime;
		this.playing = false;

		// TODO: Cursor desyncs sometimes!
		if (this.loop && this.pauseTime >= this.loopEnd && this.loopEnd > this.loopStart) {
			this.pauseTime = (this.pauseTime - this.loopStart) % (this.loopEnd - this.loopStart) + this.loopStart;
		}
	}

	seek(seconds: number) {
		if (seconds < 0) seconds = 0;
		if (this.playing) {
			this.node!.stop();
			this.playing = false;
			this.play(seconds);
		}
		else {
			this.pauseTime = seconds;
		}
	}
	
	stop() {
		if (this.playing)
			this.node!.stop();
		this.playing = false;
		this.pauseTime = 0;
	}

	getCurrentTime(): number {
		if (this.playing) {
			if (this.loop && this.loopEnd > this.loopStart)
				return (this.ctx.currentTime - this.startTime - this.loopStart) % (this.loopEnd - this.loopStart) + this.loopStart;
			return this.ctx.currentTime - this.startTime;
		}
		return this.pauseTime;
	}
}
