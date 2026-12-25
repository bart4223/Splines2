# Splines

Splines is a spline lab: draw curves, calculate them and let a small spaceship fly along them. It is a new design in TypeScript, built as an installable artifact app like Grids.

Status: Phase 0 is waiting for approval. There is no runnable code yet. See [ToDo.md](ToDo.md).

## Starting point

The [original repository](https://github.com/bart4223/Splines) is a skeleton. First approaches to the math are in [Uniwork](https://github.com/bart4223/Uniwork).

| Area | What exists today |
| --- | --- |
| Splines | start window with "Show" and "Quit", configuration, build files |
| `NGSpline2D` (Uniwork) | list of control points; each pair of points makes a JavaFX `SplineInterpolator`; values are only printed to the console |
| `NGSplineManager` (Uniwork) | manages and calculates several splines |
| Animation (Uniwork) | transition along an easing curve with fixed values, with a ToDo in the code |
| Drawing | not available |

A `SplineInterpolator` describes how speed changes between 0 and 1, not a path through points. The geometry is therefore built from scratch. The `SplineApplicationModule` referenced in `definition.adf` does not exist any more.

The ship graphic is `id_1.png` (32 × 32 pixels) from [Asteroids](https://github.com/bart4223/Asteroids).

## Features (planned)

- **Draw:** add, move and delete control points; the curve follows immediately. Open and closed paths.
- **Calculate:** position, tangent and length. Catmull-Rom and Bézier first, then B-spline and natural cubic spline.
- **Fly:** the saucer from Asteroids keeps a constant speed and rotates with the path, cannon side first.
- **Windows:** several windows, as in Grids and Clocks.
- **Console:** a simple input line with history, following the pattern from Clocks.
- **Not for now:** steering the ship by hand, 3D. Several ships follow later.

## Architecture

```mermaid
flowchart TD
    Mouse --> Commands
    Console --> Commands
    Script[Script file] --> Commands
    subgraph Core[Core without UI, test-driven]
        Commands[Commands, undoable] --> Document[Document: splines and control points]
        Document --> Geometry[Geometry: position, tangent, arc length]
    end
    Geometry --> Canvas
    Geometry --> Ship[Spaceship]
```

The core knows neither canvas nor file system. The presentation only reads what the core calculates.

## Domain model

| Term | Content | Rule |
| --- | --- | --- |
| Document | splines, active spline | names are unique |
| Spline | name, type, open or closed, points | drawn from two points on |
| Control point | x, y; with handle for Bézier | stable ID |
| Curve | calculated: position and tangent at t | immutable, created anew |
| Arc length table | distance s to parameter t | basis for constant speed |
| Spaceship | spline, distance s, speed | speed in pixels per second |
| Command | e.g. add point | undoable, also usable from scripts |

## Console commands

The commands follow the notation of Grids. A script is a text file with the same lines and `//` comments.

| Command | Effect | Phase |
| --- | --- | --- |
| `Spline.New Orbit CatmullRom` | create a spline | 1 |
| `Spline.AddPoint 100 200` | append a control point | 1 |
| `Spline.MovePoint 2 320 100` | move the second point | 1 |
| `Spline.DeletePoint 3` | delete the third point | 1 |
| `Spline.Close`, `Spline.Open` | close or open the path | 1 |
| `Application.Help` | list all commands | 1 |
| `Spline.Length` | print the length | 2 |
| `Ship.SetSpeed 150` | set the speed | 2 |
| `Ship.Fly`, `Ship.Stop` | start or stop the flight | 2 |
| `Spline.SetType BSpline` | change the curve type | 3 |

## Roadmap

Every phase ends with a usable version. Details and status are in [ToDo.md](ToDo.md).

1. **Drawing:** core with tests, Catmull-Rom and Bézier, points by mouse, several windows, console with basic commands, undo. Done when mouse and commands produce the same curve.
2. **Flying:** arc length, spaceship, speed, start and stop. Done when the ship is equally fast in tight curves.
3. **Curve types, files and Mac app:** B-spline and natural spline, overlay, scripts, save and load as JSON, installation.
4. **Optional:** several ships, De Casteljau animation, curvature display, speed profile with an easing curve as in Uniwork, PNG or SVG export.

Standards from earlier rebuilds:

- Console with suggestions while typing and Tab completion (Phase 1)
- Dark mode following the system setting (Phase 1), "Modern look" checkbox (Phase 3)
- Several sample paths, e.g. circle, figure eight and slalom (Phase 2)
- One wiki GIF per phase at the end

## File access on the Mac

As in Grids: a file picker to open and a download to save. This needs no full file access; every save creates a new file.

## Risks

- **Constant speed:** the arc length is approximated numerically and recalculated while dragging. Tests check the accuracy.
- **Cusps:** where the tangent becomes zero, the ship keeps its last direction.
- **Changing the type:** a B-spline does not pass through the control points and Bézier needs handles, so the path changes its shape.
- **Installed app:** saving by download is tested at the start of Phase 3.

## Build (planned)

Requires Node.js.

```sh
npm install
npm run build   # creates dist/Splines.html
npm run check   # type check
npm test        # build and run the core tests
```

The user interface is in German.

## Project structure (planned)

| Path | Content |
| --- | --- |
| `src/core.ts` | domain model, geometry and commands, no DOM |
| `src/files.ts` | JSON format |
| `src/script.ts` | script parser and interpreter, no DOM |
| `src/ui.ts`, `src/page.html` | user interface |
| `test/` | tests for the core and file format |
