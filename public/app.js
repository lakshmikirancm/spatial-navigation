import { loadDetector } from './detector.js';
import { describe, makeSpeaker, toObstacles } from './obstacles.js';

const video = document.getElementById('video');
const boxes = document.getElementById('boxes');
const intro = document.getElementById('intro');
const words = document.getElementById('words');
const toggle = document.getElementById('toggle');
const status = document.getElementById('status');

const FRAME_GAP = 500;
const DARK = 25; // average brightness, out of 255

const cameraErrors = {
  NotAllowedError: 'The camera is blocked. Allow it in your browser settings.',
  NotFoundError: 'No camera found.',
};

const sample = document.createElement('canvas');
sample.width = sample.height = 16;
const sampleCtx = sample.getContext('2d', { willReadFrequently: true });

let detector = null;
let running = false;
let session = 0; // goes up on every start and stop, so an old loop knows to quit
let stream = null;
let wakeLock = null;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function say(text) {
  speechSynthesis.cancel();
  const speech = new SpeechSynthesisUtterance(text);
  speech.lang = 'en-IE';
  speech.rate = 1.15;
  speechSynthesis.speak(speech);
}

function isDark() {
  sampleCtx.drawImage(video, 0, 0, 16, 16);
  const { data } = sampleCtx.getImageData(0, 0, 16, 16);
  let total = 0;
  for (let i = 0; i < data.length; i += 4) total += data[i] + data[i + 1] + data[i + 2];
  return total / (16 * 16 * 3) < DARK;
}

function drawBoxes(obstacles) {
  boxes.width = video.videoWidth;
  boxes.height = video.videoHeight;
  const ctx = boxes.getContext('2d');
  ctx.strokeStyle = '#ffb98a';
  ctx.lineWidth = Math.max(3, boxes.width / 160);
  for (const { box } of obstacles) ctx.strokeRect(box.originX, box.originY, box.width, box.height);
}

function checkFrame() {
  if (isDark()) {
    drawBoxes([]);
    return { words: 'Too dark to see', near: false };
  }
  const { detections } = detector.detectForVideo(video, performance.now());
  const obstacles = toObstacles(detections, video.videoWidth, video.videoHeight);
  drawBoxes(obstacles);
  return describe(obstacles);
}

async function run(id) {
  const shouldSay = makeSpeaker();
  while (id === session) {
    const started = performance.now();
    let result;
    try {
      result = checkFrame();
    } catch (err) {
      console.error(err);
      return stop('It stopped working. Press Start to try again.');
    }
    const took = performance.now() - started;
    status.textContent = `Checked in ${(took / 1000).toFixed(2)} seconds`;

    words.textContent = result.words;
    words.classList.toggle('near', result.near);
    if (shouldSay(result, performance.now())) {
      say(result.words);
      if (result.near) navigator.vibrate?.(200);
    }
    // Rest at least as long as the check took, so slow phones don't overheat
    await wait(Math.max(took, FRAME_GAP - took));
  }
}

async function openCamera(id) {
  const camera = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'environment', width: { ideal: 1280 } },
  });
  // Stop was pressed while the permission prompt was open
  if (id !== session) {
    camera.getTracks().forEach((track) => track.stop());
    return;
  }
  stream = camera;
  video.srcObject = camera;
  await video.play();
}

async function keepScreenOn(id) {
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (id === session) wakeLock = lock;
    else lock.release();
  } catch {
    // Not supported everywhere, and the app works without it
  }
}

async function start() {
  const id = ++session;
  running = true;
  toggle.textContent = 'Stop';
  status.textContent = 'Starting the camera';
  say('Starting'); // iPhones only allow speech if the first words come from a tap

  if (!navigator.mediaDevices) return stop('The camera needs a secure https address.');
  try {
    await openCamera(id);
  } catch (err) {
    if (id === session) stop(cameraErrors[err.name] ?? 'The camera didn’t start.');
    return;
  }
  if (id !== session) return;
  intro.hidden = true;
  keepScreenOn(id);

  status.textContent = 'Loading. The first time takes a while, it’s about 19 MB.';
  try {
    detector ??= await loadDetector();
  } catch (err) {
    console.error(err);
    if (id === session) stop('It didn’t load. Check your connection and try again.');
    return;
  }
  if (id !== session) return;

  say('Ready. I can’t spot kerbs, steps, holes or poles.');
  await wait(3500);
  run(id);
}

function stop(message = 'Stopped') {
  session++;
  running = false;
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  video.srcObject = null;
  wakeLock?.release();
  wakeLock = null;

  drawBoxes([]);
  intro.hidden = false;
  words.textContent = '';
  toggle.textContent = 'Start';
  status.textContent = message;
  say(message);
}

toggle.addEventListener('click', () => {
  if (running) stop();
  else start();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && running) stop();
});

navigator.serviceWorker?.register('sw.js').catch((err) => console.warn('No offline copy:', err));
