# Paper Trails

Paper Trails is an interactive browser-based timeline of scientific history. It places scientists and their publications alongside major discoveries, conferences, and wider historical events, making it easier to see how scientific ideas developed in context from 1400 to the present year.

The included dataset focuses mainly on physics, astronomy, mathematics, and related subjects.

## Features

- Scientist portraits linked to their earliest listed publication, or to a linked discovery or conference when no authored paper is verified. In crowded periods portraits move sideways to find room, joined to their anchor year by a diagonal line, and only group into face stacks when no nearby space is free. Surnames appear as you zoom in
- Publication markers stacked by date, so their height doubles as a histogram of scientific output
- Discovery markers for experiments, particles, and milestones
- Diamond markers for scientific conferences
- Duration bars for significant historical events
- Historical context in three views: Bars, Landscape, and a Bayeux-inspired Tapestry, the default for new visitors. Landscape keeps its folding cloth, braids, English names and dates; Tapestry presents a continuous embroidered story with stitched Latin inscriptions and varied period-appropriate scientific borders. All three views share the total context area height and retain it through zoom.
- A details panel for scientists, publications, discoveries, conferences, and events. On wide screens it docks beside the timeline, which stays usable; on phones it opens as a sheet. It links related items in both directions, keeps a Back history, and offers further reading and citations
- Hovering or selecting an item draws its connections: a scientist's discoveries, conferences, and events, with their lifespan shown as a bar, or the people linked to a discovery or conference
- Mouse, trackpad, touch, and keyboard controls for panning and zooming, with a readout of the years in view
- Optional cartoon portraits, and initials for people with no verified portrait
- Toggles for people, publications, discoveries, conferences, and historical events
- Search across scientists, publications, discoveries, conferences, and events, ignoring accents (so "Orsted" finds Ørsted)
- An overview strip showing where the view sits in the whole range
- An optional "even density" time scale that gives busy eras more room, with shaded bands and rulers showing the compression
- Shareable links: the address bar records the years in view, the open item, hidden layers, and the time scale
- A controls dialog listing every mouse, keyboard, and touch shortcut
- Light and dark themes, with the preference saved in the browser

## Running locally

There is no build step or package installation. The application uses native HTML, CSS, and JavaScript modules. The small [js-yaml](https://github.com/nodeca/js-yaml) runtime dependency is vendored under `vendor/` so the timeline does not depend on access to a third-party CDN.

Because the application fetches YAML files at runtime, serve the repository over HTTP instead of opening `index.html` directly. For example, with Python 3:

```sh
python -m http.server 8000
```

Then open <http://localhost:8000>.

The application code, data, and YAML parser are stored in this repository, so an internet connection is not required to load the timeline. External source and map links require connectivity when opened.

## Using the timeline

- Click and drag an empty part of the timeline to pan, or scroll.
- Hold Ctrl while scrolling, or pinch on a trackpad, to zoom around the pointer. The zoom buttons and slider zoom around the centre, and the readout beside them shows the years in view.
- On a touch device, drag with one finger and pinch with two fingers.
- With the timeline focused, use the arrow keys to pan, plus and minus to zoom, and Home to fit the whole timeline. Each lane (people, publications, milestones, context) is one Tab stop: the arrow keys move through its items in date order, Up and Down move between lanes, and Home and End jump to its ends.
- On a phone, tapping an item opens a short preview; tap its handle or scroll to see everything.
- Click **Fit timeline** to show the full range again. Zoom and jump changes animate unless your system asks for reduced motion.
- Press <kbd>/</kbd> or <kbd>Ctrl</kbd>+<kbd>K</kbd> to search. Choosing a result zooms to it and opens its details.
- Drag the window in the overview strip above the timeline to pan, drag its edges to zoom, or click elsewhere on the strip to jump.
- Turn on **Even density** to stretch busy eras and compress quiet ones. Each shaded era carries a ruler showing how many years its width represents.
- Copy the address bar to share the current view. Browser Back and Forward step through the items you open.
- Click a portrait or marker to see more information.
- Use the layer buttons (People, Publications, Discoveries, Conferences, and Context) to change what is displayed. On narrower screens they are under the view options button.
- Press <kbd>?</kbd> or click the help button to see every control.
- Use the moon/sun button to switch themes.
- Short historical events are drawn as pins with their label alongside; hover or focus any band for its full title and dates.
- The historical-context view starts in **Landscape**. Its view button cycles **Bars → Landscape → Tapestry → Bars**; this preference is saved in your browser. Each scene's caption stays in view as you pan, and each thread's knots mark the event's start and end. **Context** still controls whether the entire historical layer is visible.
- Landscape's English names and dates use available label rows beyond narrow event spans, with fine threads connecting them to their real dated braids. A knot marks a single-year event. Whole labels yield to others when space is full, then become visible as you zoom.
- Tapestry composes symbolic depictions of the 28 events on a continuous linen ground with chronological scientific borders (including clickable milestone ribbons for the 1660 Scientific Academies, 1827 camera photograph, and 1935 Kodachrome film), authored chapters, and winter-era scenes. Key motifs remain complete at overview; zoom exposes further action groups from the same approved Bayeux drawings. Overlapping periods share the story, including Carrington and the telegraph network, and the 1870–1914 electrical, standardization, and wireless eras flowing into 1914 mobilisation. Short Latin inscriptions have no visible dates; selection reveals English details and recorded dates. Drag the ribbon to pan.
- Both styles preserve the proportions of their approved artwork. Source provenance, generation briefs and review rules are documented in `images/tapestry/drawing-guide.md`. Run `node tools/tapestry-artwork.mjs prompts`, then review both styles and run `record` and `check` when updating bitmap assets.

## Editing the content

Timeline content is kept in four YAML files:

- `data/scientists.yaml` contains biographical details, image paths, and publications.
- `data/discoveries.yaml` contains dated scientific discoveries and milestones.
- `data/conferences.yaml` contains dated scientific conferences and their attendees.
- `data/significantevents.yaml` contains historical periods with start and end years.

A scientist entry has this shape:

```yaml
example_id:
  name: "Example Scientist"
  summary: "A concise explanation of why this person and their work matter."
  color: "#336699"
  notability: 2
  photo: "images/example.jpg"
  cartoon: "images/cartoons/example.png"
  nationality: "English"
  birth: "1900-01-01"
  death: "1980-01-01"
  links:
    - label: "Wikipedia"
      url: "https://en.wikipedia.org/wiki/Example_Scientist"
  academic_affiliations:
    - institution: "Example University"
      association: "Student and later professor"
      coat: "images/institutions/example-university.png"
  publications:
    - year: 1930
      title: "Example Paper"
      abstract: "A short description of the work."
      doi: "10.1000/example"
      source: "https://example.org/paper"
```

`links` is an optional list of `label` and `url` pairs shown as further reading. Publications can optionally include a `doi` and a `source` URL, which the details panel links and includes in copied citations.

`notability` is optional: `1` marks household names, `2` (the default) everyone else, and `3` people of mainly specialist interest. It decides whose faces represent a group, who is named on the timeline before zooming in fully, and search ranking.

`academic_affiliations` records university-level education, teaching, or research associations. Use a person's individual college for Oxford and Cambridge affiliations. Store verified institutional arms, seals, or official emblems under `images/institutions/`, record their source and licence in that directory's `ATTRIBUTION.md`, and reference the local asset with `coat`. Entries without a verified asset use a neutral academic-building icon; do not invent or approximate heraldry.

### Academic affiliations without emblems

Scientists normally appear at their earliest listed publication. A profile without listed papers uses its earliest explicitly linked discovery or conference for timeline positioning, profile navigation and shared URLs. Keep `publications: []` when no own authored work is verified; never invent a paper or attribute another person's work to create an anchor. Life dates accept verified ISO dates, year-only dates and `c. YYYY` approximate years; approximate years remain qualified in the profile and lifespan, with no invented exact age.

Fifty-three affiliation rows deliberately omit `coat` and display the neutral icon:

- **Manchester Academy** — the historical dissenting academy where John Dalton taught has no distinct, reliably documented surviving mark. The modern Manchester music venue and the arms of a successor college are not equivalent.
- **Académie royale des sciences** — no repository-compatible historical emblem was added for du Fay's research association; the neutral icon avoids substituting the modern Académie des sciences identity.
- **Royal Engineering School of Mézières** — archival sources document the school, but no distinct school emblem suitable for reuse was found. The later Corps royal du génie insignia is not substituted.
- **Royal Institution** — its [copyright notice](https://www.rigb.org/copyright) says the institution's marks and logos may not be reproduced without prior permission.
- **SISSA** — the school publishes an official logo and seal, but [requires the Director's authorization for external use](https://www2.sissa.it/media-and-press/researchers-and-sissa-staff).
- **Jagiellonian University** — no repository-compatible historical or official emblem was added for this entry; the neutral icon avoids substituting later or unofficial artwork.
- **University of Ferrara** — no repository-compatible historical or official emblem was added for this entry; the neutral icon avoids substituting later or unofficial artwork.
- **University of Leuven** — no repository-compatible historical or official emblem was added for this entry; the neutral icon avoids substituting later or unofficial artwork.
- **University of Jena** — no repository-compatible historical emblem was added for Leibniz's period of study; the neutral icon avoids substituting the modern university identity.
- **University of Altdorf** — the university closed in 1809, and no distinct repository-compatible historical emblem was added for Leibniz's doctorate.
- **University of Texas at Austin** — the Wheeler row deliberately retains the neutral icon because no repository-compatible emblem is recorded for the affiliation.
- **New York University** — the Breit row deliberately retains the neutral icon because no repository-compatible emblem is recorded for the affiliation.
- **University of Wisconsin–Madison** — the Breit row deliberately retains the neutral icon because no repository-compatible emblem is recorded for the affiliation.
- **University of Genoa**, **University of Palermo**, and **University of Turin** — Cannizzaro's Genoa and Palermo affiliations, Avogadro's Turin affiliation, and Cauchy's 1831–1833 Turin chair use neutral icons because no verified local emblems are recorded.
- **Oberlin College** — Millikan's student and instructor affiliation uses the neutral icon because no verified local emblem is recorded.
- **University of Breslau**, **University of Rostock**, and **Carnegie Institute of Technology** — Stern's affiliations use neutral icons because no verified local emblems are recorded for these institutions.
- **University of Frankfurt** — both Stern and Gerlach use neutral icons because no verified local emblem is recorded.
- **Technion – Israel Institute of Technology**, **Tel Aviv University**, and **Chapman University** — Aharonov's affiliations use neutral icons because no verified local emblems are recorded.
- **École normale supérieure de Cachan** and **Institut d'Optique Graduate School** — Aspect's affiliations and Roger's experimental-team affiliation use neutral icons because no verified local emblems are recorded; Cachan is distinct from the Paris ENS.
- **Radium Institute, Paris**, **Utrecht University**, and **Rockefeller University** — the Joliot-Curie and Pais affiliations use neutral icons because no verified local emblems are recorded.
- **Trinity College, Oxford**, **University of Coimbra**, and **Collegio Romano** — Derham's and Clavius's affiliations use neutral icons because no verified local emblems are recorded; Oxford's college does not reuse the Cambridge or Dublin Trinity emblems.
- **University of Perugia** — Lilius's documented medicine lectureship uses the neutral icon because no verified local emblem is recorded.
- **Graz University of Technology** — Tesla's student affiliation uses the neutral icon because no verified local emblem is recorded; the separate University of Graz emblem does not represent this institution.
- **Vienna Polytechnic Institute**, **Prague Polytechnic Institute**, and **Mining and Forestry Academy, Schemnitz** — Doppler's affiliations use neutral icons because no verified local emblems are recorded; the separate University of Vienna and Charles University emblems do not represent the polytechnic institutes.
- **Paris Observatory**, **Polytechnic College, Copenhagen**, **Royal Danish Military Academy**, **Politecnico di Milano**, **Technische Hochschule Stuttgart**, and **University of Lille** — Arago's, Ludvig Lorenz's, Abraham's, and Sagnac's affiliations use neutral icons because no verified local emblems are recorded (and Copenhagen's Polytechnic College is distinct from the University of Copenhagen).
- **Institute of Sciences of Bologna**, **University of Giessen**, **Rensselaer Polytechnic Institute**, and **Royal College of Chemistry** — Galvani's, Röntgen's, Rowland's, and Crookes's affiliations use neutral icons because no verified local emblems are recorded (and neither the historical Institute of Sciences of Bologna nor the Royal College of Chemistry reuses successor emblems).
- **Scuola Normale Superiore di Pisa**, **Technical University of Munich**, and **Collège des Quatre-Nations** — Ricci-Curbastro's and d'Alembert's affiliations use neutral icons because no verified local emblems are recorded; the Technical University of Munich does not reuse the LMU Munich emblem, and Collège des Quatre-Nations does not substitute the wider University of Paris seal.

The full asset provenance, licence information, and institutional-use caveats are recorded in [`images/institutions/ATTRIBUTION.md`](images/institutions/ATTRIBUTION.md).

Discovery entries use `year`, `title`, `discoverer`, `details`, `particle`, and `color`. They can include `scientist_ids` for linked discoverers and `theorist_ids` for linked scientists whose theoretical prediction the event validates. Conference entries use `year`, `title`, `location`, `historical_map`, `details`, `particle`, and `attendee_ids`, containing scientist keys from `data/scientists.yaml`. `historical_map` contains `year` and `url` values for a period-appropriate archival map. A conference can also include a `photo` object with `src`, `alt`, `caption`, `credit`, and `source`; cards display it only when present and link the credit to its archival source. Conference detail cards link the location to Google Maps, link the period map separately, and list attendees with links to their timeline nodes. Historical event entries use `title`, `shortTitle`, `startYear`, `endYear`, `details`, and `color`, and can also use `attendee_ids`. `shortTitle` is the compact timeline label used when the full event title does not fit its duration band; use a familiar abbreviation where one exists, or a short recognisable name otherwise.

Conferences can also use `theorist_ids` to link intellectual contributors separately from attendees, as with Avogadro at Karlsruhe. Historical-map year labels can preserve approximate dates such as "late 1850s".

Place portrait files under `images/` and cartoon variants under `images/cartoons/`, then run `python tools/generate-thumbnails.py` (it needs Pillow). The timeline loads the small WebP thumbnails it writes to `images/thumbs/`, falling back to the originals, and the tapestry uses WebP copies of its panoramas. For filenames containing both a surname and given name, use surname-first order—`surname_givenname.ext`—so related people sort and scan predictably. Keep surname particles together, and use a surname-only filename when it is already unambiguous. People without a verified portrait can keep `images/default.png`; the timeline and details panel show their initials instead, with a note in the panel. Images that fail to load fall back to the photograph, then to initials.

Cartoon portraits follow the repo-local [Paper Trails cartoon portrait skill](.agents/skills/papertrails-cartoon-portrait/SKILL.md). It defines the recognisable caricature house style, prompt structure, crop constraints, and acceptance checks. See the [collection audit](docs/cartoon-portrait-audit.md) for the current migration priorities.

The displayed date range and layout constants can be changed in `src/config.js`. Every horizontal position is calculated by `src/timeScale.js`.

Run the unit tests with `node --test tools/*.test.mjs`. The timeline starts at `START_YEAR` and automatically ends at the browser's current year.

## Project structure

```text
.
|-- index.html                 Page markup and controls
|-- style.css                  Layout, timeline, modal, and theme styles
|-- script.js                  Application startup and pan/zoom interactions
|-- src/
|   |-- config.js              Date range and display settings
|   |-- dataLoader.js          YAML loading and reverse relationships
|   |-- minimap.js             Overview strip
|   |-- modalManager.js        Details panel, history, and citations
|   |-- portraits.js           Portrait selection and initials fallbacks
|   |-- search.js              Search index and combobox
|   |-- tapestryRenderer.js    Tapestry ribbon layout
|   |-- tapestryScenes.js      Tapestry artwork atlas
|   |-- themeManager.js        Theme selection
|   |-- timelineLayout.js      Pure layout rules for people, publications, and lanes
|   |-- timeScale.js           Even-time and even-density scales, and the zoom slider
|   |-- timelineRenderer.js    Timeline element rendering
|   `-- urlState.js            Shareable view state in the URL
|-- data/                      Timeline content in YAML
`-- images/                    Photographic and cartoon portraits
```

## License

This project is released into the public domain under [The Unlicense](LICENSE). Third-party images retain the terms listed in [the portrait attribution file](images/ATTRIBUTION.md), [conference-photo attribution file](images/conferences/ATTRIBUTION.md), and [institutional-emblem attribution file](images/institutions/ATTRIBUTION.md).

## Prototype record identities

Prototype records carry persisted `id` values and frozen `legacyKey` aliases. New links use IDs; old positional links resolve through those aliases. IDs are assigned once, independent of title edits or data order. Never renumber IDs or recompute legacy aliases when inserting/reordering records. New records need an unused ID and normally no legacy alias. Scientist keys retain their existing identity.

This work targets `prototype/ui-pass2` only. See `docs/ui-improvements/ui-improvement-analysis-second-pass.html` for the approved prototype plan.

The [missing-scientist audit](docs/missing-scientist-audit.md) tracks scientists named in discovery and conference records who need their own profiles. Millikan is followed by Stern and Gerlach; the remaining candidates continue in subsequent additions.

The [Context drawing instructions](docs/context-drawing-instructions.html) are the standing instructions for the context depictions in all three modes: Bars, Landscape and Tapestry. Consult them before drawing, composing or changing the context display, and keep them current when new user decisions change the specification. They take precedence over superseded context proposals and implementation notes.

## Curated relations and trails (prototype)

`data/relations.yaml` defines stable endpoints, a relation kind, a precise claim and evidence with an HTTPS URL, label and locator. Supported kinds are documented influence, prediction/test, competing explanations and conceptual bridge. A conceptual bridge is an editorial connection, not a historical influence assertion. `data/trails.yaml` defines an ordered question-led reading route. Each stop has its own claim, significance and evidence; every transition explicitly references a matching relation. Validation rejects dangling IDs, unsupported claims and malformed transitions before rendering. Relation networks can contain cycles. New records must retain existing IDs and aliases.
