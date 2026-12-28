import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  describe, direction, estimateDistance, heights, makeSpeaker, mostUrgent, toObstacles,
} from '../public/obstacles.js';

function detection(name, originX, originY, width, height) {
  return { categories: [{ categoryName: name }], boundingBox: { originX, originY, width, height } };
}

test('every name is one the model knows', () => {
  const model = readFileSync(new URL('../public/vendor/efficientdet_lite0.tflite', import.meta.url), 'latin1');
  const labels = model.slice(model.lastIndexOf('person\nbicycle')).split('\n');
  for (const name of Object.keys(heights)) assert.ok(labels.includes(name), name);
});

test('distance goes down as things look bigger', () => {
  assert.ok(estimateDistance('person', 1280, 1280) < 2);
  assert.ok(estimateDistance('person', 320, 1280) > 4);
});

test('turns detections into obstacles and drops the far ones', () => {
  const found = toObstacles(
    [detection('person', 0, 100, 200, 1100), detection('car', 300, 600, 60, 40)],
    720,
    1280,
  );
  assert.equal(found.length, 1);
  assert.equal(found[0].name, 'person');
  assert.equal(found[0].near, true);
  assert.equal(direction(found[0].centre), 'on your left');
});

test('something running off the bottom of the picture is close', () => {
  const [inView] = toObstacles([detection('chair', 300, 600, 200, 200)], 720, 1280);
  const [cutOff] = toObstacles([detection('chair', 300, 1080, 200, 200)], 720, 1280);
  assert.equal(inView.near, false);
  assert.equal(cutOff.near, true);
});

test('direction', () => {
  assert.equal(direction(0.1), 'on your left');
  assert.equal(direction(0.3), 'slightly left');
  assert.equal(direction(0.5), 'straight ahead');
  assert.equal(direction(0.7), 'slightly right');
  assert.equal(direction(0.9), 'on your right');
});

test('near things win, then the one closest to the middle', () => {
  const car = { name: 'car', near: false, centre: 0.5 };
  const dog = { name: 'dog', near: true, centre: 0.9 };
  const bench = { name: 'bench', near: false, centre: 0.8 };
  assert.equal(mostUrgent([car, dog]), dog);
  assert.equal(mostUrgent([bench, car]), car);
});

test('what it says', () => {
  assert.equal(describe([]).words, 'Nothing spotted');
  assert.equal(describe([{ name: 'car', near: false, centre: 0.7 }]).words, 'Car, slightly right');
  assert.equal(describe([{ name: 'dog', near: true, centre: 0.5 }]).words, 'Close. Dog, straight ahead');
});

test('close warnings interrupt, other changes wait their turn', () => {
  const shouldSay = makeSpeaker({ gap: 2000, repeatNear: 3000, repeatOther: 9000 });
  const car = { words: 'Car', near: false };
  const bus = { words: 'Bus', near: false };
  const dog = { words: 'Close. Dog', near: true };
  assert.equal(shouldSay(car, 0), true);
  assert.equal(shouldSay(car, 5000), false);
  assert.equal(shouldSay(car, 9000), true);
  assert.equal(shouldSay(bus, 10000), false);
  assert.equal(shouldSay(dog, 10500), true);
  assert.equal(shouldSay(dog, 12000), false);
  assert.equal(shouldSay(dog, 13500), true);
  assert.equal(shouldSay(bus, 15500), true);
});
