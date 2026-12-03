import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type MusicVibe = "kalimba" | "lofi";

interface SoundContextValue {
  enabled: boolean;
  synthPlaying: boolean;
  musicVibe: MusicVibe;
  toggle: () => void;
  setMusicVibe: (v: MusicVibe) => void;
  startFallbackSynth: () => void;
  stopFallbackSynth: () => void;
  toggleFallbackSynth: () => void;
  playTap: () => void;
  playSlide: () => void;
  playPop: () => void;
  playCelebrate: () => void;
}

const SoundContext = createContext<SoundContextValue | null>(null);

// Cozy pastel chord progression: Fmaj7 -> Em7 -> Dm9 -> Cmaj7 (in Hz)
const CHORDS: number[][] = [
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [164.81, 196.0, 246.94, 293.66], // Em7
  [146.83, 220.0, 261.63, 329.63], // Dm9
  [130.81, 196.0, 246.94, 329.63], // Cmaj7
];

const MELODY_NOTES: number[] = [
  523.25, 659.25, 587.33, 440.0,
  493.88, 587.33, 523.25, 392.0,
  440.0, 523.25, 659.25, 587.33,
  523.25, 392.0, 440.0, 523.25,
];

export function SoundProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(true);
  const [synthPlaying, setSynthPlaying] = useState(false);
  const [musicVibe, setMusicVibe] = useState<MusicVibe>("kalimba");

  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const vibeRef = useRef(musicVibe);
  vibeRef.current = musicVibe;

  const engineRef = useRef<{
    ctx: AudioContext;
    sfxGain: GainNode;
    musicGain: GainNode;
  } | null>(null);
  const musicTimerRef = useRef<number | null>(null);
  const stepRef = useRef(0);

  const ensureEngine = useCallback(() => {
    if (typeof window === "undefined") return null;
    if (!engineRef.current) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();
      const sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.16;
      sfxGain.connect(ctx.destination);

      const musicGain = ctx.createGain();
      musicGain.gain.value = 0.1;
      musicGain.connect(ctx.destination);

      engineRef.current = { ctx, sfxGain, musicGain };
    }
    if (engineRef.current.ctx.state === "suspended") {
      void engineRef.current.ctx.resume();
    }
    return engineRef.current;
  }, []);

  const stopScheduler = useCallback(() => {
    if (musicTimerRef.current !== null) {
      window.clearInterval(musicTimerRef.current);
      musicTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopScheduler();
      void engineRef.current?.ctx.close().catch(() => {});
    };
  }, [stopScheduler]);

  const scheduleStep = useCallback(() => {
    const eng = engineRef.current;
    if (!eng || !enabledRef.current) return;
    const { ctx, musicGain } = eng;
    const now = ctx.currentTime;
    const step = stepRef.current;
    stepRef.current = (step + 1) % 16;

    const vibe = vibeRef.current;

    if (step % 4 === 0) {
      const chord = CHORDS[(step / 4) % CHORDS.length];
      chord.forEach((freq) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const g = ctx.createGain();

        osc.type = vibe === "lofi" ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq, now);

        filter.type = "lowpass";
        filter.frequency.setValueAtTime(vibe === "lofi" ? 680 : 1100, now);

        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.085, now + 0.18);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 2.35);

        osc.connect(filter).connect(g).connect(musicGain);
        osc.start(now);
        osc.stop(now + 2.4);
      });
    }

    const note = MELODY_NOTES[step];
    if (note && (vibe === "kalimba" || step % 2 === 0)) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(note, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.72);
      osc.connect(g).connect(musicGain);
      osc.start(now);
      osc.stop(now + 0.75);
    }
  }, []);

  const startFallbackSynth = useCallback(() => {
    if (!enabledRef.current) return;
    ensureEngine();
    if (musicTimerRef.current !== null) {
      setSynthPlaying(true);
      return;
    }
    setSynthPlaying(true);
    scheduleStep();
    musicTimerRef.current = window.setInterval(scheduleStep, 600);
  }, [ensureEngine, scheduleStep]);

  const stopFallbackSynth = useCallback(() => {
    stopScheduler();
    setSynthPlaying(false);
  }, [stopScheduler]);

  const toggleFallbackSynth = useCallback(() => {
    if (musicTimerRef.current !== null) {
      stopFallbackSynth();
    } else {
      enabledRef.current = true;
      setEnabled(true);
      startFallbackSynth();
    }
  }, [startFallbackSynth, stopFallbackSynth]);

  const playTone = useCallback(
    (
      freqStart: number,
      freqEnd: number,
      dur: number,
      type: OscillatorType = "sine",
      gain = 0.18,
      delay = 0,
    ) => {
      if (!enabledRef.current) return;
      const eng = ensureEngine();
      if (!eng) return;
      const { ctx, sfxGain } = eng;
      const t0 = ctx.currentTime + delay;

      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + dur);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(g).connect(sfxGain);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    },
    [ensureEngine],
  );

  const playTap = useCallback(() => {
    playTone(480, 260, 0.05, "sine", 0.15);
  }, [playTone]);

  const playSlide = useCallback(() => {
    playTone(392, 587, 0.12, "sine", 0.14);
    playTone(587, 784, 0.11, "sine", 0.09, 0.04);
  }, [playTone]);

  const playPop = useCallback(() => {
    playTone(523, 784, 0.09, "sine", 0.16);
  }, [playTone]);

  const playCelebrate = useCallback(() => {
    playTone(523.25, 659.25, 0.15, "sine", 0.18, 0);
    playTone(659.25, 783.99, 0.16, "sine", 0.18, 0.09);
    playTone(783.99, 1046.5, 0.28, "sine", 0.2, 0.18);
  }, [playTone]);

  const toggle = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      enabledRef.current = next;
      if (!next) {
        stopFallbackSynth();
      } else {
        playTone(523, 659, 0.07, "sine", 0.14);
      }
      return next;
    });
  }, [playTone, stopFallbackSynth]);

  return (
    <SoundContext.Provider
      value={{
        enabled,
        synthPlaying,
        musicVibe,
        toggle,
        setMusicVibe,
        startFallbackSynth,
        stopFallbackSynth,
        toggleFallbackSynth,
        playTap,
        playSlide,
        playPop,
        playCelebrate,
      }}
    >
      {children}
    </SoundContext.Provider>
  );
}

export function useSound() {
  const ctx = useContext(SoundContext);
  if (!ctx) {
    throw new Error("useSound must be used inside SoundProvider");
  }
  return ctx;
}
