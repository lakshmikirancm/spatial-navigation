// Keeps a copy of the app on the phone so it opens without a connection.
// Change the version when any of these files change.
const CACHE = 'spatial-navigation-1';
const FILES = [
  './',
  'app.js',
  'detector.js',
  'obstacles.js',
  'vendor/vision_bundle.mjs',
  'vendor/vision_wasm_internal.js',
  'vendor/vision_wasm_internal.wasm',
  'vendor/efficientdet_lite0.tflite',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))),
    ),
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(caches.match(event.request).then((saved) => saved ?? fetch(event.request)));
});
