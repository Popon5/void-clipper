# Void Clipper

A Premiere Pro panel that turns a long VOD into individual clips. Give it timestamps or drop markers on your timeline, and it creates one subsequence per moment, numbers them, and files them in a bin.

## Contents

- [Features](#features)
- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Timestamp mode](#timestamp-mode)
- [Marker mode](#marker-mode)
- [Output settings](#output-settings)
- [How clips are named](#how-clips-are-named)
- [Known limitations](#known-limitations)
- [Troubleshooting](#troubleshooting)
- [Development](#development)

## Features

- Create clips from a pasted timestamp list
- Create clips around sequence markers
- Numbered clips, organised in a bin of your choice
- Frame formats: source, 16:9, 9:16, 1:1 and 4:5
- Scaling: keep, fit, fill or a custom value
- Set the X and Y position of clips
- Option to apply scale and position to the bottom video track only

## Requirements

- Adobe Premiere Pro 25.6 or newer
- Adobe Creative Cloud desktop app, to install the `.ccx` package

## Installation

1. Download the `.ccx` file from the repository's **Releases** page.
2. Double-click it.
3. Creative Cloud will warn that the plugin is from outside the Marketplace. Continue if you trust the source.
4. Open Premiere Pro and go to **Window > UXP Plugins > Void Clipper**.

## Quick start

1. Save your project. For your first run, use a copy.
2. Open your VOD sequence in the timeline.
3. Open Void Clipper.
4. Paste a line such as `00:00:10 - 00:00:20 | Test clip`.
5. Click **Create clips**.
6. Look for `Clip 1 - Test clip` in the **VOD Clips** bin.

## Timestamp mode

Write one clip per line:

```
start - end | title
```

The title is optional.

```
00:12:30 - 00:14:05 | Clutch fight
14:50 - 15:20
1:02:00 to 1:02:45 | Funny moment
```

- Times can be `mm:ss` or `hh:mm:ss`.
- Separate start and end with `-`, `–`, `—` or `to`.
- The end must be later than the start.
- Times are measured from the start of the sequence.

**Padding** adds the same number of seconds before and after every clip. With padding `5`, the range `01:00 - 01:30` becomes `00:55 - 01:35`.

## Marker mode

1. With no clip selected, press `M` at each moment to add a sequence marker.
2. Select the **Markers** tab.
3. Set the seconds to include before and after each marker (default `10`).
4. Click **Create clips**.

A marker at `05:00` with the default gives a clip from `04:50` to `05:10`. A marker's name becomes the clip title.

Every sequence marker is used, so remove any you added for other purposes.

## Output settings

### Format

The clip keeps the shorter side of your source. For a 1920×1080 source:

| Format | Clip size |
|---|---|
| Source | 1920×1080 |
| 16:9 | 1920×1080 |
| 9:16 | 1080×1920 |
| 1:1 | 1080×1080 |
| 4:5 | 1080×1350 |

### Scaling

| Option | Result |
|---|---|
| Keep | Scale is unchanged |
| Fit | Resizes so the whole source frame is visible; black bars are possible |
| Fill | Resizes to cover the new frame; edges may be cropped |
| Custom % | Sets Premiere's Scale to the number you enter |

Fit and Fill multiply the current scale, and assume the footage already fills the source sequence.

### Position

Choose **Set X and Y** to overwrite the position, using the same numbers as Effect Controls. The fields start at the centre of the chosen format, for example `540, 960` for 1080×1920. A blank field leaves that axis unchanged.

Choose the format first, because changing it resets X and Y.

### Scale and position only V1

Applies scaling and position to the bottom video track only. Use it when gameplay is on V1 and a facecam or overlay sits above it. When unticked, all video layers receive the same settings.

## How clips are named

- Without a title: `Clip 1`, `Clip 2`
- With a title: `Clip 1 - Clutch fight`
- Numbering continues from the highest clip number already in the bin.
- The default bin is `VOD Clips`.

## Known limitations

- Running the same list or markers twice creates duplicate clips.
- Overlapping ranges are not merged or flagged.
- Keyframed scale or position is not changed; the panel reports skipped items.
- There is no automatic facecam and gameplay layout.
- There is no batch export.
- This is an early version, so check your clips before exporting.

## Troubleshooting

| Problem | What to try |
|---|---|
| "Open your VOD sequence..." | Click inside the sequence's timeline, then try again |
| "Line 1: check..." | Fix the format of that line |
| "No markers on this sequence" | Make sure the markers are on the sequence, not on a clip |
| "Clip 2 starts after the VOD ends" | Check that timestamp against the sequence length |
| Panel is missing | Restart Premiere and check **Window > UXP Plugins** |
| Picture is cropped or misplaced | Check the format, scaling and position settings |

## Development

```
manifest.json   Plugin details and minimum Premiere version
index.html      Panel layout and styles
ui.js           Tabs and option buttons
main.js         Parsing and Premiere API logic
```

To run from source:

1. Install **UXP Developer Tool** from Creative Cloud.
2. In Premiere, enable developer mode under **Settings > Plugins**, then restart.
3. In the Developer Tool, click **Add Plugin** and select `manifest.json`.
4. Open the **•••** menu and click **Load**. Use **Reload** after editing files.

## Author

Made by Popon.
