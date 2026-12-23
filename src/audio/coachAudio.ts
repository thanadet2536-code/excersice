import { createAudioPlayer, preload, setAudioModeAsync } from "expo-audio";
import type { AudioPlayer } from "expo-audio";
import * as Speech from "expo-speech";
import { coachPersonaConfig, pickBestThaiVoice, resolveText, toSpeech } from "../domain";
import type { Profile } from "../domain";

export type CueSoundKind = "tick" | "start" | "done";

export interface ThaiVoiceInfo {
  identifier: string;
  name: string;
  language: string;
  quality?: string;
}

const SOUND_SOURCES: Record<CueSoundKind, number> = {
  tick: require("../../assets/sounds/tick.wav"),
  start: require("../../assets/sounds/start.wav"),
  done: require("../../assets/sounds/done.wav"),
};

let cachedThaiVoices: ThaiVoiceInfo[] | null = null;
const playerCache: Partial<Record<CueSoundKind, AudioPlayer>> = {};
let soundsPreloaded = false;

export async function getThaiVoices(): Promise<ThaiVoiceInfo[]> {
  if (cachedThaiVoices) return cachedThaiVoices;
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    if (!Array.isArray(voices)) return [];
    const thai = voices
      .filter((v) => /^th/i.test(v.language))
      .map((v) => ({
        identifier: v.identifier,
        name: v.name || v.identifier,
        language: v.language,
        quality: v.quality ? String(v.quality) : undefined,
      }));
    cachedThaiVoices = thai;
    return thai;
  } catch {
    return [];
  }
}

export async function configureCoachAudioMode(playInSilentMode: boolean): Promise<void> {
  try {
    await setAudioModeAsync({
      playsInSilentMode: playInSilentMode,
      interruptionMode: "mixWithOthers",
      allowsRecording: false,
      shouldPlayInBackground: false,
      shouldRouteThroughEarpiece: false,
    });
  } catch {
    // Ignore on platforms/simulators that reject audio mode configuration
  }
  if (!soundsPreloaded) {
    soundsPreloaded = true;
    Object.values(SOUND_SOURCES).forEach((src) => {
      preload(src).catch(() => {});
    });
  }
}

function getOrCreatePlayer(kind: CueSoundKind): AudioPlayer | null {
  if (playerCache[kind]) return playerCache[kind] ?? null;
  try {
    const player = createAudioPlayer(SOUND_SOURCES[kind]);
    player.volume = kind === "tick" ? 0.65 : 0.85;
    playerCache[kind] = player;
    return player;
  } catch {
    return null;
  }
}

export function playCueSound(kind: CueSoundKind, enabled: boolean): void {
  if (!enabled) return;
  const player = getOrCreatePlayer(kind);
  if (!player) return;
  try {
    player
      .seekTo(0)
      .then(() => {
        try {
          player.play();
        } catch {
          // Safe fallback
        }
      })
      .catch(() => {
        try {
          player.play();
        } catch {
          // Safe fallback
        }
      });
  } catch {
    // Ignore transient playback failures
  }
}

export function speakCoach(
  text: string,
  profile: Profile,
  opts?: {
    priority?: boolean;
    muted?: boolean;
    ignoreTtsSetting?: boolean;
    voiceIdOverride?: string | null;
    onStart?: () => void;
    onDone?: () => void;
  },
): void {
  if (opts?.muted) return;
  if (!opts?.ignoreTtsSetting && !profile.settings.tts) return;

  const cleaned = toSpeech(resolveText(text, profile));
  if (!cleaned) return;

  const persona = coachPersonaConfig(profile.settings.coachPersona);
  const preferredId = opts?.voiceIdOverride !== undefined ? opts.voiceIdOverride : profile.settings.voiceId;
  const bestVoice = pickBestThaiVoice(cachedThaiVoices ?? [], preferredId);

  if (opts?.priority) {
    try {
      Speech.stop();
    } catch {
      // Safe fallback
    }
  }

  try {
    Speech.speak(cleaned, {
      language: "th-TH",
      voice: bestVoice?.identifier,
      pitch: persona.pitch,
      rate: profile.settings.ttsRate,
      useApplicationAudioSession: false,
      onStart: opts?.onStart,
      onDone: opts?.onDone,
      onStopped: opts?.onDone,
      onError: () => opts?.onDone?.(),
    });
  } catch {
    opts?.onDone?.();
  }
}

export function stopCoachSpeech(): void {
  try {
    Speech.stop();
  } catch {
    // Safe fallback
  }
}
