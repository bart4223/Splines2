# Splines – ToDo

Status as of 2026-12-26: Phases 1 and 2 done, Phase 3 delivered, waiting for test

## Milestones

| Milestone | Goal | Phase | Status |
|---|---|---|---|
| M0 Plan | The plan is approved | 0 | ✅ Done |
| M1 Draw | Mouse and commands produce the same curve | 1 | ✅ Done |
| M2 Fly | The ship keeps its speed, even in tight curves | 2 | ✅ Done |
| M3 Mac app | Paths can be saved, loaded and flown in the installed app | 3 | 🟡 In test |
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

## Phase 2 – Flying ✅

- [x] Arc length table with accuracy tests
- [x] Saucer sprite from Asteroids (`id_1.png`)
- [x] Rotate with the path (cannon side first)
- [x] One ship per window, model prepared for several
- [x] `Ship.SetSpeed`, `Ship.Fly`, `Ship.Stop`, `Spline.Length`
- [x] Sample paths: circle, figure eight, slalom (`Spline.Sample`)
- [x] Tested by Bart4223

## Phase 3 – Curve types, files and Mac app 🟡

- [x] B-spline and natural cubic spline, `Spline.SetType`
- [x] Overlay curve types (checkbox "Vergleich", `Window.Overlay`)
- [x] Script runner with `//` comments, sample `samples/Orbit.txt`
- [x] Save the active spline as a script (`File.SaveScript`)
- [x] Own JSON format (`*.splines.json`), save as download, open in a new window
- [x] Optional modern look (checkbox, remembered)
- [x] Menu and Dock icon for the Mac app
- [x] Arrange windows as in Curves (`Window.Arrange`)
- [x] Toolbar grouped into panels
- [x] Hide the splines while the ship flies (`Window.ShowSpline`)
- [x] Coordinate system and starry sky (`Window.Axes`, `Window.Stars`)
- [ ] Install as Mac app and verify (Bart4223)
- [ ] Tested by Bart4223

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
