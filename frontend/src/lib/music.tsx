import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ALL_CURATED_TRACKS,
  CHAPTER_LABELS,
  SLIDE_CHAPTER_ORDER,
  TRACK_CRATE,
} from "@/lib/musicCatalog";
import { useSound } from "@/lib/sound";
import { buildSoundtrackPlan } from "@/lib/soundtrackEngine";
import { loadYouTubeIframeApi, type YTNamespace, type YTPlayer } from "@/lib/youtubeApi";
import type {
  MusicTrack,
  SlideChapterId,
  SlideTrackAssignment,
  SoundtrackPlan,
} from "@/types/music";
import type { WrappedReport } from "@/types/wrapped";

type DeckKey = "A" | "B";
type FadeTargetKey = DeckKey | "local";

interface MusicContextValue {
  plan: SoundtrackPlan | null;
  activeChapter: SlideChapterId;
  activeAssignment: SlideTrackAssignment | null;
  currentTrack: MusicTrack;
  musicPlaying: boolean;
  isBuffering: boolean;
  autoSwitch: boolean;
  needsUserGesture: boolean;
  usingSynthFallback: boolean;
  volume: number;
  preselectedOurSong: MusicTrack | null;
  setActiveChapter: (chapter: SlideChapterId) => void;
  setActiveSlideIndex: (index: number) => void;
  syncReport: (report: WrappedReport | null) => void;
  startMusic: () => void;
  resumePlayback: () => void;
  pauseMusic: () => void;
  toggleMusic: () => void;
  setVolume: (vol: number) => void;
  toggleAutoSwitch: () => void;
  cycleAlternative: (chapter?: SlideChapterId) => void;
  setChapterTrack: (chapter: SlideChapterId, track: MusicTrack) => void;
  applyGlobalTrack: (track: MusicTrack) => void;
  setPreselectedOurSong: (track: MusicTrack | null) => void;
  resetCustomizations: () => void;
}

const MusicContext = createContext<MusicContextValue | null>(null);

const FADE_IN_MS = 950;
const FADE_OUT_MS = 850;
const PAUSE_FADE_MS = 450;
const SLIDE_DEBOUNCE_MS = 100;
const CANDIDATE_STALL_MS = 4500;

export function MusicProvider({ children }: { children: ReactNode }) {
  const {
    enabled: globalAudioEnabled,
    startFallbackSynth,
    stopFallbackSynth,
  } = useSound();

  const [report, setReport] = useState<WrappedReport | null>(null);
  const [activeChapter, setActiveChapterState] = useState<SlideChapterId>("cover");
  const [overrides, setOverrides] = useState<Partial<Record<SlideChapterId, MusicTrack>>>({});
  const [preselectedOurSong, setPreselectedOurSongState] = useState<MusicTrack | null>(null);

  const [musicPlaying, setMusicPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [autoSwitch, setAutoSwitch] = useState(true);
  const [needsUserGesture, setNeedsUserGesture] = useState(false);
  const [usingSynthFallback, setUsingSynthFallback] = useState(false);
  const [volume, setVolumeState] = useState(0.75);

  const basePlan = useMemo(
    () => (report ? buildSoundtrackPlan(report) : null),
    [report],
  );

  const plan = useMemo<SoundtrackPlan | null>(() => {
    if (!basePlan) return null;
    const merged = { ...basePlan.assignments };
    for (const ch of SLIDE_CHAPTER_ORDER) {
      const override =
        overrides[ch] ?? (ch === "cover" ? preselectedOurSong ?? undefined : undefined);
      if (override) {
        const prev = merged[ch];
        const alts = [override, ...prev.alternatives.filter((t) => t.id !== override.id)];
        merged[ch] = {
          ...prev,
          track: override,
          alternatives: alts,
          matchReason:
            overrides[ch] || (ch === "cover" && preselectedOurSong)
              ? "Custom pick · Your Mixtape"
              : prev.matchReason,
        };
      }
    }
    return { ...basePlan, assignments: merged };
  }, [basePlan, overrides, preselectedOurSong]);

  const activeAssignment = plan ? plan.assignments[activeChapter] : null;
  const currentTrack: MusicTrack = useMemo(() => {
    if (activeAssignment) return activeAssignment.track;
    if (preselectedOurSong) return preselectedOurSong;
    return TRACK_CRATE.pinkWhite;
  }, [activeAssignment, preselectedOurSong]);

  // Player & Deck Refs
  const ytRef = useRef<YTNamespace | null>(null);
  const deckARef = useRef<YTPlayer | null>(null);
  const deckBRef = useRef<YTPlayer | null>(null);
  const deckAContainerRef = useRef<HTMLDivElement | null>(null);
  const deckBContainerRef = useRef<HTMLDivElement | null>(null);
  const localAudioRef = useRef<HTMLAudioElement | null>(null);
  const warmupPromiseRef = useRef<Promise<boolean> | null>(null);

  const activeDeckRef = useRef<DeckKey>("A");
  const deckVideoRef = useRef<Record<DeckKey, string | null>>({ A: null, B: null });
  const deckTrackKeyRef = useRef<Record<DeckKey, string | null>>({ A: null, B: null });
  const deckReadyRef = useRef<Record<DeckKey, boolean>>({ A: false, B: false });
  const deckVolumeRef = useRef<Record<FadeTargetKey, number>>({ A: 0, B: 0, local: 0 });
  const pendingLoadRef = useRef<
    Record<DeckKey, { videoId: string; startSeconds: number; autoplay: boolean } | null>
  >({ A: null, B: null });
  const shouldFadeInDeckRef = useRef<Record<DeckKey, boolean>>({ A: false, B: false });
  const cuedKickAttemptedRef = useRef<Record<DeckKey, boolean>>({ A: false, B: false });

  const activeTrackRef = useRef<MusicTrack>(currentTrack);
  activeTrackRef.current = currentTrack;
  const activeChapterRef = useRef<SlideChapterId>(activeChapter);
  activeChapterRef.current = activeChapter;
  const musicPlayingRef = useRef(musicPlaying);
  musicPlayingRef.current = musicPlaying;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const globalAudioEnabledRef = useRef(globalAudioEnabled);
  globalAudioEnabledRef.current = globalAudioEnabled;

  const fallbackIndexRef = useRef<number>(0);
  const loadedTrackKeyRef = useRef<string | null>(null);
  const fadeRafsRef = useRef<Record<FadeTargetKey, number | null>>({
    A: null,
    B: null,
    local: null,
  });
  const switchDebounceRef = useRef<number | null>(null);
  const stallTimerRef = useRef<number | null>(null);
  const localUrlsRef = useRef<Set<string>>(new Set());

  const getDeck = useCallback(
    (key: DeckKey) => (key === "A" ? deckARef.current : deckBRef.current),
    [],
  );

  const clearStallTimer = useCallback(() => {
    if (stallTimerRef.current !== null) {
      window.clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  }, []);

  const targetYtVolume = useCallback(() => {
    if (!globalAudioEnabledRef.current) return 0;
    return Math.round(volumeRef.current * 100);
  }, []);

  const targetLocalVolume = useCallback(() => {
    if (!globalAudioEnabledRef.current) return 0;
    return volumeRef.current;
  }, []);

  const cancelFadeFor = useCallback((target: FadeTargetKey) => {
    const existing = fadeRafsRef.current[target];
    if (existing !== null) {
      window.cancelAnimationFrame(existing);
      fadeRafsRef.current[target] = null;
    }
  }, []);

  const cancelAllFades = useCallback(() => {
    cancelFadeFor("A");
    cancelFadeFor("B");
    cancelFadeFor("local");
  }, [cancelFadeFor]);

  const fadeDeck = useCallback(
    (
      target: FadeTargetKey,
      fromVol: number,
      toVol: number,
      durationMs: number,
      onComplete?: () => void,
    ) => {
      cancelFadeFor(target);

      if (durationMs <= 0 || Math.abs(toVol - fromVol) < 0.001) {
        deckVolumeRef.current[target] = toVol;
        if (target === "local") {
          if (localAudioRef.current) {
            localAudioRef.current.volume = Math.max(0, Math.min(1, toVol));
          }
        } else {
          const deck = getDeck(target);
          if (deck && deckReadyRef.current[target]) {
            try {
              deck.setVolume(Math.round(toVol));
            } catch {
              // ignore
            }
          }
        }
        onComplete?.();
        return;
      }

      const tStart = performance.now();
      const tick = (now: number) => {
        const progress = Math.min(1, (now - tStart) / durationMs);
        const eased = progress * progress * (3 - 2 * progress);
        const current = fromVol + (toVol - fromVol) * eased;
        deckVolumeRef.current[target] = current;

        if (target === "local") {
          if (localAudioRef.current) {
            localAudioRef.current.volume = Math.max(0, Math.min(1, current));
          }
        } else {
          const deck = getDeck(target);
          if (deck && deckReadyRef.current[target]) {
            try {
              deck.setVolume(Math.round(Math.max(0, Math.min(100, current))));
            } catch {
              // ignore
            }
          }
        }

        if (progress < 1) {
          fadeRafsRef.current[target] = window.requestAnimationFrame(tick);
        } else {
          fadeRafsRef.current[target] = null;
          onComplete?.();
        }
      };

      fadeRafsRef.current[target] = window.requestAnimationFrame(tick);
    },
    [cancelFadeFor, getDeck],
  );

  const fadeOutDeckAndPause = useCallback(
    (target: FadeTargetKey, durationMs = FADE_OUT_MS) => {
      if (target === "local") {
        const audio = localAudioRef.current;
        if (!audio || audio.paused) return;
        const startVol = audio.volume;
        fadeDeck("local", startVol, 0, durationMs, () => {
          if (
            !musicPlayingRef.current ||
            activeTrackRef.current.source.kind !== "local"
          ) {
            audio.pause();
          }
        });
        return;
      }

      const deck = getDeck(target);
      if (!deck || !deckReadyRef.current[target]) return;
      let startVol = deckVolumeRef.current[target];
      try {
        const actual = deck.getVolume?.();
        if (typeof actual === "number" && !Number.isNaN(actual)) {
          startVol = actual;
        }
      } catch {
        // fallback to tracked ref
      }
      shouldFadeInDeckRef.current[target] = false;
      fadeDeck(target, startVol, 0, durationMs, () => {
        if (!musicPlayingRef.current || activeDeckRef.current !== target) {
          try {
            deck.pauseVideo();
          } catch {
            // ignore
          }
        }
      });
    },
    [fadeDeck, getDeck],
  );

  const handleTrackMetadataEnrich = useCallback((deck: YTPlayer, videoId: string) => {
    try {
      const data = deck.getVideoData?.();
      const ytTitle = data?.title?.trim();
      const ytAuthor = data?.author?.trim();
      if (!ytTitle) return;
      const track = activeTrackRef.current;
      if (
        track.source.kind === "youtube" &&
        track.source.videoId === videoId &&
        (track.title === "YouTube Track" || track.title === "Untitled YouTube Track")
      ) {
        setOverrides((prev) => ({
          ...prev,
          [activeChapterRef.current]: {
            ...track,
            title: ytTitle,
            artist: ytAuthor || track.artist,
          },
        }));
      }
    } catch {
      // ignore metadata lookup failures
    }
  }, []);

  const triggerSynthFallback = useCallback(() => {
    clearStallTimer();
    setUsingSynthFallback(true);
    setIsBuffering(false);
    setNeedsUserGesture(false);
    if (musicPlayingRef.current && globalAudioEnabledRef.current) {
      startFallbackSynth();
    }
  }, [clearStallTimer, startFallbackSynth]);

  const tryNextFallbackRef = useRef<() => boolean>(() => false);

  const scheduleStallWatchdog = useCallback(
    (expectedDeck: DeckKey) => {
      clearStallTimer();
      stallTimerRef.current = window.setTimeout(() => {
        if (!musicPlayingRef.current || activeDeckRef.current !== expectedDeck) return;
        const deck = getDeck(expectedDeck);
        const state = deck?.getPlayerState?.();

        if (state === 1) {
          // Already playing cleanly
          setIsBuffering(false);
          setNeedsUserGesture(false);
          return;
        }

        if (state === 3) {
          // Actively buffering on slow network: give 3s more before failing over
          stallTimerRef.current = window.setTimeout(() => {
            if (!musicPlayingRef.current || activeDeckRef.current !== expectedDeck) return;
            const st2 = getDeck(expectedDeck)?.getPlayerState?.();
            if (st2 === 1) {
              setIsBuffering(false);
              setNeedsUserGesture(false);
              return;
            }
            if (!tryNextFallbackRef.current()) {
              triggerSynthFallback();
            }
          }, 3000);
          return;
        }

        // State is -1 (UNSTARTED), 2 (PAUSED), or 5 (CUED):
        // Either browser blocked autoplay OR embed failed silently.
        if (state === -1 || state === 2 || state === 5) {
          setIsBuffering(false);
          setNeedsUserGesture(true);
        } else if (!tryNextFallbackRef.current()) {
          triggerSynthFallback();
        }
      }, CANDIDATE_STALL_MS);
    },
    [clearStallTimer, getDeck, triggerSynthFallback],
  );

  const loadDeckVideo = useCallback(
    (key: DeckKey, videoId: string, startSeconds: number, autoplay: boolean) => {
      const deck = getDeck(key);
      const trackKey = `${videoId}:${startSeconds}`;
      const alreadyCued = deckTrackKeyRef.current[key] === trackKey;

      deckVideoRef.current[key] = videoId;
      deckTrackKeyRef.current[key] = trackKey;
      cuedKickAttemptedRef.current[key] = false;

      if (!deck || !deckReadyRef.current[key]) {
        pendingLoadRef.current[key] = { videoId, startSeconds, autoplay };
        return;
      }
      pendingLoadRef.current[key] = null;

      try {
        if (autoplay) {
          cancelFadeFor(key);
          deckVolumeRef.current[key] = 0;
          deck.setVolume(0);
          shouldFadeInDeckRef.current[key] = true;

          const state = deck.getPlayerState?.();
          if (alreadyCued && (state === 5 || state === 2 || state === 1)) {
            deck.playVideo();
            if (state === 1) {
              clearStallTimer();
              shouldFadeInDeckRef.current[key] = false;
              setIsBuffering(false);
              setNeedsUserGesture(false);
              fadeDeck(key, 0, targetYtVolume(), FADE_IN_MS);
            }
          } else {
            deck.loadVideoById({ videoId, startSeconds });
            deck.playVideo();
          }
        } else if (!alreadyCued) {
          deck.cueVideoById({ videoId, startSeconds });
        }
      } catch {
        // handled via onError / watchdog
      }
    },
    [cancelFadeFor, clearStallTimer, fadeDeck, getDeck, targetYtVolume],
  );

  const playYoutubeCandidate = useCallback(
    (videoId: string, startSeconds: number, isRetry = false) => {
      stopFallbackSynth();
      setUsingSynthFallback(false);
      setNeedsUserGesture(false);
      setIsBuffering(true);

      if (localAudioRef.current && !localAudioRef.current.paused) {
        fadeOutDeckAndPause("local", FADE_OUT_MS);
        const targetKey = activeDeckRef.current;
        loadDeckVideo(targetKey, videoId, startSeconds, true);
        scheduleStallWatchdog(targetKey);
        return;
      }

      const prevKey = activeDeckRef.current;
      const nextKey: DeckKey = prevKey === "A" ? "B" : "A";

      if (isRetry) {
        loadDeckVideo(prevKey, videoId, startSeconds, true);
        scheduleStallWatchdog(prevKey);
        return;
      }

      if (deckVideoRef.current[prevKey]) {
        fadeOutDeckAndPause(prevKey, FADE_OUT_MS);
      }

      activeDeckRef.current = nextKey;
      loadDeckVideo(nextKey, videoId, startSeconds, true);
      scheduleStallWatchdog(nextKey);
    },
    [fadeOutDeckAndPause, loadDeckVideo, scheduleStallWatchdog, stopFallbackSynth],
  );

  const tryNextFallback = useCallback((): boolean => {
    const track = activeTrackRef.current;
    if (track.source.kind !== "youtube") return false;
    const candidates = [track.source.videoId, ...(track.source.fallbackIds ?? [])];
    const nextIdx = fallbackIndexRef.current + 1;
    if (nextIdx >= candidates.length) {
      return false;
    }
    fallbackIndexRef.current = nextIdx;
    const fallbackId = candidates[nextIdx];
    const matchedFallback = ALL_CURATED_TRACKS.find(
      (t) => t.source.kind === "youtube" && t.source.videoId === fallbackId,
    );
    const fallbackStart =
      matchedFallback?.source.kind === "youtube"
        ? matchedFallback.source.startSeconds ?? 0
        : 0;

    // If fallback stepped to a different song, update the displayed track title/artist so UI stays truthful
    if (matchedFallback && matchedFallback.id !== track.id) {
      const ch = activeChapterRef.current;
      const syncedTrack: MusicTrack = {
        ...matchedFallback,
        source: {
          kind: "youtube",
          videoId: fallbackId,
          startSeconds: fallbackStart,
          fallbackIds: candidates.slice(nextIdx + 1),
        },
      };
      loadedTrackKeyRef.current = `yt:${fallbackId}:${fallbackStart}`;
      setOverrides((prev) => ({ ...prev, [ch]: syncedTrack }));
    }

    playYoutubeCandidate(fallbackId, fallbackStart, true);
    return true;
  }, [playYoutubeCandidate]);

  tryNextFallbackRef.current = tryNextFallback;

  const ensureYtPlayers = useCallback((): Promise<boolean> => {
    if (deckARef.current && deckBRef.current) return Promise.resolve(true);
    if (warmupPromiseRef.current) return warmupPromiseRef.current;

    const promise = (async () => {
      try {
        const YT = await loadYouTubeIframeApi(6000);
        ytRef.current = YT;

        const createDeck = (key: DeckKey, el: HTMLDivElement | null) => {
          if (!el) return null;
          return new YT.Player(el, {
            height: "200",
            width: "200",
            playerVars: {
              autoplay: 0,
              controls: 0,
              disablekb: 1,
              fs: 0,
              iv_load_policy: 3,
              modestbranding: 1,
              playsinline: 1,
              rel: 0,
              origin: typeof window !== "undefined" ? window.location.origin : undefined,
            },
            events: {
              onReady: (ev) => {
                deckReadyRef.current[key] = true;
                ev.target.setVolume(0);
                deckVolumeRef.current[key] = 0;

                const pending = pendingLoadRef.current[key];
                if (pending) {
                  pendingLoadRef.current[key] = null;
                  if (pending.autoplay && musicPlayingRef.current) {
                    shouldFadeInDeckRef.current[key] = true;
                    ev.target.loadVideoById({
                      videoId: pending.videoId,
                      startSeconds: pending.startSeconds,
                    });
                    ev.target.playVideo();
                  } else {
                    ev.target.cueVideoById({
                      videoId: pending.videoId,
                      startSeconds: pending.startSeconds,
                    });
                  }
                }
              },
              onStateChange: (ev) => {
                // Prevent inactive or stopped decks from leaking audio after slide transitions
                if (!musicPlayingRef.current || key !== activeDeckRef.current) {
                  if (ev.data === YT.PlayerState.PLAYING) {
                    if (!musicPlayingRef.current || fadeRafsRef.current[key] === null) {
                      try {
                        ev.target.setVolume(0);
                        ev.target.pauseVideo();
                      } catch {
                        // ignore
                      }
                    }
                  }
                  return;
                }
                const st = ev.data;
                if (st === YT.PlayerState.PLAYING) {
                  clearStallTimer();
                  setIsBuffering(false);
                  setNeedsUserGesture(false);
                  setUsingSynthFallback(false);

                  if (shouldFadeInDeckRef.current[key]) {
                    shouldFadeInDeckRef.current[key] = false;
                    ev.target.setVolume(0);
                    deckVolumeRef.current[key] = 0;
                    fadeDeck(key, 0, targetYtVolume(), FADE_IN_MS);
                  } else if (fadeRafsRef.current[key] === null) {
                    const target = targetYtVolume();
                    ev.target.setVolume(target);
                    deckVolumeRef.current[key] = target;
                  }

                  const vid = deckVideoRef.current[key];
                  if (vid) handleTrackMetadataEnrich(ev.target, vid);
                } else if (st === YT.PlayerState.BUFFERING) {
                  setIsBuffering(true);
                } else if (
                  (st === YT.PlayerState.CUED || st === YT.PlayerState.PAUSED) &&
                  musicPlayingRef.current &&
                  shouldFadeInDeckRef.current[key] &&
                  !cuedKickAttemptedRef.current[key]
                ) {
                  cuedKickAttemptedRef.current[key] = true;
                  try {
                    ev.target.playVideo();
                  } catch {
                    // watchdog handles if blocked
                  }
                } else if (st === YT.PlayerState.ENDED) {
                  const track = activeTrackRef.current;
                  // On the final Story slide ("archetype"), stop instead of looping endlessly
                  if (activeChapterRef.current === "archetype") {
                    musicPlayingRef.current = false;
                    setMusicPlaying(false);
                    setIsBuffering(false);
                    clearStallTimer();
                    return;
                  }
                  if (track.source.kind === "youtube" && musicPlayingRef.current) {
                    shouldFadeInDeckRef.current[key] = true;
                    ev.target.setVolume(0);
                    ev.target.loadVideoById({
                      videoId: deckVideoRef.current[key] || track.source.videoId,
                      startSeconds: track.source.startSeconds ?? 0,
                    });
                  }
                }
              },
              onError: () => {
                if (key !== activeDeckRef.current) return;
                clearStallTimer();
                if (!tryNextFallbackRef.current()) {
                  triggerSynthFallback();
                }
              },
            },
          });
        };

        if (!deckARef.current) {
          deckARef.current = createDeck("A", deckAContainerRef.current);
        }
        if (!deckBRef.current) {
          deckBRef.current = createDeck("B", deckBContainerRef.current);
        }
        return Boolean(deckARef.current && deckBRef.current);
      } catch {
        warmupPromiseRef.current = null;
        triggerSynthFallback();
        return false;
      }
    })();

    warmupPromiseRef.current = promise;
    return promise;
  }, [clearStallTimer, fadeDeck, handleTrackMetadataEnrich, targetYtVolume, triggerSynthFallback]);

  // Eagerly warm up YouTube IFrame API + Deck A/B right after initial paint
  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId: number | null = null;
    let timerId: number | null = null;

    const warm = () => {
      void ensureYtPlayers().then((ok) => {
        if (!ok || musicPlayingRef.current) return;
        const track = activeTrackRef.current;
        if (track.source.kind === "youtube" && !deckVideoRef.current.A) {
          loadDeckVideo("A", track.source.videoId, track.source.startSeconds ?? 0, false);
        }
      });
    };

    if (w.requestIdleCallback) {
      idleId = w.requestIdleCallback(warm, { timeout: 600 });
    } else {
      timerId = window.setTimeout(warm, 200);
    }

    return () => {
      if (idleId !== null && w.cancelIdleCallback) w.cancelIdleCallback(idleId);
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [ensureYtPlayers, loadDeckVideo]);

  const playTrackNow = useCallback(
    async (track: MusicTrack, forceReload = false) => {
      if (!forceReload) {
        fallbackIndexRef.current = 0;
      }
      const trackKey =
        track.source.kind === "youtube"
          ? `yt:${track.source.videoId}:${track.source.startSeconds ?? 0}`
          : `local:${track.source.objectUrl}`;

      if (!forceReload && loadedTrackKeyRef.current === trackKey && !usingSynthFallback) {
        if (track.source.kind === "local" && localAudioRef.current) {
          const audio = localAudioRef.current;
          cancelFadeFor("local");
          audio.volume = 0;
          try {
            await audio.play();
            setNeedsUserGesture(false);
            fadeDeck("local", 0, targetLocalVolume(), FADE_IN_MS);
          } catch {
            setNeedsUserGesture(true);
          }
        } else {
          const key = activeDeckRef.current;
          const deck = getDeck(key);
          if (deck && deckReadyRef.current[key]) {
            cancelFadeFor(key);
            deck.setVolume(0);
            deckVolumeRef.current[key] = 0;
            shouldFadeInDeckRef.current[key] = true;
            setNeedsUserGesture(false);
            setIsBuffering(true);
            deck.playVideo();
            if (deck.getPlayerState?.() === 1) {
              clearStallTimer();
              shouldFadeInDeckRef.current[key] = false;
              setIsBuffering(false);
              fadeDeck(key, 0, targetYtVolume(), FADE_IN_MS);
            } else {
              scheduleStallWatchdog(key);
            }
          }
        }
        return;
      }

      loadedTrackKeyRef.current = trackKey;

      if (track.source.kind === "local") {
        clearStallTimer();
        stopFallbackSynth();
        setUsingSynthFallback(false);
        setIsBuffering(false);
        const audio = localAudioRef.current;
        if (!audio) return;
        if (deckVideoRef.current[activeDeckRef.current]) {
          fadeOutDeckAndPause(activeDeckRef.current, FADE_OUT_MS);
        }
        audio.src = track.source.objectUrl;
        audio.loop = true;
        audio.volume = 0;
        deckVolumeRef.current.local = 0;
        try {
          await audio.play();
          setNeedsUserGesture(false);
          fadeDeck("local", 0, targetLocalVolume(), FADE_IN_MS);
        } catch {
          setNeedsUserGesture(true);
        }
        return;
      }

      const ready = await ensureYtPlayers();
      if (!ready) return;
      playYoutubeCandidate(track.source.videoId, track.source.startSeconds ?? 0, forceReload);
    },
    [
      cancelFadeFor,
      clearStallTimer,
      ensureYtPlayers,
      fadeDeck,
      fadeOutDeckAndPause,
      getDeck,
      playYoutubeCandidate,
      scheduleStallWatchdog,
      stopFallbackSynth,
      targetLocalVolume,
      targetYtVolume,
      usingSynthFallback,
    ],
  );

  // Cue next slide's YouTube video on the idle deck for instant crossfades
  const preCueNextChapter = useCallback(() => {
    if (!plan || !autoSwitch) return;
    const idx = SLIDE_CHAPTER_ORDER.indexOf(activeChapter);
    if (idx < 0 || idx >= SLIDE_CHAPTER_ORDER.length - 1) return;
    const nextChapter = SLIDE_CHAPTER_ORDER[idx + 1];
    const nextTrack = plan.assignments[nextChapter]?.track;
    if (!nextTrack || nextTrack.source.kind !== "youtube") return;
    const idleKey: DeckKey = activeDeckRef.current === "A" ? "B" : "A";
    loadDeckVideo(
      idleKey,
      nextTrack.source.videoId,
      nextTrack.source.startSeconds ?? 0,
      false,
    );
  }, [activeChapter, autoSwitch, loadDeckVideo, plan]);

  // React to active track / playing changes with 100ms rapid-skip debounce
  useEffect(() => {
    if (!musicPlaying) return;
    if (switchDebounceRef.current !== null) {
      window.clearTimeout(switchDebounceRef.current);
    }
    switchDebounceRef.current = window.setTimeout(() => {
      void playTrackNow(currentTrack);
      preCueNextChapter();
    }, SLIDE_DEBOUNCE_MS);

    return () => {
      if (switchDebounceRef.current !== null) {
        window.clearTimeout(switchDebounceRef.current);
      }
    };
  }, [currentTrack, musicPlaying, playTrackNow, preCueNextChapter]);

  // Sync mute / volume slider changes immediately
  useEffect(() => {
    const ytVol = targetYtVolume();
    const localVol = targetLocalVolume();

    const activeKey = activeDeckRef.current;
    const activeDeck = getDeck(activeKey);
    if (activeDeck && deckReadyRef.current[activeKey]) {
      cancelFadeFor(activeKey);
      shouldFadeInDeckRef.current[activeKey] = false;
      deckVolumeRef.current[activeKey] = ytVol;
      try {
        activeDeck.setVolume(ytVol);
      } catch {
        // ignore
      }
    }
    if (localAudioRef.current) {
      cancelFadeFor("local");
      deckVolumeRef.current.local = localVol;
      localAudioRef.current.volume = localVol;
    }

    if (!globalAudioEnabled) {
      stopFallbackSynth();
    } else if (usingSynthFallback && musicPlaying) {
      startFallbackSynth();
    }
  }, [
    cancelFadeFor,
    getDeck,
    globalAudioEnabled,
    musicPlaying,
    startFallbackSynth,
    stopFallbackSynth,
    targetLocalVolume,
    targetYtVolume,
    usingSynthFallback,
    volume,
  ]);

  // Cleanup on unmount
  useEffect(() => {
    const urls = localUrlsRef.current;
    return () => {
      cancelAllFades();
      clearStallTimer();
      if (switchDebounceRef.current !== null) window.clearTimeout(switchDebounceRef.current);
      try {
        deckARef.current?.destroy();
        deckBRef.current?.destroy();
      } catch {
        // ignore
      }
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, [cancelAllFades, clearStallTimer]);

  const startMusic = useCallback(() => {
    musicPlayingRef.current = true;
    setMusicPlaying(true);
    setNeedsUserGesture(false);
    void ensureYtPlayers();
  }, [ensureYtPlayers]);

  /**
   * Called synchronously from a user tap (e.g. "Tap ▶ to drop the needle" or Play button)
   * so browser autoplay gesture unlocks immediately on the active deck.
   */
  const resumePlayback = useCallback(() => {
    musicPlayingRef.current = true;
    setMusicPlaying(true);
    setNeedsUserGesture(false);

    const track = activeTrackRef.current;
    if (track.source.kind === "local" && localAudioRef.current) {
      const audio = localAudioRef.current;
      audio.volume = 0;
      void audio
        .play()
        .then(() => {
          fadeDeck("local", 0, targetLocalVolume(), FADE_IN_MS);
        })
        .catch(() => {
          setNeedsUserGesture(true);
        });
      return;
    }

    const key = activeDeckRef.current;
    const deck = getDeck(key);
    if (deck && deckReadyRef.current[key] && deckVideoRef.current[key]) {
      try {
        cancelFadeFor(key);
        deck.unMute?.();
        deck.setVolume(0);
        deckVolumeRef.current[key] = 0;
        shouldFadeInDeckRef.current[key] = true;
        setIsBuffering(true);
        deck.playVideo();
        if (deck.getPlayerState?.() === 1) {
          clearStallTimer();
          shouldFadeInDeckRef.current[key] = false;
          setIsBuffering(false);
          fadeDeck(key, 0, targetYtVolume(), FADE_IN_MS);
        } else {
          scheduleStallWatchdog(key);
        }
        return;
      } catch {
        // fall through to reload
      }
    }

    void ensureYtPlayers().then((ok) => {
      if (ok && musicPlayingRef.current) {
        void playTrackNow(activeTrackRef.current, true);
      }
    });
  }, [
    cancelFadeFor,
    clearStallTimer,
    ensureYtPlayers,
    fadeDeck,
    getDeck,
    playTrackNow,
    scheduleStallWatchdog,
    targetLocalVolume,
    targetYtVolume,
  ]);

  const pauseMusic = useCallback(() => {
    musicPlayingRef.current = false;
    setMusicPlaying(false);
    setIsBuffering(false);
    setNeedsUserGesture(false);
    clearStallTimer();
    if (switchDebounceRef.current !== null) {
      window.clearTimeout(switchDebounceRef.current);
      switchDebounceRef.current = null;
    }
    stopFallbackSynth();

    fadeOutDeckAndPause("local", PAUSE_FADE_MS);
    fadeOutDeckAndPause("A", PAUSE_FADE_MS);
    fadeOutDeckAndPause("B", PAUSE_FADE_MS);
  }, [clearStallTimer, fadeOutDeckAndPause, stopFallbackSynth]);

  const toggleMusic = useCallback(() => {
    if (musicPlayingRef.current) {
      pauseMusic();
    } else {
      resumePlayback();
    }
  }, [pauseMusic, resumePlayback]);

  const setActiveChapter = useCallback(
    (chapter: SlideChapterId) => {
      if (!autoSwitch) return;
      setActiveChapterState(chapter);
    },
    [autoSwitch],
  );

  const setActiveSlideIndex = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(7, index));
      const chapter = SLIDE_CHAPTER_ORDER[clamped] ?? "cover";
      if (autoSwitch) {
        setActiveChapterState(chapter);
      }
    },
    [autoSwitch],
  );

  const syncReport = useCallback(
    (nextReport: WrappedReport | null) => {
      setReport(nextReport);
      setOverrides({});
      loadedTrackKeyRef.current = null;
      if (nextReport) {
        setActiveChapterState("cover");
        const nextPlan = buildSoundtrackPlan(nextReport);
        const firstTrack = nextPlan.assignments.cover.track;
        if (firstTrack.source.kind === "youtube" && !musicPlayingRef.current) {
          const idleKey: DeckKey = activeDeckRef.current === "A" ? "B" : "A";
          loadDeckVideo(
            idleKey,
            firstTrack.source.videoId,
            firstTrack.source.startSeconds ?? 0,
            false,
          );
        }
      }
    },
    [loadDeckVideo],
  );

  const setVolume = useCallback((vol: number) => {
    setVolumeState(Math.max(0, Math.min(1, vol)));
  }, []);

  const toggleAutoSwitch = useCallback(() => {
    setAutoSwitch((prev) => !prev);
  }, []);

  const registerLocalUrlIfNeeded = useCallback((track: MusicTrack) => {
    if (track.source.kind === "local") {
      localUrlsRef.current.add(track.source.objectUrl);
    }
  }, []);

  const setChapterTrack = useCallback(
    (chapter: SlideChapterId, track: MusicTrack) => {
      registerLocalUrlIfNeeded(track);
      setOverrides((prev) => ({ ...prev, [chapter]: track }));
      loadedTrackKeyRef.current = null;
      if (chapter === activeChapterRef.current && musicPlayingRef.current) {
        void playTrackNow(track);
      }
    },
    [playTrackNow, registerLocalUrlIfNeeded],
  );

  const applyGlobalTrack = useCallback(
    (track: MusicTrack) => {
      registerLocalUrlIfNeeded(track);
      const next: Partial<Record<SlideChapterId, MusicTrack>> = {};
      for (const ch of SLIDE_CHAPTER_ORDER) {
        next[ch] = track;
      }
      setOverrides(next);
      loadedTrackKeyRef.current = null;
      if (musicPlayingRef.current) {
        void playTrackNow(track);
      }
    },
    [playTrackNow, registerLocalUrlIfNeeded],
  );

  const cycleAlternative = useCallback(
    (targetChapter?: SlideChapterId) => {
      const ch = targetChapter ?? activeChapterRef.current;
      const assignment = plan?.assignments[ch];
      if (!assignment || assignment.alternatives.length < 2) return;
      const currentId = assignment.track.id;
      const idx = assignment.alternatives.findIndex((t) => t.id === currentId);
      const nextTrack =
        assignment.alternatives[(idx + 1) % assignment.alternatives.length];
      setChapterTrack(ch, nextTrack);
    },
    [plan, setChapterTrack],
  );

  const setPreselectedOurSong = useCallback(
    (track: MusicTrack | null) => {
      if (track) registerLocalUrlIfNeeded(track);
      setPreselectedOurSongState(track);
      if (track?.source.kind === "youtube") {
        const idleKey: DeckKey = activeDeckRef.current === "A" ? "B" : "A";
        loadDeckVideo(idleKey, track.source.videoId, track.source.startSeconds ?? 0, false);
      }
    },
    [loadDeckVideo, registerLocalUrlIfNeeded],
  );

  const resetCustomizations = useCallback(() => {
    setOverrides({});
    setPreselectedOurSongState(null);
    loadedTrackKeyRef.current = null;
  }, []);

  return (
    <MusicContext.Provider
      value={{
        plan,
        activeChapter,
        activeAssignment,
        currentTrack,
        musicPlaying,
        isBuffering,
        autoSwitch,
        needsUserGesture,
        usingSynthFallback,
        volume,
        preselectedOurSong,
        setActiveChapter,
        setActiveSlideIndex,
        syncReport,
        startMusic,
        resumePlayback,
        pauseMusic,
        toggleMusic,
        setVolume,
        toggleAutoSwitch,
        cycleAlternative,
        setChapterTrack,
        applyGlobalTrack,
        setPreselectedOurSong,
        resetCustomizations,
      }}
    >
      {children}
      {/* Dual-Deck YouTube IFrame Players + Local Audio Element */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 right-0 z-0 h-[200px] w-[200px] overflow-hidden opacity-[0.01]"
      >
        <div ref={deckAContainerRef} />
        <div ref={deckBContainerRef} />
        <audio ref={localAudioRef} preload="auto" />
      </div>
      <span className="sr-only" data-chapter-label={CHAPTER_LABELS[activeChapter]} />
    </MusicContext.Provider>
  );
}

export function useMusic() {
  const ctx = useContext(MusicContext);
  if (!ctx) {
    throw new Error("useMusic must be used inside MusicProvider");
  }
  return ctx;
}
