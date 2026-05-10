/** Paths relative to site root (served by run.py). */
export const BGM_TRACKS = Array.from({ length: 9 }, (_, i) =>
  encodeURI(`BGM/Music (${i + 1}).mp3`),
);

/**
 * Background playlist: random first track, then sequential loop through `BGM/Music (1–9).mp3`.
 * Must call `startSession()` from a user gesture (e.g. Play) so playback is allowed.
 */
export function createBgmPlayer() {
  const audio = new Audio();
  audio.preload = "auto";
  audio.volume = 0.38;

  let trackIndex = 0;
  /** True after Play until quit to menu */
  let sessionActive = false;

  function loadTrack(i) {
    trackIndex = ((i % BGM_TRACKS.length) + BGM_TRACKS.length) % BGM_TRACKS.length;
    audio.src = BGM_TRACKS[trackIndex];
  }

  audio.addEventListener("ended", () => {
    if (!sessionActive) return;
    loadTrack(trackIndex + 1);
    void audio.play().catch(() => {});
  });

  return {
    /**
     * @returns {Promise<void>}
     */
    startSession() {
      sessionActive = true;
      loadTrack(Math.floor(Math.random() * BGM_TRACKS.length));
      return audio.play();
    },

    pausePlayback() {
      if (!sessionActive) return;
      audio.pause();
    },

    /**
     * @returns {Promise<void>|undefined}
     */
    resumePlayback() {
      if (!sessionActive) return undefined;
      return audio.play();
    },

    stopSession() {
      sessionActive = false;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    },
  };
}
