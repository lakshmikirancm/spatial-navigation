import { ObjectDetector } from './vendor/vision_bundle.mjs';
import { heights } from './obstacles.js';

export function loadDetector() {
  const files = {
    wasmLoaderPath: 'vendor/vision_wasm_internal.js',
    wasmBinaryPath: 'vendor/vision_wasm_internal.wasm',
  };
  return ObjectDetector.createFromOptions(files, {
    baseOptions: { modelAssetPath: 'vendor/efficientdet_lite0.tflite', delegate: 'CPU' },
    runningMode: 'VIDEO',
    scoreThreshold: 0.3, // low on purpose: a false alarm is better than a miss
    maxResults: 8,
    categoryAllowlist: Object.keys(heights),
  });
}
