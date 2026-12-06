// =====================================================
// Audio: sound effects + background music
// Everything is generated with the Web Audio API,
// so there are no sound files to download or manage.
// =====================================================

const Sound = (() => {
  let ac = null;        // AudioContext (created on first click/tap - browsers require this)
  let sfxGain = null;   // volume for sound effects
  let musicGain = null; // volume for music
  let noiseBuffer = null;

  let sfxOn = loadSetting("goldMinerSfx", true);
  let musicOn = loadSetting("goldMinerMusic", true);

  const SFX_VOLUME = 0.5;
  const MUSIC_VOLUME = 0.14;

  function loadSetting(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      if (v === "1") return true;
      if (v === "0") return false;
      return fallback;
    } catch (e) {
      return fallback;
    }
  }

  function saveSetting(key, value) {
    try { localStorage.setItem(key, value ? "1" : "0"); } catch (e) { /* ignore */ }
  }

  // Must be called from a user action (click / key press)
  function init() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return; // very old browser: play silently
      ac = new AC();
      sfxGain = ac.createGain();
      sfxGain.gain.value = sfxOn ? SFX_VOLUME : 0;
      sfxGain.connect(ac.destination);
      musicGain = ac.createGain();
      musicGain.gain.value = musicOn ? MUSIC_VOLUME : 0;
      musicGain.connect(ac.destination);
      startMusic();
    }
    if (ac.state === "suspended") ac.resume();
  }

  // ---------- Building blocks ----------
  // Play one note. time = absolute AudioContext time.
  function note(freq, time, dur, { type = "square", vol = 0.3, slideTo = null, out = sfxGain } = {}) {
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, time + dur);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(vol, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(gain).connect(out);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  // Play a burst of noise (for thuds, explosions, hi-hats)
  function noise(time, dur, { vol = 0.5, filter = "lowpass", freq = 1000, out = sfxGain } = {}) {
    if (!ac) return;
    if (!noiseBuffer) {
      noiseBuffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer;
    const f = ac.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(f).connect(gain).connect(out);
    src.start(time);
    src.stop(time + dur + 0.05);
  }

  // Helper: play a list of frequencies one after another
  function arpeggio(freqs, gap, dur, opts) {
    if (!ac) return;
    const t = ac.currentTime;
    freqs.forEach((f, i) => note(f, t + i * gap, dur, opts));
  }

  const now = () => (ac ? ac.currentTime : 0);

  // ---------- Sound effects ----------
  const sfx = {
    shoot()   { note(700, now(), 0.15, { type: "triangle", vol: 0.25, slideTo: 250 }); },
    grab()    { arpeggio([330, 440], 0.05, 0.08, { vol: 0.25 }); },
    grabRock(){ noise(now(), 0.25, { vol: 0.7, freq: 300 }); note(90, now(), 0.2, { type: "sine", vol: 0.5 }); },
    miss()    { note(200, now(), 0.12, { type: "triangle", vol: 0.15, slideTo: 120 }); },
    collect() { arpeggio([1047, 1319, 1568], 0.06, 0.12, { vol: 0.18 }); },
    bigCollect() { arpeggio([784, 1047, 1319, 1568, 2093], 0.06, 0.15, { vol: 0.18 }); },
    diamond() { arpeggio([1568, 2093, 2637, 3136], 0.05, 0.25, { type: "triangle", vol: 0.25 }); },
    rock()    { note(120, now(), 0.3, { type: "triangle", vol: 0.4 }); },
    tick()    { note(1200, now(), 0.05, { vol: 0.12 }); },
    win()     { arpeggio([523, 659, 784, 1047, 784, 1047], 0.13, 0.2, { vol: 0.25 }); },
    lose()    { arpeggio([392, 330, 262, 196], 0.22, 0.35, { type: "sawtooth", vol: 0.2 }); },
    buy()     { const t = now(); note(988, t, 0.08, { vol: 0.2 }); note(1319, t + 0.08, 0.3, { vol: 0.2 }); },
    click()   { note(800, now(), 0.04, { vol: 0.12 }); },
    boom()    {
      const t = now();
      noise(t, 0.9, { vol: 1, freq: 900 });
      note(70, t, 0.6, { type: "sine", vol: 0.8, slideTo: 30 });
    },
  };

  // ---------- Background music ----------
  // A small looping tune: 32 steps of eighth notes.
  const BPM = 132;
  const STEP = 60 / BPM / 2;
  // MIDI note numbers, 0 = rest
  const MELODY = [
    72, 0, 76, 79,  76, 0, 72, 0,   77, 0, 81, 77,  76, 0, 74, 0,
    74, 0, 79, 77,  76, 74, 72, 0,  76, 79, 84, 79, 76, 0, 72, 0,
  ];
  const CHORD_ROOTS = [48, 53, 55, 48]; // C, F, G, C (one per 8 steps)

  let step = 0;
  let nextTime = 0;
  let timer = null;

  const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function scheduleStep(s, t) {
    const m = MELODY[s];
    if (m) note(midiToFreq(m), t, STEP * 0.9, { type: "square", vol: 0.18, out: musicGain });

    const root = CHORD_ROOTS[Math.floor(s / 8)];
    if (s % 4 === 0) note(midiToFreq(root - 12), t, STEP * 1.8, { type: "triangle", vol: 0.5, out: musicGain });
    if (s % 4 === 2) note(midiToFreq(root - 5), t, STEP * 1.8, { type: "triangle", vol: 0.4, out: musicGain });
    if (s % 2 === 1) noise(t, 0.03, { vol: 0.12, filter: "highpass", freq: 7000, out: musicGain });
  }

  function scheduler() {
    // If the tab was in the background, skip ahead instead of playing a pile of old notes
    if (nextTime < ac.currentTime - 0.2) nextTime = ac.currentTime + 0.05;
    while (nextTime < ac.currentTime + 0.12) {
      scheduleStep(step, nextTime);
      nextTime += STEP;
      step = (step + 1) % MELODY.length;
    }
  }

  function startMusic() {
    if (!ac || timer) return;
    nextTime = ac.currentTime + 0.1;
    step = 0;
    timer = setInterval(scheduler, 25);
  }

  // ---------- Toggles ----------
  function toggleMusic() {
    musicOn = !musicOn;
    saveSetting("goldMinerMusic", musicOn);
    if (musicGain) musicGain.gain.setTargetAtTime(musicOn ? MUSIC_VOLUME : 0, ac.currentTime, 0.05);
    return musicOn;
  }

  function toggleSfx() {
    sfxOn = !sfxOn;
    saveSetting("goldMinerSfx", sfxOn);
    if (sfxGain) sfxGain.gain.setTargetAtTime(sfxOn ? SFX_VOLUME : 0, ac.currentTime, 0.05);
    return sfxOn;
  }

  return {
    init,
    sfx,
    toggleMusic,
    toggleSfx,
    get musicOn() { return musicOn; },
    get sfxOn() { return sfxOn; },
  };
})();
