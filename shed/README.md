# Shed planning tools

The [10 × 16 shed explorer](../shed-explorer.html) uses the measured interior
and French-door dimensions for its starting layout. Its setback estimate assumes
the east wall follows the former fence alignment. The roof, assembly thicknesses
and equipment enclosure are schematic.

## Earlier 8 × 16 placement study

Open `../shed-planner.html` using the repository's local HTTP server. No new runtime
dependencies: the plan uses SVG and the 3D view uses existing vendored Three.js.

- Owner supplied nominal size: 8 × 16 ft, two spaces. The 16-ft facade has French
  doors; the storage entrance is on the viewer's right-hand 8-ft end.
- Existing geometry comes from `plan/generate_site_plan.py`: 45 × 148 ft lot,
  existing shed corners (8,6) and (26,18), house / deck silhouette.
- Cross-yard fence at x=26 from y=18 to y=45 is schematic, inferred from
  `images/02-handdrawn-siteplan-back-half.png` and owner description. Fence and a
  distinct framed, braced gate are shown by default. Editable defaults: 4-ft fence
  height, 4-ft gate width, gate starting 6 ft north of the existing shed. These are
  assumptions, not field measurements. Gate is rendered and checked closed; the
  plan's dashed swing is illustrative. Removing the fence affects collision
  checking as well as drawing. Pre-version-2 links and saved layouts migrate to a
  retained fence because they inherited the old demolition default. New explicit
  removal choices persist. The visible toolbar switch mirrors the sidebar control.
- Units are feet, x east, y north. Rotation 0° means French doors east, storage north.
- Default storage bay length 3 ft, roof overhang 0.75 ft, door width up to 5 ft,
  and door approach depth 3 ft are unverified assumptions. Door approaches are boxes,
  not measured swing arcs. Confirm partition and door positions before relying on fit.
- 5-ft planning guide is a user-adjustable comparison target, not a legal finding.
- Gap is minimum polygon-to-polygon wall distance. Roof clearance is measured to the
  new assumed roof edge; old roof overhangs are unknown. Visual layer toggles do not
  suppress collision checks. Building collisions return a zero gap plus a warning.
- 3D new-shed heights (8-ft eave, 10-ft ridge) are illustrative. Existing roofs, porch,
  landscaping and utilities are simplified or omitted. Delivery routing is not modeled.
- State and up to eight comparisons stay in localStorage. Shared layout hashes encode
  only sanitized model parameters. Localhost links require this local server.

Validation: `node --test shed/geometry.test.mjs`; repository gate: `./bin/check`.

The planner opens in 3D and dark mode initially. The light/dark preference persists
locally. A standard-placement gallery renders PNGs directly from the same Three.js
scene: rear-aligned (8-ft rear), fronts aligned (18-ft rear, fence conflict), and
south-facing (5-ft rear, storage approach clear of fence). Every gallery view retains
the fence and labels conflicts. PNG downloads and Explore buttons accompany each.
Model-derived 2400 × 1600 PNG exports live in `renders/near-alley.png`,
`renders/fronts-aligned.png`, and `renders/south-facing.png`. Re-export the gallery
images after changing geometry or renderer settings; they use daylight presentation
independently of the interactive viewer's light/dark preference.

## Ulrich research — October 3, 2026

The closest current official match is a customized
[Heritage](https://www.ulrichlifestyle.com/heritage-sheds): gable roof, a size range
covering 8 × 16, and finished-interior options. The exact model is unconfirmed.
[Garden Cottage](https://www.ulrichlifestyle.com/garden-cottage-sheds) has an
asymmetrical roof and is a weaker visual match.

Ulrich lists insulation, drywall and electrical wiring as
[custom shed options](https://www.ulrichlifestyle.com/news/how-much-do-storage-sheds-cost).
Its current [Texas Home Office offering](https://txsheds.ulrichlifestyle.com/)
advertises insulated walls and finished interiors. These do not establish the construction
of this specific used shed. Reviewed official pages did not provide a shed-specific
wall / vaulted-ceiling / floor insulation type or R-value schedule. Finished drywall
and storage OSB hide the assemblies; neither proves the insulation behind it. Request
the original order / build sheet or building identifier to confirm insulation, partition,
and whether the finish was factory installed.

Ulrich's [site preparation guidance](https://www.ulrichlifestyle.com/whyulrich) says
eaves can exceed nominal size (its example: 12 ft nominal, 14 ft overall). Actual roof
dimensions and moving access must be measured. The planner's 9-in overhang is an
adjustable placeholder, not an Ulrich specification.
