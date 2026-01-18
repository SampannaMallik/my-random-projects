const micToggle = document.getElementById("micToggle");
const freqValue = document.getElementById("freqValue");
const noteValue = document.getElementById("noteValue");
const centsValue = document.getElementById("centsValue");
const confBar = document.getElementById("confBar");
const stabilityBar = document.getElementById("stabilityBar");
const gainSlider = document.getElementById("gainSlider");
const gainValue = document.getElementById("gainValue");
const levelFill = document.getElementById("levelFill");
const historyList = document.getElementById("historyList");
const clearHistoryBtn = document.getElementById("clearHistory");
const toast = document.getElementById("toast");

const noteNames = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

let audioCtx;
let analyser;
let gainNode;
let micStream;
let rafId;
let prevNote;
const recentFreqs = [];
const MAX_HISTORY = 8;
let MIN_RMS = 0.0001; // lower gate, tuneable via gain

micToggle.addEventListener("click", () => {
  if (micStream) {
    stopListening();
  } else {
    startListening().catch((err) => showToast(err.message || "Mic error", true));
  }
});

clearHistoryBtn.addEventListener("click", () => {
  historyList.innerHTML = '<p class="muted">No notes yet.</p>';
  historyList.classList.add("empty");
});

gainSlider.addEventListener("input", () => {
  const dB = Number(gainSlider.value);
  setGain(dB);
});

async function startListening() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Microphone not supported in this browser.");
  }

  micToggle.disabled = true;
  micToggle.textContent = "Starting…";

  micStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: false, // keep natural levels
      autoGainControl: false,
    },
    video: false,
  });
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  await audioCtx.resume();
  gainNode = audioCtx.createGain();
  setGain(Number(gainSlider.value));
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 2048;
  const source = audioCtx.createMediaStreamSource(micStream);
  source.connect(gainNode).connect(analyser);

  micToggle.textContent = "Stop listening";
  micToggle.classList.remove("primary");
  micToggle.disabled = false;

  loop();
}

function stopListening() {
  if (rafId) cancelAnimationFrame(rafId);
  if (micStream) {
    micStream.getTracks().forEach((t) => t.stop());
  }
  micStream = null;
  analyser = null;
  audioCtx?.close();
  audioCtx = null;
  micToggle.textContent = "Start listening";
  micToggle.classList.add("primary");
}

function loop() {
  if (!analyser) return;
  const bufferLength = analyser.fftSize;
  const buffer = new Float32Array(bufferLength);
  analyser.getFloatTimeDomainData(buffer);

  const { freq, confidence } = autoCorrelate(buffer, audioCtx.sampleRate);
  updateLevel(buffer);
  if (freq) {
    updateUI(freq, confidence);
  } else {
    showNoSignal();
  }
  rafId = requestAnimationFrame(loop);
}

function updateUI(freq, confidence) {
  freqValue.textContent = `${freq.toFixed(1)} Hz`;
  const note = freqToNote(freq);
  noteValue.textContent = note.base;
  centsValue.textContent = `${note.cents >= 0 ? "+" : ""}${note.cents.toFixed(1)} cents · ${note.name}`;

  confBar.style.width = `${Math.max(0, Math.min(confidence * 100, 100)).toFixed(0)}%`;

  recentFreqs.push(freq);
  if (recentFreqs.length > MAX_HISTORY) recentFreqs.shift();
  const stability = calcStability(recentFreqs);
  stabilityBar.style.width = `${(stability * 100).toFixed(0)}%`;

  if (note.base !== prevNote && confidence > 0.6) {
    addHistory(note.base, freq);
    prevNote = note.base;
  }
}

function addHistory(name, freq) {
  if (historyList.classList.contains("empty")) {
    historyList.innerHTML = "";
    historyList.classList.remove("empty");
  }

  const item = document.createElement("div");
  item.className = "item";
  item.innerHTML = `<span>${name}</span><span class="muted">${freq.toFixed(1)} Hz</span>`;
  historyList.prepend(item);

  while (historyList.children.length > MAX_HISTORY) {
    historyList.removeChild(historyList.lastChild);
  }
}

function calcStability(freqs) {
  if (freqs.length < 2) return 0;
  const avg = freqs.reduce((a, b) => a + b, 0) / freqs.length;
  const variance = freqs.reduce((acc, f) => acc + Math.pow(f - avg, 2), 0) / freqs.length;
  const std = Math.sqrt(variance);
  const normalized = Math.max(0, 1 - std / avg); // 1 when stable, lower when jittery
  return Math.min(1, normalized);
}

function freqToNote(freq) {
  const midi = Math.round(12 * (Math.log(freq / 440) / Math.log(2)) + 69);
  const base = noteNames[midi % 12];
  const octave = Math.floor(midi / 12) - 1;
  const name = `${base}${octave}`;
  const ref = 440 * Math.pow(2, (midi - 69) / 12);
  const cents = 1200 * (Math.log(freq / ref) / Math.log(2));
  return { name, base, cents, octave };
}

// Auto-correlation with frequency windowing to avoid the 48 kHz lock issue
function autoCorrelate(buffer, sampleRate) {
  const SIZE = buffer.length;
  let rms = 0;
  for (let i = 0; i < SIZE; i++) rms += buffer[i] * buffer[i];
  rms = Math.sqrt(rms / SIZE);
  if (rms < MIN_RMS) return { freq: null, confidence: 0 }; // too quiet

  // Only look for periods corresponding to 40–2000 Hz
  const maxLag = Math.floor(sampleRate / 40);
  const minLag = Math.floor(sampleRate / 2000);

  let bestLag = -1;
  let bestCorr = 0;

  for (let lag = minLag; lag < Math.min(maxLag, SIZE); lag++) {
    let corr = 0;
    for (let i = 0; i < SIZE - lag; i++) {
      corr += buffer[i] * buffer[i + lag];
    }
    corr /= SIZE - lag;
    if (corr > bestCorr) {
      bestCorr = corr;
      bestLag = lag;
    }
  }

  if (bestLag === -1) return { freq: null, confidence: 0 };

  const freq = sampleRate / bestLag;
  const confidence = Math.max(0, Math.min(bestCorr, 1));
  if (freq < 40 || freq > 2000 || confidence < 0.2) return { freq: null, confidence: 0 };
  return { freq, confidence };
}

function showToast(message, isError = false) {
  toast.textContent = message;
  toast.classList.toggle("error", isError);
  toast.classList.remove("hidden");
  requestAnimationFrame(() => toast.classList.add("visible"));
  setTimeout(() => toast.classList.remove("visible"), 2400);
}

window.addEventListener("beforeunload", stopListening);

function showNoSignal() {
  freqValue.textContent = "-- Hz";
  noteValue.textContent = "--";
  centsValue.textContent = "--";
  confBar.style.width = "0%";
  stabilityBar.style.width = "0%";
  levelFill.style.width = "0%";
}

function setGain(dB) {
  if (!gainNode) return;
  const linear = Math.pow(10, dB / 20);
  gainNode.gain.value = linear;
  gainValue.textContent = `${dB >= 0 ? "+" : ""}${dB.toFixed(0)} dB`;
  // Lower the RMS gate slightly when gain is boosted
  MIN_RMS = 0.0001 / linear;
}

function updateLevel(buffer) {
  let rms = 0;
  for (let i = 0; i < buffer.length; i++) rms += buffer[i] * buffer[i];
  rms = Math.sqrt(rms / buffer.length);
  const pct = Math.max(0, Math.min((rms * 5000), 1)) * 100; // heuristic scaling
  levelFill.style.width = `${pct.toFixed(0)}%`;
}
