// Tiny WebAudio chimes: no files, no network, created on first input.
let context = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (AudioCtor) context = new AudioCtor();
  }
  if (context && context.state === "suspended") context.resume();
  return context;
}

function tone(frequency, seconds, delay, type, gainValue) {
  if (muted) return;
  const audio = ensureContext();
  if (!audio) return;
  const start = audio.currentTime + delay;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(gainValue, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + seconds + 0.02);
}

export function playStep() { tone(220, 0.05, 0, "sine", 0.015); }
export function playBump() { tone(96, 0.09, 0, "triangle", 0.05); }
export function playShard() { tone(880, 0.12, 0, "sine", 0.05); tone(1318, 0.16, 0.07, "sine", 0.04); }
export function playKey() { tone(659, 0.14, 0, "triangle", 0.06); tone(988, 0.22, 0.1, "triangle", 0.06); }
export function playGate() { tone(392, 0.25, 0, "triangle", 0.06); tone(587, 0.3, 0.12, "triangle", 0.05); }
export function playThorn() { tone(180, 0.18, 0, "sawtooth", 0.035); }
export function playWin() {
  [523, 659, 784, 1046].forEach((note, index) => tone(note, 0.35, index * 0.13, "triangle", 0.06));
}
export function playLose() {
  [392, 330, 262].forEach((note, index) => tone(note, 0.32, index * 0.16, "sine", 0.05));
}
