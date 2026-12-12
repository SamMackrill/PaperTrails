# Tapestry motion study

Run `node tools/cloth-study/build.mjs` from the checkout and open either standalone file in a WebGL browser. Both packages contain the artwork, linen and modules and stay outside the published runtime.

## Edge pull timeline

Open `tmp/tapestry-timeline.html` or serve `tools/cloth-study/timeline.html` locally. Drag the cloth, use the wheel, scrub by year or choose a zone. With the cloth focused, use the arrow keys to pan, Space to play or pause and Home or End to reach the limits. The study starts at the 1830 join with 70% weight. Open span sets the nominal width of the tension region as a percentage of the viewport. Folds open progressively inside this region and gather again as they leave.

The year control uses the project's editorial camera anchors across all 12 zones. Playback travels at constant material speed, so elapsed years per second vary. The centre of each panel has an exposed front. Surrounding pleats release independently under a travelling pull. The app and this test share the spring model, fold projection and WebGL renderer in `src/edgePull.js` and `src/clothMesh.js`. The test uses sampled border bands and a dedicated scrubber. The app uses the full scientific borders, timeline camera, inscriptions and hit targets. Its overview exposes a front for every zone and its final zoom octave pulls the cloth flat.

## Single panel

Open `tmp/tapestry.html` or serve `tools/cloth-study/index.html` locally.

Start at half speed, turn on **Compare with original** and drag either wing. Compare the shape of the press and the ship, the visible hem after reversing, and the disappearance of shadows at full extension. Switching treatments keeps the playhead. **Reset** returns to Soft folds at 52% with 65% weight.

The sample uses the opening panel and two matching scientific border bands. Original uses `foldStory` and `exposedStory` with simplified lighting. All four views use the same fixed camera, with 20% of each wing exposed at the folded stop. This keeps the tightest round folds visible. The slider measures the remaining travel, independent of timeline zoom.

Each mesh row solves for a bend angle that fits a specified horizontal extension while retaining the yarn length in the horizontal plane. A short chain of damped springs carries pull down to the hem. Vertical sag and lighting are approximate. The study omits neighbouring panels, captions, timeline hit testing and full fabric collision physics.

Run `node --test tools/cloth-study.test.mjs` to verify the geometry, endpoints and spring response.
