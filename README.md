# Hong Kong & Macau Concert Seats View

An interactive 3D seating-plan viewer for Hong Kong and Macau concert venues. Explore the
arena in 3D, hover any seat to see its **section · row · seat number**, search
for a specific seat, and fly the camera straight to it.

---

## Features

- 🏟️ Interactive 3D venue models (orbit · zoom · pan)
- 🖱️ Hover any seat → live tooltip with section, row and seat number
- 🔍 Seat search with camera fly-to and pin highlight
- ♿ Wheelchair platforms and arena-floor wheelchair zones
- 🎭 Multiple seating layouts per venue (e.g. centre stage / end stage)
- 🔗 Deep-linkable routes per venue and layout
- 📱 Touch-friendly phone layout with a bottom-sheet control panel

The home page (`/`) lists every venue as a card; pick one (or one of its
layouts) to open the 3D seat view. The
earlier concert portal (guides, listings and venue pages) lives on the
[`portal`](https://github.com/andrewmmc/concert/tree/portal) branch.

## Currently supported

| Venue | Layouts | Route |
|-------|---------|-------|
| **Hong Kong Coliseum** 香港體育館 | Centre Stage 四面台 (360°) | `/viewer/hkc/center-stage/` |
| | End Stage 三面台 (with arena-floor Brown Gate blocks) | `/viewer/hkc/end-stage/` |
| **Queen Elizabeth Stadium** 伊利沙伯體育館 | Five arena layouts | `/viewer/qes/end-stage/` |
| **Kai Tak Arena** 啟德體藝館 | End Stage 正面舞台 | `/viewer/kta/end-stage/` |
| **Kai Tak Stadium** 啟德主場館 | Fixed stadium seating plan | `/viewer/kts/stadium/` |
| **Hong Kong Stadium** 香港大球場 | End Stage 正面舞台 (pitch floor blocks) | `/viewer/hks/end-stage/` |
| | Stadium 大球場 (fixed seats) | `/viewer/hks/stadium/` |
| **AsiaWorld Expo (Hall 1 Arena)** 亞洲國際博覽館 | AWA-ES-22297-23 Rev4 End Stage | `/viewer/awe/end-stage/` |
| **AsiaWorld Expo (Halls 6, 8 & 10)** 亞洲國際博覽館 | TH8400 End Stage | `/viewer/awe-halls/th8400/` |
| | TH5600 End Stage (Halls 8 & 10) | `/viewer/awe-halls/th5600/` |
| **Studio City Event Center** 新濠影滙綜藝館 (Macau) | End Stage 正面舞台 | `/viewer/studio-city/end-stage/` |
| | End Stage + Runway 正面舞台連伸展台 | `/viewer/studio-city/runway/` |
| **Macao Forum** 澳門綜藝館 (Macau) | End Stage 正面舞台 (estimated) | `/viewer/macao-forum/end-stage/` |

The Kai Tak Stadium model places every seat at the centre printed on the
project source drawing, with the drawing's own row letters and seat numbers.
Seat numbers run continuously around each stand (the north/east stands and the
south/west stands each start again at 1), so a section's rows share one number
range such as 381–407 in section 216. Level 2 rows run to FF/GG, and to YY in
the deep west stand; Level 5 blocks have lower rows A–M (A–J beside a
vomitory) and upper rows AA–QQ. The drawing labels 40 radial aisle lines
(501–540) around 39 Level 5 blocks; blocks take the number at their clockwise
start, giving 501–539, and each block matches gate L5-01 to L5-39. Wheelchair
and companion positions are searchable as row WX. Every section reconciles
with its gate table, for 47,459 bowl seats, 512 companion positions, and 512
wheelchair positions; loge boxes, VS suites and media desks are excluded.

The Hong Kong Stadium model traces the LCSD seating layout: every printed
seat cell was detected and grouped under the nearest section number, giving
39,635 seats against LCSD's 39,916 (Main Level 101–139, Suite Level 201–232,
Upper Level 301–334). The main bowl keeps the plan's own positions at 22 px
per metre; the plan draws the East and West Suite and Upper levels beside the
main level, so those rows are moved back over the main stands. Row and seat
numbers are estimated (rows count from the front of each stand, seats from the
right-hand end facing the pitch) and the 200 wheelchair spaces are not placed.
No ticketing seat map for a concert here was found, so the end-stage
layout — a stage in front of the closed North Stand and 5,940 seats in fifteen
pitch blocks A1–C5 — is estimated, and the whole plan is marked estimated.

The Kai Tak Arena end-stage plan reconstructs the two project source drawings
in `misc/kta/`: a globally numbered lower bowl and upper west stand (Blocks
102–113, 207–208) around an event floor of Blocks A–J. Seat ranges were
sampled cell by cell from the official concert plan, including the stepped
106–109 corners, the three aisle seats lost to each vomitory in rows L–Q and
the row-R wheelchair bays; seats sit on that plan's grid. Block 108's 224–250
band keeps rows A–E from the general venue map. The floor is arranged
around a central T-stage thrust, so the flanking blocks A–C and G–J face
inward toward the runway while Blocks D–F face the main stage down the centre.

Modelled from the official LCSD arena plans with the real HKC conventions:
40 gate aisles (Red 40–49, Blue 50–59, Green 60–69, Yellow 70–79), rows 1–39,
and seat numbers 81–98, where each block between two aisles holds the 80s of
the lower gate and the 90s of the higher one. Every printed block total is
reproduced: rows 1–15 sit in five straight blocks per side (retractable rows
1–8 in front of the middle three only) and curved (68) corner blocks, with
the eleven wheelchair platforms WP1–WP11 on rows 14–15. Green's lower blocks
step round a central vomitory. In total there are 11,452 centre-stage stand
seats. Arena 40 m × 40 m · ceiling 23 m · inverted-pyramid roof 41 m. The
end-stage layout withdraws rows 1–8, puts the stage at the Red Gate end and
adds 1,316 flat-floor seats in thirteen Brown Gate (啡閘) blocks (aisles
62–67, rows AA–S) plus two arena-floor wheelchair seating zones.

- [Centre-stage seating plan (PDF)](https://www.lcsd.gov.hk/en/hkc/common/form/hkc_center_stage.pdf)
- [End-stage seating plan (PDF)](https://www.lcsd.gov.hk/en/hkc/common/form/hkc_end_stage.pdf)

The AsiaWorld Expo Hall 1 model uses the MIRROR Solo Concert 2023
AWA-ES-22297-23 Rev4 drawing as its base, with Block 9 rows A–H restored by
estimate and wheelchair/helper positions omitted. Each restored row continues
row J's 34 seats (numbers 2–35), three seating banks and aisle gaps at an
11.33 pt row pitch. These 272 estimated seats bring the model to 9,932 seats:
7,394 stand seats (3,936 upper and 3,458 lower) and 2,538 floor seats
(A: 918, B: 1,080, C: 540). The original extracted data remains separate and
contains the PDF's 9,660 numbered seats. Other grey unsold cells are excluded;
Blocks 1, 17 and D are empty. Stand rows are A–M and N–Z, without I or O.
Floor A runs AA, AB, AC, then A–Z from the stage; B restarts at A through V
and C at A through K. Floor A omits seats 18–37 beside the catwalk. The main
stage, catwalk and LED substage follow the plan footprint; stand rise and
the roof remain schematic.

The AsiaWorld Expo Halls 6, 8 & 10 layouts trace every row, bank and stage
from the VIVA TH8400 and TH5600 drawings at a 0.5 m seat pitch. Both drawings
show the same Hall 10 seat riser: Block C is the narrow front, 18 rows on the
8"–40" platforms, and Block D is the wide back, 14 rows on the 48"–104"
platforms behind a 64" cross-aisle. Each riser row sits at its printed platform
height. The drawings carry no row or seat labels, so rows count from the stage
within each block and seats run across the full row from plan-left.

## Known limitations

- Seat dimensions are visual approximations and are scaled to fit the available
  spacing in each section, so their size is not physically exact.

## Roadmap — venues to support

- AsiaWorld-Expo Hall 10
- …and others

## Tech stack

- **Astro 5** with static, file-based routes and framework-free client scripts
- **three.js** for the 3D scene (instanced seats, raycast picking, orbit controls)
- Generated viewer routes — `/viewer/<venue>/<layout>/`

Legacy hash links such as `#/<venue>/<layout>` redirect to the matching Astro
route, and retired portal URLs (`/guide/`, `/venues/<venue>/`, …) redirect into
the viewer.

### Seat links

Add `section`, `row` and `seat` query parameters to a viewer route to open
straight to that seat's stage view, for example
`/viewer/hkc/center-stage/?section=40&row=21&seat=87`. Values use the same
labels as the seat search and are case-insensitive. Selecting a seat keeps the
address bar in sync, and the seat card's **Share** / **Copy link** button shares
or copies the link. A seat that does not exist in the chosen layout opens the
overview with a "linked seat not found" notice.

## Getting started

```bash
npm install
npm run dev      # → http://localhost:4321
```

Production build:

```bash
npm run build    # → dist/
npm run preview
```

## Adding a venue

Venues are data modules under `src/venues/`:

1. Create `src/venues/<name>.js` exporting an object with
   `{ id, name, zh, subtitle, dims, planUrl, layouts, sides, build(ctx, opts) }`
   (see `src/venues/hkc.js` for the shape). Optional `defaultCamera`
   (`{ target: [x, y, z], position: [x, y, z] }`) frames the initial view;
   missing entries fall back to the default framing.
2. Register it in `src/venues/index.js` (`venues` array).
3. Astro generates its viewer pages at build time, and the venue picker,
   sitemap and page metadata include it automatically.
4. Run `npm run og:images` (needs Google Chrome; set `CHROME_BIN` if it is not
   on `PATH` as `google-chrome`) to render its 1200×630 share image into
   `public/og/<id>.png`, then commit the PNG.

## Data sources

- Hong Kong Coliseum centre-stage seating plan —
  [LCSD](https://www.lcsd.gov.hk/en/hkc/common/form/hkc_center_stage.pdf)
- Hong Kong Coliseum end-stage seating plan —
  [LCSD](https://www.lcsd.gov.hk/en/hkc/common/form/hkc_end_stage.pdf)
- LCSD technical information (dimensions, capacity).
- Kai Tak Stadium seating plan — project source drawing in
  `misc/kts/stadium_seating_plan.pdf`.
- Kai Tak Arena seating plans — project source drawings in `misc/kta/`.
- Hong Kong Stadium —
  [LCSD seating layout](https://www.lcsd.gov.hk/en/stadium/hks/common/images/HKS_seating_layout.jpg),
  [LCSD stadium facilities](https://www.lcsd.gov.hk/en/stadium/hks/facilities.html)
  (capacity by level, pitch area, video screen and scoreboard sizes) and LCSD
  advertising photos for the roof, seats and South Stand boards. Seat
  positions are traced; row and seat numbers and the concert floor are
  estimated (see `src/venues/hks-seat-data.js`).
- AsiaWorld Expo Hall 1 MIRROR Solo Concert 2023 AWA-ES-22297-23 Rev4 —
  user-supplied source drawing, `misc/awe_hall1/AWA-ES-22297-23-Rev4.pdf`.
  The older Draft 02 drawing remains in the archive but is not used by the model.
- AsiaWorld Expo VIVA TH8400 and TH5600 end-stage plans — project source drawings in
  `misc/awe_halls/`.
- Studio City Event Center — official 2026 concert seat maps (SUHO and
  WE LOVE LIVE end stage, CNBLUE runway), the
  [Studio City venue page](https://www.studiocity-macau.com/en/attractions/studio-city-event-center),
  a [fan seat guide](https://ghost816.pixnet.net/blog/posts/12148038256) and
  [Hussey Seating photos](https://www.husseyseating.com/project/studio-city/).
  Sections, rows, restricted views and Club Seats follow the maps; most seats
  per row are estimated (see `src/venues/studio-city-data.js`).
- Macao Forum (Forum I) — the Culture and Sports Bureau
  [venue record](https://sport.dscd.gov.mo/api/cms/venue/detail?id=45)
  (4,055 seats, 45 m × 25 m performance area, 12 m clear height) and hall photo,
  the [2007 Asian Indoor Games venue sheet](https://www.changguan.cn/news_view_3473.html)
  (3,831 fixed seats) and Cultural Affairs Bureau concert listings priced by stands
  and floor stalls ([1996](https://www.icm.gov.mo/cn/events/detail/857)). No
  public concert map numbers the sections, so sections 101–120, rows, seats and
  floor blocks F1–F6 are estimated (see `src/venues/macao-forum-data.js`).
