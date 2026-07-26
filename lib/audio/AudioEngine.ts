"use client";

import { Howl, Howler } from "howler";
import { site } from "@/lib/content";
import { usePortfolio } from "@/lib/state/store";

/**
 * A single AudioEngine singleton (ARCH §11).
 *
 * Works with ZERO audio assets: the ambient drone, warp whoosh, and node
 * pings are synthesized with WebAudio, so the experience ships sound-on
 * from the first `pnpm dev`. If real files exist under /public/audio
 * (drone.webm, bed-<sectionId>.webm), Howler picks them up and the
 * synth gracefully steps back — see README "Audio assets".
 *
 * Pitch coupling: the camera rig calls `frame(zoom, velocity)` every
 * frame; drone detune follows zoom depth + scroll velocity for the
 * "descending into space" feel. Mute persists to localStorage.
 */

const MUTE_KEY = "c3p.muted";
const XFADE_MS = 600;

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;

  /** 0–1 smoothed low-band energy — the scene reads this to pulse with
      the soundtrack (PlasmaSun corona, etc). Post-gain tap: muted = 0. */
  level = 0;
  private droneOscs: OscillatorNode[] = [];
  private droneFilter: BiquadFilterNode | null = null;
  private droneGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private detune = 0;

  private droneHowl: Howl | null = null;
  private beds = new Map<string, Howl>();
  private activeBed: Howl | null = null;

  muted = false;

  init() {
    if (this.ctx) return;
    try {
      const Ctx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new Ctx();
    } catch {
      return; // no audio support — stay silent, never throw
    }
    const ctx = this.ctx;
    if (!ctx) return;

    this.muted = localStorage.getItem(MUTE_KEY) === "1";
    usePortfolio.setState({ isMuted: this.muted, audioReady: true });

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.master.connect(ctx.destination);

    // parallel tap AFTER the master gain — what you hear is what pulses
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 64;
    this.analyser.smoothingTimeConstant = 0.75;
    this.master.connect(this.analyser);
    this.freqBins = new Uint8Array(this.analyser.frequencyBinCount);

    this.buildNoise(ctx);
    this.buildDrone(ctx);
    this.tryLoadFiles();
    if (ctx.state === "suspended") void ctx.resume();
  }

  /* ------------------------- synth voices -------------------------- */

  private buildNoise(ctx: AudioContext) {
    const len = ctx.sampleRate * 1.2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
  }

  private buildDrone(ctx: AudioContext) {
    if (!this.master) return;
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0;
    this.droneFilter = ctx.createBiquadFilter();
    this.droneFilter.type = "lowpass";
    this.droneFilter.frequency.value = 220;
    this.droneFilter.Q.value = 0.8;
    this.droneGain.connect(this.droneFilter);
    this.droneFilter.connect(this.master);

    const voices: Array<[OscillatorType, number, number]> = [
      ["sine", 55, 0.5],
      ["triangle", 82.5, 0.22],
      ["sine", 110.4, 0.14], // slightly sharp fifth-octave shimmer
    ];
    for (const [type, freq, vol] of voices) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = vol;
      osc.connect(g);
      g.connect(this.droneGain);
      osc.start();
      this.droneOscs.push(osc);
    }

    // slow filter breathing
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 55;
    lfo.connect(lfoGain);
    lfoGain.connect(this.droneFilter.frequency);
    lfo.start();

    this.droneGain.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 2.5);
  }

  /** Optional real assets — replace the synth when present. */
  private tryLoadFiles() {
    const drone = new Howl({
      src: ["/audio/drone.webm", "/audio/drone.mp3"],
      loop: true,
      volume: 0,
      onload: () => {
        this.droneHowl = drone;
        drone.play();
        drone.fade(0, 0.35, 1200);
        // hand the ambience over to the file
        this.droneGain?.gain.linearRampToValueAtTime(
          0.012,
          (this.ctx?.currentTime ?? 0) + 1.2,
        );
      },
      onloaderror: () => drone.unload(),
    });
    for (const s of site.sections) {
      const bed = new Howl({
        src: [`/audio/bed-${s.id}.webm`, `/audio/bed-${s.id}.mp3`],
        loop: true,
        volume: 0,
        onload: () => this.beds.set(s.id, bed),
        onloaderror: () => bed.unload(),
      });
    }
  }

  /* --------------------- per-frame coupling ------------------------ */

  frame(zoom: number, velocity: number) {
    if (!this.ctx) return;
    const targetCents = zoom * 90 + Math.min(1.4, velocity) * 110;
    this.detune += (targetCents - this.detune) * 0.06;
    for (const osc of this.droneOscs) osc.detune.value = this.detune;
    if (this.droneHowl)
      this.droneHowl.rate(1 + this.detune / 1200 + zoom * 0.06);

    // low-band energy → smoothed 0–1 level for audio-reactive visuals
    if (this.analyser && this.freqBins) {
      this.analyser.getByteFrequencyData(this.freqBins);
      let sum = 0;
      for (let i = 0; i < 10; i++) sum += this.freqBins[i];
      const target = Math.min(1, sum / (10 * 200));
      this.level += (target - this.level) * 0.18;
    }
  }

  /* ------------------------------ SFX ------------------------------ */

  sfx(name: "warp" | "ping" | "open" | "close") {
    const ctx = this.ctx;
    if (!ctx || !this.master || this.muted) return;
    const t = ctx.currentTime;

    if (name === "warp" && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 1.1;
      bp.frequency.setValueAtTime(180, t);
      bp.frequency.exponentialRampToValueAtTime(2600, t + 0.3);
      bp.frequency.exponentialRampToValueAtTime(320, t + 0.62);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.4, t + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.64);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      src.start(t);
      src.stop(t + 0.7);
      return;
    }

    if (name === "warp") return; // no noise buffer — skip silently

    // crystalline blips
    const conf = {
      ping: { f0: 1320, f1: 1960, dur: 0.14, vol: 0.16 },
      open: { f0: 420, f1: 880, dur: 0.18, vol: 0.14 },
      close: { f0: 780, f1: 320, dur: 0.16, vol: 0.12 },
    }[name];
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(conf.f0, t);
    osc.frequency.exponentialRampToValueAtTime(conf.f1, t + conf.dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(conf.vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + conf.dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + conf.dur + 0.05);
  }

  /* -------------------------- world beds --------------------------- */

  crossfadeBed(sectionId: string) {
    const next = this.beds.get(sectionId) ?? null;
    if (this.activeBed && this.activeBed !== next) {
      const bed = this.activeBed;
      bed.fade(bed.volume(), 0, XFADE_MS);
      window.setTimeout(() => bed.stop(), XFADE_MS + 50);
    }
    if (next && next !== this.activeBed) {
      next.play();
      next.fade(0, 0.3, XFADE_MS);
    }
    this.activeBed = next;

    // no bed file? give each world a subtly different drone color instead
    if (!next && this.droneFilter && this.ctx) {
      const idx = Math.max(
        0,
        site.sections.findIndex((s) => s.id === sectionId),
      );
      this.droneFilter.frequency.linearRampToValueAtTime(
        190 + idx * 26,
        this.ctx.currentTime + XFADE_MS / 1000,
      );
    }
  }

  /* ------------------------------ mute ------------------------------ */

  setMuted(v: boolean) {
    this.muted = v;
    localStorage.setItem(MUTE_KEY, v ? "1" : "0");
    usePortfolio.setState({ isMuted: v });
    if (this.ctx && this.master) {
      this.master.gain.linearRampToValueAtTime(
        v ? 0 : 1,
        this.ctx.currentTime + 0.25,
      );
    }
    Howler.mute(v);
  }
}

let engine: AudioEngine | null = null;

/** Initialize on the first user gesture (browser autoplay policy). */
export function initAudio(): AudioEngine {
  if (!engine) engine = new AudioEngine();
  engine.init();
  return engine;
}

export function getAudio(): AudioEngine | null {
  return engine;
}
