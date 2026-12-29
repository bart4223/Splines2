# Splines

Splines is a spline lab: draw curves, calculate them and let a small spaceship fly along them. It is a new design in TypeScript, built as an installable artifact app like Grids.

Status: all phases are done and tested; the wiki page is [wiki.md](wiki.md). Open `dist/Splines.html` in a browser. See [ToDo.md](ToDo.md).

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

## Features

Drawing, windows and console work since Phase 1, length and flight since Phase 2, further curve types, files and scripts since Phase 3, the extras since Phase 4.

- **Draw:** add, move and delete control points; the curve follows immediately. Open and closed paths.
- **Calculate:** position, tangent and length. Catmull-Rom, Bézier, B-spline and natural cubic spline, also side by side in one window.
- **Keep:** save and open `*.splines.json`, run command scripts.
- **Fly:** the saucer from Asteroids keeps a constant speed (or follows a speed profile) and rotates with the path, cannon side first. The red light on its antenna blinks.
- **Look inside:** the construction of De Casteljau as an animation, the curvature as a comb with the smallest radius.
- **Export:** the current window as PNG or animated GIF, its splines as SVG.
- **Windows:** several windows, as in Grids and Clocks.
- **Console:** a simple input line with history, following the pattern from Clocks.
- **Several ships:** up to 12 per window, at equal distances, each with its own speed if wanted.
- **Not for now:** steering the ship by hand, 3D.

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
| `Spline.Move 20 -10`, `Spline.Move 20 -10 1,3,5-8` | move all points, or only the listed ones | 1 |
| `Spline.SelectAll` | select all points | 1 |
| `Spline.Close`, `Spline.Open` | close or open the path | 1 |
| `Spline.Select Orbit`, `Spline.Delete`, `Spline.List` | choose, delete or list splines | 1 |
| `Spline.SetHandle 1 60 -50` | set a Bézier handle | 1 |
| `Edit.Undo`, `Edit.Redo` | undo or redo | 1 |
| `Window.New`, `Window.Select 2` | open or choose a window | 1 |
| `Application.Help`, `Application.Clear` | list all commands, clear the console | 1 |
| `Spline.Length` | print the length | 2 |
| `Spline.Sample Heart` | add a sample path: Circle, Eight, Slalom, Heart, Star, Flower, Trefoil, Loops, Spiral, Wave, Racetrack | 2 |
| `Ship.SetSpeed 150` | set the speed | 2 |
| `Ship.Fly`, `Ship.Stop` | start or stop the flight | 2 |
| `Spline.SetType BSpline` | change the curve type: CatmullRom, Bezier, BSpline, Natural | 3 |
| `Window.Arrange` | tile all windows over the free area (button "Anordnen", Cmd+9 in the Mac app) | 3 |
| `Window.ShowSpline Off` | hide the splines while the ship flies (checkbox "Bahn") | 3 |
| `Window.Axes On` | coordinate system with grid ("Achsen" in the menu "Anzeige"); origin top left, y grows downwards | 3 |
| `Window.Stars On` | starry sky behind the splines ("Sternenhimmel" in the menu "Anzeige"), now and then with a shooting star | 3 |
| `Window.Overlay On` | show the active points with all curve types | 3 |
| `File.Save`, `File.Open` | save the window, open a file in a new window | 3 |
| `Script.Run` | pick a script file and run it | 3 |
| `File.SaveScript` | save the active spline as a script (`Name.txt`) | 3 |
| `Application.ModernLook On` | switch the modern look | 3 |
| `Application.Dark`, `Application.Dark On` | dark mode: On, Off, Auto (system) or, without a value, switch ("Dunkel" in the menu "Anzeige") | 4 |
| `Ship.Add`, `Ship.Remove` | add a ship on the active spline or remove the last one (buttons "+" and "−") | 4 |
| `Ship.SetSpeedOf 2 300` | give the second ship its own speed | 4 |
| `Ship.SetProfile EaseInOut` | speed along a lap: Linear, EaseIn, EaseOut, EaseInOut | 4 |
| `Window.Casteljau On` | animate the construction of De Casteljau | 4 |
| `Window.Curvature On` | curvature comb and smallest radius | 4 |
| `File.ExportPng`, `File.ExportSvg` | save the window as picture, its splines as SVG (list "Export …") | 4 |
| `File.ExportGif`, `File.ExportGif 5` | record the window as an animated GIF: one lap of the first flying ship (1 to 10 s) or the given seconds (0.5 to 15), 20 pictures per second, in the size of the window | 4 |

Tab or the right arrow takes the grey proposal, arrow up and down walk through the history. Several pasted lines run one after the other.

A script is checked completely before the first command runs, so a typing error changes nothing. At run time it stops at the first failing line and names it. See `samples/Orbit.txt`.

"Anordnen" lays all windows side by side. A window whose curves no longer fit shows them smaller; the coordinates stay as they are.

`File.SaveScript` writes the active spline with points, handles, type and open or closed, followed by `Ship.SetSpeed` with the speed of the window, the speed profile, `Ship.Fly` and one `Ship.Add` for every further ship. The script runs in a window that has no spline of that name; remove the `//` before `Window.New` to open a new one.

## Ships, construction and curvature

- Ships added with `Ship.Add` are spread at equal distances. `Ship.Stop` and `Ship.Fly` act on all ships. `Ship.SetSpeed` sets the speed of the window and takes back own speeds.
- A speed profile is an easing curve from time to distance, as `SplineInterpolator` does in JavaFX and Uniwork. A lap takes as long as without it. It is drawn in the lower right corner with one dot per ship. With a profile the ships are equally spaced in time, not in distance.
- De Casteljau follows the first flying ship on the active spline; without one it runs along the path by itself.
- The teeth of the curvature comb point away from the centre of the bend and are longer the tighter it is (cut off at a fixed length). Jumps show where the curvature is not continuous, for example at the points of a Catmull-Rom spline.
- The speed profile is saved in files and scripts, own speeds of single ships are not.

## Curve types

| Type | Through the points | Note |
| --- | --- | --- |
| Catmull-Rom | yes | a point changes only its neighbourhood |
| Bézier | yes | handles; without own handles it equals Catmull-Rom |
| B-spline | no, except both ends of an open path | very smooth, local |
| Natural cubic | yes | equal curvature at every joint, a point changes the whole path |

## File format

`*.splines.json` holds the splines of one window with name, type, open or closed, points and handles, plus the active spline, the speed of the ship and the speed profile. Files are checked when opened.

## Mac app

Open the artifact in the Claude desktop app and choose "Install as app" in its menu. The app has its own icon and the menus Datei, Spline and Ansicht. After an update quit it with Cmd+Q and start it again.

## Controls

The toolbar is grouped into the panels Fenster, Datei, Spline, Bearbeiten, Schiff and Ansicht.

| Action | Input |
| --- | --- |
| Add a point | click on empty space |
| Move a point or Bézier handle | drag |
| Delete the selected points | Delete or Backspace |
| Add or remove a point from the selection | Shift-click |
| Select points with a rectangle | Shift-drag on empty space |
| Select all points | Cmd/Ctrl+A or "Alle" |
| Move the selection | drag one of its points, or arrow keys (Shift: 10 px) |
| Move the whole spline | Alt-drag anywhere |
| Clear the selection | Escape |
| Undo / redo | Cmd+Z / Shift+Cmd+Z (Ctrl works too) |
| Save / open | Cmd+S / Cmd+O |
| Start / stop the ship | button "Fliegen" / "Stopp" |
| Speed | field "Tempo", 1 to 2000 pixels per second; list next to it for the profile |
| Add / remove a ship | buttons "+" / "−" |
| Axes, stars, comparison, curvature, De Casteljau, modern look | menu "Anzeige" |

A ship stays on the spline on which it started. At the end of a path it continues at the start. While points are moved it keeps its relative place. Without the checkbox "Bahn" only the ship is visible during the flight; the mouse changes nothing then, and the splines come back when the ship stops.

## Roadmap

Every phase ends with a usable version. Details and status are in [ToDo.md](ToDo.md).

1. **Drawing:** core with tests, Catmull-Rom and Bézier, points by mouse, several windows, console with basic commands, undo. Done when mouse and commands produce the same curve.
2. **Flying:** arc length, spaceship, speed, start and stop. Done when the ship is equally fast in tight curves.
3. **Curve types, files and Mac app:** B-spline and natural spline, overlay, scripts, save and load as JSON, installation.
4. **Optional:** several ships, De Casteljau animation, curvature display, speed profile with an easing curve as in Uniwork, PNG or SVG export.

Standards from earlier rebuilds:

- Console with suggestions while typing and Tab completion (Phase 1)
- Dark mode following the system setting (Phase 1), "Modern look" in the menu "Anzeige" (Phase 3)
- Several sample paths, e.g. circle, figure eight and slalom (Phase 2)
- One wiki GIF per phase at the end

## File access on the Mac

A file picker to open and a download to save. This needs no full file access; every save creates a new file.

## Risks

- **Constant speed:** the arc length is approximated numerically and recalculated while dragging. Tests check the accuracy.
- **Cusps:** where the tangent becomes zero, the ship keeps its last direction.
- **Changing the type:** a B-spline does not pass through the control points and Bézier needs handles, so the path changes its shape.
- **Installed app:** menu, icon and saving can only be verified in the installed app.

## Build

Requires Node.js 22.18 or newer (the tests run TypeScript directly).

```sh
npm install
npm run build   # creates dist/Splines.html
npm run check   # type check
npm test        # run the core tests
```

The user interface is in German.

## Project structure

| Path | Content |
| --- | --- |
| `src/core/geometry.ts` | Catmull-Rom and Bézier as cubic segments |
| `src/core/arclength.ts` | arc length table, pose at a distance |
| `src/core/ship.ts`, `samples.ts` | flight state and sample paths |
| `src/core/document.ts` | domain model, changes and undo history |
| `src/core/arrange.ts` | tiling of the windows and fitting their content |
| `src/core/backdrop.ts` | grid lines and stars |
| `src/core/script.ts`, `files.ts` | script runner and file format |
| `samples/` | sample script |
| `src/core/commands.ts` | command table, execution, help and proposals |
| `src/ui.ts`, `src/page.html` | user interface |
| `src/assets/saucer.png` | ship sprite from Asteroids |
| `tests/` | tests for the core |
