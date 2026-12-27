# ChocoSort: two-robot packing cell

**A 3D simulation of two robot arms filling chocolate boxes without colliding.** The arms share one box, pick from four trays, and follow a schedule that is checked for collisions before it plays.

### [▶ Launch the live demo](https://ghadeerhabib334-pixel.github.io/Factory02/)

![Two arms filling a 3×3 box](docs/images/demo.gif)

| Box close-up | Top view |
| --- | --- |
| ![Box close-up](docs/images/box.jpg) | ![Top view](docs/images/top.jpg) |
| **Event sequence** | **Pattern editor** |
| ![Sequence panel](docs/images/sequence.jpg) | ![Pattern editor](docs/images/pattern.jpg) |

## Purpose

Two arms are faster than one only if they stay out of each other's way. This project explores that trade-off: how to split the work, share the box safely, and measure the time saved.

## Results

Simulated time to fill one 3×3 box, over 200 random patterns:

| Setup | Mean | Range |
| --- | --- | --- |
| One arm | 17.5 s | 16.6 to 18.6 s |
| **Two arms** | **9.7 s** | 9.0 to 10.4 s |

The second arm cuts the mean cycle time by **45%**. All **51 automated tests** pass (27 December 2026). They sample the planned motion for reach, clearance and shared-box conflicts.

## Features

- Two biglide arms, each driven by two carriages on a rail
- Vacuum gripping with Z stroke, vacuum and blow-off timing
- Automatic box ejection, conveyor queue and refill from an under-table store
- Auto and manual modes, E-Stop, and a pause when the conveyor is full
- Box pattern editor that syncs with the open station
- Timeline you can play, scrub or step through, plus a first-person view

## How it works

```mermaid
flowchart LR
    A[Box pattern] --> B[Scheduler]
    T[Random tray contents] --> B
    B --> K[Inverse kinematics]
    K --> C{Clearance and box free?}
    C -->|no| W[Wait or choose another job]
    W --> B
    C -->|yes| L[Timeline]
    L --> V[3D playback]
```

1. Each arm works on its own half of the table.
2. The scheduler picks the next job and turns each move into carriage positions.
3. Every candidate move is sampled against the other arm. Only one tool may be in the box zone at a time.
4. The finished timeline drives the 3D scene, so any moment can be replayed exactly.

## Run locally

Requires Node.js 18 or newer. There is nothing to install.

```bash
npm start     # then open http://localhost:8080
npm test
```

On Windows you can double-click `run.bat`.

**Shortcuts:** `Space` play or pause, `V` human view, `E` interact, `Esc` leave human view.

## Project structure

```text
js/sequencer.js       Scheduling and timeline
js/kinematics.js      Forward and inverse kinematics
js/collision.js       Clearance geometry
js/box-handling*.js   Box swap, conveyor and refill
js/scene.js, robot.js, industrial.js, factory-env.js   3D scene
pattern.html          Box pattern editor
tests/                Automated tests
```

## Built with

JavaScript (ES modules), Three.js, Node.js test runner

## Next version

[Factory03](https://github.com/ghadeerhabib334-pixel/Factory03) redesigns this cell around a single wall-mounted arm and three box sizes.

## Limits

Times come from an idealised motion model, not from real hardware.
