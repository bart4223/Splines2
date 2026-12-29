# Splines – ToDo

Status as of 2026-12-27: all phases (0 to 5) done

## Milestones

| Milestone | Goal | Phase | Status |
|---|---|---|---|
| M0 Plan | The plan is approved | 0 | ✅ Done |
| M1 Draw | Mouse and commands produce the same curve | 1 | ✅ Done |
| M2 Fly | The ship keeps its speed, even in tight curves | 2 | ✅ Done |
| M3 Mac app | Paths can be saved, loaded and flown in the installed app | 3 | ✅ Done |
| M4 Extras | Selected extras work | 4 | ✅ Done |
| M5 Wiki | One GIF per phase | 5 | ✅ Done |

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

## Phase 3 – Curve types, files and Mac app ✅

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
- [x] Install as Mac app and verify (Bart4223)
- [x] Tested by Bart4223

## Phase 4 – Optional ✅

- [x] Several ships (`Ship.Add`, `Ship.Remove`, `Ship.SetSpeedOf`)
- [x] De Casteljau animation (`Window.Casteljau`)
- [x] Curvature display (`Window.Curvature`)
- [x] Speed profile with an easing curve (`Ship.SetProfile`)
- [x] PNG and SVG export (`File.ExportPng`, `File.ExportSvg`)
- [x] Display options moved into the menu "Anzeige"
- [x] The antenna light of the saucer blinks
- [x] More sample paths: heart, star, flower, trefoil, loops, spiral, wave, racetrack
- [x] Shooting stars in the starry sky
- [x] `Application.Dark`
- [x] Animated GIF export (`File.ExportGif`)
- [x] Tested by Bart4223

## Phase 5 – Wiki ✅

- [x] GIFs (640 × 480) for phases 1–4 (`images/`)
- [x] English headings for `wiki.md`
- [x] Copy `wiki.md` into the GitHub wiki and check (Bart4223)

## Later additions

- [x] Select and move several or all points at once (Bart4223)

## Decisions (2026-12-25)

- No further legacy code exists
- One ship to start with, several later
- Multiple windows, as in Grids and Clocks
- The ship rotates with the path

## Not planned for now

- Steering the ship by hand
- 3D
