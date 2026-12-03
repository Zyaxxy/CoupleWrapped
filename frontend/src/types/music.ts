export type VibePaletteId =
  | "nocturnal_rnb"
  | "electric_crush"
  | "dream_romance"
  | "sunny_groove"
  | "cheeky_indie"
  | "chaos_pop"
  | "golden_nostalgia";

export type SlideChapterId =
  | "cover"
  | "big_picture"
  | "obsession"
  | "word_tracker"
  | "laugh_meter"
  | "night_owl"
  | "funny_chaos"
  | "archetype"
  | "bento";

export type TrackSource =
  | {
      kind: "youtube";
      videoId: string;
      fallbackIds?: string[];
      startSeconds?: number;
    }
  | {
      kind: "local";
      objectUrl: string;
      fileName: string;
    };

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  source: TrackSource;
  moodTag: string;
  accentColor: string;
  thumbnailUrl?: string;
}

export interface SlideTrackAssignment {
  chapter: SlideChapterId;
  slideIndex: number;
  chapterLabel: string;
  matchReason: string;
  track: MusicTrack;
  alternatives: MusicTrack[];
}

export interface SoundtrackPlan {
  paletteId: VibePaletteId;
  paletteName: string;
  paletteTagline: string;
  assignments: Record<SlideChapterId, SlideTrackAssignment>;
}

export interface ResolvedYoutubeTrack {
  video_id: string;
  title: string;
  author_name: string;
  thumbnail_url: string;
}

export interface YoutubeSearchItem {
  video_id: string;
  title: string;
  author_name: string;
  duration_text: string | null;
  thumbnail_url: string;
}

export interface YoutubeSearchResponse {
  results: YoutubeSearchItem[];
  warning: string | null;
}
