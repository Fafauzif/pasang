// Layered coastal soundscape: procedural Web Audio bed + Openverse CC0 harbor/wave loops and UI SFX.
export function createSoundscape() {
  let ctx, master, water, wind, hum, resonance, creak, lfoGain;
  let harborGain, wavesGain, sfxGain;
  let currentEra = 0;
  let sleepTimer = 0;
  let isMuted = true;
  let currentVolume = 0.52;
  let buffersLoaded = false;
  const sfxBuffers = {};
  const lastPlayed = {};

  function layer(source, type, frequency, gainValue) {
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const gain = ctx.createGain();
    gain.gain.value = gainValue;
    source.connect(filter).connect(gain).connect(master);
    return {filter, gain};
  }
  function oscillator(type, hz) {
    const node = ctx.createOscillator();
    node.type = type;
    node.frequency.value = hz;
    node.start();
    return node;
  }
  async function loadClip(key, path) {
    try {
      const res = await fetch(path);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      if (!ctx) return null;
      return await ctx.decodeAudioData(arr);
    } catch {
      return null;
    }
  }
  function startLoop(buf, gainNode) {
    if (!buf || !ctx || !gainNode) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(gainNode);
    src.start();
  }
  async function loadOpenverseClips() {
    if (buffersLoaded || !ctx) return;
    buffersLoaded = true;
    const [harbor, waves, page, tap, glide] = await Promise.all([
      loadClip('harbor', './assets/audio/harbor_loop.mp3'),
      loadClip('waves', './assets/audio/waves_loop.mp3'),
      loadClip('page', './assets/audio/page_turn.mp3'),
      loadClip('tap', './assets/audio/ui_tap.mp3'),
      loadClip('glide', './assets/audio/chapter_glide.mp3')
    ]);
    if (page) sfxBuffers.page = page;
    if (tap) sfxBuffers.tap = tap;
    if (glide) sfxBuffers.glide = glide;
    startLoop(harbor, harborGain);
    startLoop(waves, wavesGain);
    era(currentEra);
  }
  function init() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    ctx = new Audio();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    harborGain = ctx.createGain();
    harborGain.gain.value = 0.24;
    harborGain.connect(master);

    wavesGain = ctx.createGain();
    wavesGain.gain.value = 0.08;
    wavesGain.connect(master);

    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.42;
    sfxGain.connect(master);

    const size = ctx.sampleRate * 5;
    const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    let smooth = 0;
    for (let i = 0; i < size; i++) {
      smooth = (smooth + (Math.random() * 2 - 1) * 0.18) / 1.18;
      samples[i] = smooth;
    }
    const seam = Math.round(ctx.sampleRate * 0.018);
    for (let i = 0; i < seam; i++) {
      smooth = (smooth + (Math.random() * 2 - 1) * 0.18) / 1.18;
      const mix = i / seam;
      samples[i] = smooth * (1 - mix) + samples[i] * mix;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    noise.start();
    water = layer(noise, 'bandpass', 1100, 0.26);
    wind = layer(noise, 'lowpass', 400, 0.08);
    hum = layer(oscillator('triangle', 75), 'lowpass', 160, 0.006);
    resonance = layer(oscillator('sine', 53), 'lowpass', 90, 0.008);
    const swell = oscillator('sine', 0.17);
    const pulse = ctx.createGain();
    pulse.gain.value = 0.07;
    swell.connect(pulse).connect(water.gain.gain);
    lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.003;
    swell.connect(lfoGain).connect(resonance.gain.gain);
    const wood = oscillator('triangle', 192);
    const rope = oscillator('sine', 0.29), pitch = ctx.createGain();
    pitch.gain.value = 9;
    rope.connect(pitch).connect(wood.frequency);
    creak = layer(wood, 'bandpass', 240, 0.007);

    loadOpenverseClips();
    return true;
  }
  function toward(param, value, time = 0.24) {
    if (param && ctx) param.setTargetAtTime(value, ctx.currentTime, time);
  }
  function era(value) {
    currentEra = value;
    if (!ctx) return;
    const past = Math.max(0, 1 - value);
    const present = 1 - Math.abs(value - 1);
    const future = Math.max(0, value - 1);
    toward(harborGain.gain, 0.05 + past * 0.28, 0.35);
    toward(wavesGain.gain, 0.06 + (present * 0.14) + (future * 0.26), 0.35);
    toward(water.gain.gain, 0.08 + past * 0.18);
    toward(water.filter.frequency, 460 + past * 960);
    toward(wind.gain.gain, 0.14 + present * 0.22);
    toward(hum.gain.gain, 0.002 + present * 0.024);
    toward(creak.gain.gain, 0.001 + past * 0.01);
    toward(resonance.gain.gain, 0.003 + future * 0.045);
    toward(lfoGain.gain, 0.002 + future * 0.02);
  }
  function holdMaster() {
    const gain = master.gain;
    if (typeof gain.cancelAndHoldAtTime === 'function') {
      gain.cancelAndHoldAtTime(ctx.currentTime);
    } else {
      const value = gain.value;
      gain.cancelScheduledValues(ctx.currentTime);
      gain.setValueAtTime(value, ctx.currentTime);
    }
  }
  function levels(muted, volume) {
    isMuted = !!muted;
    currentVolume = volume;
    const silent = isMuted || currentVolume <= 0;
    if (!ctx && silent) return;
    if (!ctx) {
      if (!init()) return;
      era(currentEra);
    }
    clearTimeout(sleepTimer);
    if (!silent) {
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      holdMaster();
      toward(master.gain, currentVolume * 0.7, 0.06);
      return;
    }
    holdMaster();
    master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.09);
    sleepTimer = setTimeout(() => {
      if (ctx.state === 'running') ctx.suspend().catch(() => {});
    }, 350);
  }
  function play(name) {
    if (isMuted || currentVolume <= 0) return;
    const now = performance.now();
    if (lastPlayed[name] && now - lastPlayed[name] < 90) return;
    lastPlayed[name] = now;
    if (!ctx) {
      if (!init()) return;
      era(currentEra);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    const buf = sfxBuffers[name];
    if (!buf || !sfxGain) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = name === 'tap' ? 0.45 : name === 'glide' ? 0.55 : 0.65;
    src.connect(g).connect(sfxGain);
    src.start();
  }
  return {era, levels, play};
}
