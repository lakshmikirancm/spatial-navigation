// The things worth warning about, out of the 80 the model knows,
// with a typical height in metres.
export const heights = {
  person: 1.7,
  bicycle: 1.1,
  motorcycle: 1.2,
  car: 1.5,
  bus: 3,
  truck: 3,
  train: 3.5,
  'traffic light': 0.9,
  'fire hydrant': 0.8,
  'stop sign': 0.75,
  'parking meter': 1.2,
  bench: 0.8,
  dog: 0.6,
  chair: 0.9,
  couch: 0.9,
  'potted plant': 0.6,
  'dining table': 0.75,
  suitcase: 0.6,
};

const NEAR = 2;
const TOO_FAR = 10;

// Most phone cameras see about 66 degrees along the long side of the picture,
// so at one metre the picture covers about 1.3 metres.
const VIEW_AT_ONE_METRE = 2 * Math.tan((33 * Math.PI) / 180);

// Works out distance from how tall something looks. This is rough: a child looks
// like an adult further away, and so does someone who's partly hidden.
export function estimateDistance(name, boxHeight, longSide) {
  return heights[name] / (VIEW_AT_ONE_METRE * (boxHeight / longSide));
}

export function toObstacles(detections, width, height) {
  const longSide = Math.max(width, height);
  return detections
    .map(({ boundingBox: box, categories: [{ categoryName: name }] }) => {
      const distance = estimateDistance(name, box.height, longSide);
      // With the phone upright, the ground comes into view about two metres ahead.
      // If something runs off the bottom of the picture, it's closer than that.
      const offTheBottom = box.originY + box.height > height * 0.98;
      return {
        name,
        distance,
        near: distance < NEAR || offTheBottom,
        centre: (box.originX + box.width / 2) / width,
        box,
      };
    })
    .filter((obstacle) => obstacle.near || obstacle.distance < TOO_FAR);
}

export function direction(centre) {
  if (centre < 0.2) return 'on your left';
  if (centre < 0.42) return 'slightly left';
  if (centre <= 0.58) return 'straight ahead';
  if (centre <= 0.8) return 'slightly right';
  return 'on your right';
}

// Near things first, then whatever is closest to the middle of the path.
export function mostUrgent(obstacles) {
  const fromMiddle = (o) => Math.abs(o.centre - 0.5);
  return [...obstacles].sort((a, b) => b.near - a.near || fromMiddle(a) - fromMiddle(b))[0];
}

export function describe(obstacles) {
  const obstacle = mostUrgent(obstacles);
  // Don't change this to "path clear". There is a lot the model can't see.
  if (!obstacle) return { words: 'Nothing spotted', near: false };

  const name = obstacle.name[0].toUpperCase() + obstacle.name.slice(1);
  const words = `${name}, ${direction(obstacle.centre)}`;
  return { words: obstacle.near ? `Close. ${words}` : words, near: obstacle.near };
}

// Decides when to speak. A new close warning is said at once. Anything else
// waits for the last sentence to finish, so words aren't cut off.
export function makeSpeaker({ gap = 2000, repeatNear = 3000, repeatOther = 9000 } = {}) {
  let last = { words: null, near: false };
  let lastTime = -Infinity;

  return function shouldSay(result, now) {
    const since = now - lastTime;
    let speak;
    if (result.words === last.words) speak = since >= (result.near ? repeatNear : repeatOther);
    else speak = (result.near && !last.near) || since >= gap;

    if (speak) {
      last = result;
      lastTime = now;
    }
    return speak;
  };
}
