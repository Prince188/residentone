/**
 * @fileoverview Web Audio API synthesizer and desktop notification helper.
 * Generates UI chimes, looping intercom ring tones, and urgent alert tones
 * without bundling audio asset files. Also persists global mute state in
 * `localStorage` and wraps the browser Notification API for desktop alerts.
 */

// Web Audio API Sound Engine for ResidentOne

let audioCtx = null;
let intercomInterval = null;
let isIntercomPlaying = false;

// Audio Mute State with localStorage persistence
const MUTE_STORAGE_KEY = "residentone_audio_muted";
let isMutedState = typeof window !== "undefined" ? localStorage.getItem(MUTE_STORAGE_KEY) === "true" : false;

const soundListeners = new Set();

/** Broadcasts mute-state changes to all registered subscribers. */
function notifyMuteChange() {
  soundListeners.forEach((listener) => listener(isMutedState));
}

/**
 * Lazily retrieves or creates the singleton `AudioContext`.
 * Only instantiates or resumes when `userInitiated` is true to satisfy browser
 * autoplay policies; returns `null` during SSR or if Web Audio is unavailable.
 */
function getAudioContext(userInitiated = false) {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    if (!userInitiated) return null;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      try {
        audioCtx = new AudioContextClass();
      } catch {
        return null;
      }
    }
  }
  if (audioCtx && audioCtx.state === "suspended" && userInitiated) {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

// Unlock audio context on first user gesture so later socket/background chimes can play
if (typeof window !== "undefined") {
  const unlockAudio = () => {
    const ctx = getAudioContext(true);
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    window.removeEventListener("click", unlockAudio);
    window.removeEventListener("keydown", unlockAudio);
    window.removeEventListener("touchstart", unlockAudio);
  };
  window.addEventListener("click", unlockAudio, { passive: true, once: true });
  window.addEventListener("keydown", unlockAudio, { passive: true, once: true });
  window.addEventListener("touchstart", unlockAudio, { passive: true, once: true });
}

/**
 * Synthesizes a single bell/tone note with gentle attack and decay
 */
function playTone(freq, startTime, duration, type = "sine", gainLevel = 0.3) {
  const ctx = getAudioContext(true);
  if (!ctx || isMutedState) return;

  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(gainLevel, startTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  } catch (err) {
    console.warn("Audio playback failed:", err);
  }
}

/**
 * Plays a single two-tone intercom doorbell chime
 */
function playDoorbellChime() {
  const ctx = getAudioContext(true);
  if (!ctx || isMutedState) return;

  const now = ctx.currentTime;
  // Tone 1: High E5 (659.25 Hz)
  playTone(659.25, now, 0.4, "sine", 0.4);
  playTone(1318.5, now, 0.3, "triangle", 0.1); // Harmonic

  // Tone 2: Warm C5 (523.25 Hz)
  playTone(523.25, now + 0.35, 0.6, "sine", 0.45);
  playTone(1046.5, now + 0.35, 0.4, "triangle", 0.1); // Harmonic
}

export const sound = {
  /**
   * Start looping the intercom ring tone (plays every 3.2 seconds).
   * No-ops if an intercom ring is already active so intervals do not stack.
   */
  playIntercomRing: () => {
    if (isIntercomPlaying) return;
    isIntercomPlaying = true;
    playDoorbellChime();

    if (intercomInterval) clearInterval(intercomInterval);
    intercomInterval = setInterval(() => {
      if (isIntercomPlaying) {
        playDoorbellChime();
      }
    }, 3200);
  },

  /**
   * Stop the looping intercom ring tone immediately
   */
  stopIntercomRing: () => {
    isIntercomPlaying = false;
    if (intercomInterval) {
      clearInterval(intercomInterval);
      intercomInterval = null;
    }
  },

  /**
   * Soft 2-tone notification chime for general alerts and notices
   */
  playNotification: () => {
    const ctx = getAudioContext(true);
    if (!ctx || isMutedState) return;

    const now = ctx.currentTime;
    playTone(587.33, now, 0.2, "sine", 0.3); // D5
    playTone(880, now + 0.15, 0.35, "sine", 0.35); // A5
  },

  /**
   * Upbeat 3-note harmonic chime for success actions (check-in, approval, payments)
   */
  playSuccess: () => {
    const ctx = getAudioContext(true);
    if (!ctx || isMutedState) return;

    const now = ctx.currentTime;
    playTone(523.25, now, 0.18, "sine", 0.3); // C5
    playTone(659.25, now + 0.12, 0.18, "sine", 0.35); // E5
    playTone(783.99, now + 0.24, 0.4, "sine", 0.4); // G5
  },

  /**
   * Alert tone for high-priority or urgent warnings
   */
  playAlert: () => {
    const ctx = getAudioContext(true);
    if (!ctx || isMutedState) return;

    const now = ctx.currentTime;
    playTone(880, now, 0.15, "sawtooth", 0.25);
    playTone(660, now + 0.18, 0.25, "sawtooth", 0.25);
  },

  /**
   * Mute / Unmute Controls (persisted under `residentone_audio_muted`)
   */
  isMuted: () => isMutedState,

  /**
   * Updates global mute state, persists it to `localStorage`, stops any active
   * intercom ring immediately when muting, and notifies subscribers.
   */
  setMuted: (muted) => {
    isMutedState = Boolean(muted);
    if (typeof window !== "undefined") {
      localStorage.setItem(MUTE_STORAGE_KEY, String(isMutedState));
    }
    if (isMutedState) {
      sound.stopIntercomRing();
    }
    notifyMuteChange();
  },

  /** Inverts the current mute state and returns the new boolean value. */
  toggleMute: () => {
    sound.setMuted(!isMutedState);
    return isMutedState;
  },

  /**
   * Subscribes a callback to mute-state updates and returns an unsubscribe function.
   */
  subscribeMute: (callback) => {
    soundListeners.add(callback);
    return () => soundListeners.delete(callback);
  },

  /**
   * Desktop Push Notifications
   */
  /**
   * Requests browser notification permission when still `"default"`, otherwise
   * returns the existing permission state (or `"denied"` if unsupported/SSR).
   */
  requestDesktopPermission: async () => {
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        return await Notification.requestPermission();
      }
      return Notification.permission;
    }
    return "denied";
  },

  /**
   * Displays a native desktop notification when permission is `"granted"`.
   * Clicking the notification focuses the tab, runs `onClick`, and closes it.
   * Returns the created `Notification` instance or `null` if unavailable/blocked.
   */
  showDesktopNotification: (title, body = "", options = {}, onClick = null) => {
    if (typeof window === "undefined" || !("Notification" in window)) return null;
    if (Notification.permission !== "granted") return null;

    try {
      const notif = new Notification(title, {
        body,
        icon: "/logo192.png",
        badge: "/favicon.ico",
        vibrate: [200, 100, 200],
        ...options,
      });

      if (onClick) {
        notif.onclick = () => {
          window.focus();
          onClick();
          notif.close();
        };
      }
      return notif;
    } catch (err) {
      console.warn("Desktop notification failed:", err);
      return null;
    }
  },
};

export default sound;
