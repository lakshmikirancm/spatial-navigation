# Spatial Navigation

A web app for visually impaired people. You hold up your phone, it looks through the camera, and it says what's in the way: "Close. Bicycle, slightly right."

It runs on the phone. The pictures never leave it, and after the first visit it works without a connection.

**Try it:** https://lakshmikirancm.github.io/spatial-navigation/

Written in December 2026.

## How it works

About twice a second the page runs a camera frame through EfficientDet-Lite0, a small object detection model, using Google's MediaPipe library. The model is quantised to 8-bit numbers, which gets it down to 4.6 MB. I didn't train it.

The model gives a name and a box for each thing it finds. The page works out the direction from where the box sits in the picture, and guesses the distance from how tall the box is compared with the usual height of that thing. Then it reads out the most urgent one. All of that is in `public/obstacles.js`.

It never says the path is clear, because the model misses things. If it sees nothing it says "Nothing spotted", and if the camera is covered or it's night it says it's too dark.

MediaPipe tries to send usage statistics to Google every minute. The security policy in `index.html` blocks that.

## Running it

There is nothing to install.

```
python3 -m http.server 4400 --bind 127.0.0.1 -d public
```

Then open http://localhost:4400. Phones only allow the camera on https pages, so on a phone use the link above.

`npm test` runs the tests, with Node 22 or newer.

## Limits

**It can't spot kerbs, steps, holes, poles or bollards.** The model was trained on 80 everyday things and those aren't among them. Fixing that means training a model on street photos.

It's a prototype. Don't use it in place of a cane, a guide dog or a person. Distances are rough: a child looks like an adult further away.

## Licences

The files in `public/vendor` are Google's, under the Apache 2.0 licence: [MediaPipe Tasks Vision 1.5.0](https://www.npmjs.com/package/@mediapipe/tasks-vision) and [EfficientDet-Lite0 int8](https://ai.google.dev/edge/mediapipe/solutions/vision/object_detector). The licence and notices are in the same folder.
