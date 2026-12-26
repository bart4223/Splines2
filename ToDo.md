# Splines – ToDo

Status as of 2026-12-26: Phase 1 done, Phase 2 delivered, waiting for test

## Milestones

| Milestone | Goal | Phase | Status |
|---|---|---|---|
| M0 Plan | The plan is approved | 0 | ✅ Done |
| M1 Draw | Mouse and commands produce the same curve | 1 | ✅ Done |
| M2 Fly | The ship keeps its speed, even in tight curves | 2 | 🟡 In test |
| M3 Mac app | Paths can be saved, loaded and flown in the installed app | 3 | ⬜ Open |
| M4 Extras | Selected extras work | 4 | ⬜ Optional |
| M5 Wiki | One GIF per phase | 5 | ⬜ Open |

## Phase 0 – Preparation ✅

- [x] Read the legacy code (Splines, Uniwork, Asteroids)
- [x] Define goal, scope and technology
- [x] Plan phases and milestones
- [x] Approve the plan

## Phase 1 – Drawing ✅

- [x] Project setup and domain core with tests
- [x] Catmull-Rom and Bézier splines
- [x] Multiple windows, each with its own document and undo history
- [x] Add, move and delete control points; open and close paths
- [x] Console with basic commands, suggestions and Tab completion
- [x] Undo and redo
- [x] Dark mode following the system setting
- [x] Tested by Bart4223

## Phase 2 – Flying 🟡

- [x] Arc length table with accuracy tests
- [x] Saucer sprite from Asteroids (`id_1.png`)
- [x] Rotate with the path (cannon side first)
- [x] One ship per window, model prepared for several
- [x] `Ship.SetSpeed`, `Ship.Fly`, `Ship.Stop`, `Spline.Length`
- [x] Sample paths: circle, figure eight, slalom (`Spline.Sample`)
- [ ] Tested by Bart4223

## Phase 3 – Curve types, files and Mac app ⬜

- [ ] B-spline and natural cubic spline
- [ ] Overlay curve types
- [ ] Script runner with `//` comments
- [ ] Own JSON format (`*.splines.json`), save as download
- [ ] Optional modern look
- [ ] Install as Mac app and verify

## Phase 4 – Optional ⬜

- [ ] Several ships
- [ ] De Casteljau animation
- [ ] Curvature display
- [ ] Speed profile with an easing curve
- [ ] PNG or SVG export

## Phase 5 – Wiki ⬜

- [ ] GIFs (640 × 480) for phases 1–4
- [ ] English headings for `wiki.md`

## Decisions (2026-12-25)

- No further legacy code exists
- One ship to start with, several later
- Multiple windows, as in Grids and Clocks
- The ship rotates with the path

## Not planned for now

- Steering the ship by hand
- 3D
