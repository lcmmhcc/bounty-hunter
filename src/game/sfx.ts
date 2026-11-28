let context: AudioContext | null = null;
let muted = false;

export function setMuted(value: boolean): void {
  muted = value;
}

function ensure(): AudioContext | null {
  if (typeof window === "undefined" || muted) return null;
  try {
    if (!context) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    }
    if (context.state === "suspended") void context.resume();
    return context;
  } catch {
    return null;
  }
}

interface ToneOptions {
  freq: number;
  to?: number;
  duration?: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
}

function tone({ freq, to, duration = 0.12, type = "sine", gain = 0.04, delay = 0 }: ToneOptions): void {
  const ctx = ensure();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + duration);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function noise(duration = 0.14, gain = 0.05, delay = 0): void {
  const ctx = ensure();
  if (!ctx) return;
  const frames = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / frames) ** 2;
  }
  const source = ctx.createBufferSource();
  const amp = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 900;
  amp.gain.value = gain;
  source.buffer = buffer;
  source.connect(filter);
  filter.connect(amp);
  amp.connect(ctx.destination);
  source.start(ctx.currentTime + delay);
}

export const sfx = {
  click(): void {
    tone({ freq: 520, to: 660, duration: 0.05, type: "triangle", gain: 0.02 });
  },
  step(): void {
    noise(0.08, 0.02);
  },
  hit(): void {
    noise(0.12, 0.06);
    tone({ freq: 160, to: 80, duration: 0.12, type: "sawtooth", gain: 0.025 });
  },
  crit(): void {
    noise(0.18, 0.08);
    tone({ freq: 320, to: 90, duration: 0.2, type: "square", gain: 0.03 });
  },
  cast(): void {
    tone({ freq: 280, to: 720, duration: 0.25, type: "sine", gain: 0.035 });
    tone({ freq: 420, to: 980, duration: 0.3, type: "triangle", gain: 0.02, delay: 0.04 });
  },
  heal(): void {
    tone({ freq: 520, to: 820, duration: 0.2, type: "sine", gain: 0.03 });
    tone({ freq: 780, to: 1040, duration: 0.25, type: "sine", gain: 0.02, delay: 0.08 });
  },
  loot(): void {
    tone({ freq: 660, duration: 0.08, type: "triangle", gain: 0.03 });
    tone({ freq: 990, duration: 0.12, type: "triangle", gain: 0.03, delay: 0.07 });
  },
  key(): void {
    tone({ freq: 880, duration: 0.09, type: "square", gain: 0.02 });
    tone({ freq: 1320, duration: 0.16, type: "square", gain: 0.018, delay: 0.08 });
  },
  descend(): void {
    tone({ freq: 260, to: 120, duration: 0.6, type: "sine", gain: 0.04 });
    noise(0.4, 0.03);
  },
  victory(): void {
    [392, 523, 659, 784].forEach((freq, index) => {
      tone({ freq, duration: 0.4, type: "triangle", gain: 0.035, delay: index * 0.12 });
    });
  },
  death(): void {
    [220, 174, 130].forEach((freq, index) => {
      tone({ freq, duration: 0.5, type: "sawtooth", gain: 0.03, delay: index * 0.18 });
    });
  },
  open(): void {
    tone({ freq: 300, to: 420, duration: 0.16, type: "sine", gain: 0.02 });
  },
};
