# The Collector’s Cabinet IV · Mobile Phones

Golden age wonders.

An interactive collection of five handsets from 1996–1999, with English and Traditional Chinese controls. Open [index.html](index.html) in a current WebGL browser after downloading the project or serve this directory with `python3 -m http.server 8000`. The models, sounds and software run locally. Calls are simulated.

## The five studies

The supplied three-view master sheets guide the shapes, mechanisms, markings and finishes. The models are visual reconstructions. Dimensions below are design targets in millimetres, excluding projecting antennas. The sheets are not reproduced in this repository.

| Model | Body target | Details to inspect |
| --- | --- | --- |
| Motorola StarTAC MG2-4D11 | 94 × 55 × 19 closed, 154 open | Full-length clamshell, recessed earpiece, twin inner badges, stepped battery and extendable mast |
| Nokia 8110 | 141 × 48 × 25 body | Full keypad enclosure, twin thumb ridges, satin bezel and three microphone ports |
| Ericsson T28s | 97 × 50 × 15 closed, 142 open | Left-hand fin and release, diagonal acoustic slots, compact YES / NO array, curved flip lip |
| Nokia 8810 | 107 × 46 × 18 closed, about 140 open | Twin receiver ports, shaped chrome slider, silver keycaps, IR window and flush battery hatch |
| Nokia 9000 Communicator | 173 × 64 × 38 body | Swivelling aerial, telephone underneath the keyboard, long hinge, inner application keys and LCD |

The corrected 8110 sheet specifies 141 mm closed and about 195 mm open. The cover rotates around a 347 mm radius, with 56 mm of travel along the arc. Only the display and receiver remain above the cover on the front. The 9000 sheet leaves its length unspecified, so this version retains the earlier 173 mm target. Normalized key legends replace unreadable lettering. The display software, logos, tones and internals are interpretations. This exhibit does not reproduce calibrated parts or original firmware.

## Handling

- Select a phone from the shelf. Drag to rotate, scroll or pinch to zoom, Shift-drag or use two fingers to pan. The nine-dot button frames the keypad.
- Tap the keys, or type digits, * and #. Enter calls, Esc ends, Backspace removes a digit and Delete clears. Space toggles the cover outside Notes.
- On the StarTAC use SND, END and CLR. STO saves the current number in session memory and RCL brings it back. Use the antenna button or tap the mast.
- Receive call closes the phone. Opening the 8110 gives a one-second interval to reject a call. Open the other flip phones or the 8810 to answer directly. Use Answer on the 9000, where opening and closing the case leaves a call connected.
- Open the Communicator and type, press Notes, or tap the inner display to use a text editor. The physical key next to Save writes one note to local browser storage. New starts an empty draft. The remaining application icons illustrate the period interface. They do not run a full suite of applications.

## Studio

[Cabinet-IV.blend](studio/Cabinet-IV.blend) contains one editable collection per handset. Frame 1 is closed and frame 42 is open. The build used Blender 5.3.1. The browser renders dynamic LCDs and replaces the master’s editable text with decals. Three.js r128 is bundled under [MIT terms](vendor/LICENSE-three.txt).

Run the commands below from the project root. The first checks the existing master against its web assets. The second creates a standalone HTML in the parent directory. The last runs the Playwright suite with Chromium installed.

```sh
blender -b studio/Cabinet-IV.blend --python-exit-code 1 -P studio/check_master.py
python3 studio/pack.py
node studio/check.cjs
```

The parametric source is [handsets.py](studio/handsets.py). Run `blender -b --factory-startup --python-exit-code 1 -P studio/handsets.py` only when regenerating. This overwrites the master and the generated scripts. Preserve any manual Blender edits separately. The exporter uses the generator’s object records and does not read manual changes from an existing blend.
