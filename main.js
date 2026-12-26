const ppro = require("premierepro");
const $ = (id) => document.getElementById(id);

/* PARSING */
function toSeconds(t) {
  const p = t.split(":").map(Number);
  if (p.length < 2 || p.length > 3 || p.some(isNaN)) return NaN;
  if (p.slice(1).some((n) => n >= 60)) return NaN;
  return p.reduce((a, n) => a * 60 + n, 0);
}

function parse() {
  const pad = Math.max(0, Number($("pad").value) || 0);
  const clips = [], errors = [];
  $("times").value.split(/\r\n|\r|\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const [range, ...rest] = line.split("|");
    const m = range.trim().match(/^([\d:.]+)\s*(?:-|–|—|to)\s*([\d:.]+)$/);
    const start = m ? toSeconds(m[1]) : NaN;
    const end = m ? toSeconds(m[2]) : NaN;
    if (!(end > start)) return errors.push(`Line ${i + 1}: check "${line.trim()}"`);
    clips.push({ start: Math.max(0, start - pad), end: end + pad, title: rest.join("|").trim() });
  });
  return { clips, errors };
}

/* MARKERS */
async function fromMarkers() {
  const around = Number($("around").value);
  if (!(around > 0)) return { clips: [], errors: ["Enter seconds above 0."] };
  const project = await ppro.Project.getActiveProject();
  const source = project && (await project.getActiveSequence());
  if (!source) return { clips: [], errors: ["Open your VOD sequence first."] };

  const markers = await (await ppro.Markers.getMarkers(source)).getMarkers();
  const clips = [];
  for (const m of markers) {
    const at = (await m.getStart()).seconds;
    clips.push({ start: Math.max(0, at - around), end: at + around, title: (await m.getName()) || "" });
  }
  clips.sort((a, b) => a.start - b.start);
  return { clips, errors: clips.length ? [] : ["No markers on this sequence."] };
}

const getClips = async () => ($("useMarkers").checked ? fromMarkers() : parse());

/* PREVIEW */
async function preview() {
  show(await getClips());
}

function show({ clips, errors }) {
  const rows = clips.map((c, i) => `${i + 1}. ${Math.round(c.end - c.start)}s ${c.title}`);
  $("preview").textContent = [...errors, ...rows].join("\n");
}

/* PROJECT HELPERS */
function run(project, label, makeActions) {
  project.lockedAccess(() => {
    project.executeTransaction((group) => {
      makeActions().forEach((a) => group.addAction(a));
    }, label);
  });
}

async function findBin(root, name) {
  for (const item of await root.getItems()) {
    if (item.name === name) {
      const folder = ppro.FolderItem.cast(item);
      if (folder) return folder;
    }
  }
}

async function findParent(folder, name) {
  for (const item of await folder.getItems()) {
    if (item.name === name) return { folder, item };
    const sub = ppro.FolderItem.cast(item);
    const found = sub && (await findParent(sub, name));
    if (found) return found;
  }
}

/* FORMAT AND SCALE */
function targetSize(src) {
  const format = $("format").value;
  if (format === "same") return { width: src.width, height: src.height };
  const [w, h] = format.split(":").map(Number);
  const short = Math.min(src.width, src.height);
  const even = (n) => Math.round(n / 2) * 2;
  return w >= h
    ? { width: even((short * w) / h), height: short }
    : { width: short, height: even((short * h) / w) };
}

async function findMotion(item) {
  const chain = await item.getComponentChain();
  for (let i = 0; i < chain.getComponentCount(); i++) {
    const part = chain.getComponentAtIndex(i);
    if ((await part.getMatchName()) === "AE.ADBE Motion") return part;
  }
}

async function applyLayout(project, sub, src) {
  const size = targetSize(src);
  if ($("format").value !== "same") {
    const settings = await sub.getSettings();
    const rect = await settings.getVideoFrameRect();
    rect.width = size.width;
    rect.height = size.height;
    await settings.setVideoFrameRect(rect);
    run(project, "Set clip format", () => [sub.createSetSettingsAction(settings)]);
  }

  const mode = $("scaling").value;
  const move = $("position").value === "set";
  if (mode === "none" && !move) return 0;
  const ratios = [size.width / src.width, size.height / src.height];
  const factor = mode === "fit" ? Math.min(...ratios) : Math.max(...ratios);
  const total = await sub.getVideoTrackCount();
  const tracks = $("v1Only").checked ? Math.min(1, total) : total;
  let skipped = 0;

  for (let t = 0; t < tracks; t++) {
    const track = await sub.getVideoTrack(t);
    const items = await track.getTrackItems(ppro.Constants.TrackItemType.CLIP, false);
    for (const item of items) {
      const motion = await findMotion(item);
      if (!motion) { skipped++; continue; }
      let changed = true;

      if (mode !== "none") {
        const scale = motion.getParam(1);
        if (scale.isTimeVarying()) changed = false;
        else {
          let value = Number($("custom").value);
          if (mode !== "custom") {
            const current = (await scale.getStartValue()).value;
            value = Number(typeof current === "object" ? current.value : current) * factor;
          }
          if (value > 0) run(project, "Scale clip", () => [scale.createSetValueAction(scale.createKeyframe(value), true)]);
          else changed = false;
        }
      }

      if (move) {
        const position = motion.getParam(0);
        if (position.isTimeVarying()) changed = false;
        else {
          const value = (await position.getStartValue()).value;
          const now = value.value || value;
          // Overwrite with the entered value; a blank field keeps that axis
          const set = (id, full, keep) => ($(id).value.trim() === "" || isNaN($(id).value) ? keep : Number($(id).value) / full);
          const x = set("posX", size.width, now[0] ?? now.x);
          const y = set("posY", size.height, now[1] ?? now.y);
          run(project, "Position clip", () => [position.createSetValueAction(position.createKeyframe(new ppro.PointF(x, y)), true)]);
        }
      }
      if (!changed) skipped++;
    }
  }
  return skipped;
}

/* CREATE CLIPS */
async function createClips() {
  const result = await getClips();
  show(result);
  const { clips, errors } = result;
  if (errors.length || !clips.length) throw new Error(errors[0] || "Add some timestamps first.");

  const project = await ppro.Project.getActiveProject();
  const source = project && (await project.getActiveSequence());
  if (!source) throw new Error("Open your VOD sequence in the timeline first.");

  const length = (await source.getEndTime()).seconds;
  const late = clips.findIndex((c) => c.start >= length);
  if (late >= 0) throw new Error(`Clip ${late + 1} starts after the VOD ends.`);

  const root = await project.getRootItem();
  const binName = $("bin").value.trim() || "VOD Clips";
  let bin = await findBin(root, binName);
  if (!bin) {
    run(project, "Create clip bin", () => [root.createBinAction(binName, false)]);
    bin = await findBin(root, binName);
  }

  let number = 0;
  for (const item of await bin.getItems()) {
    const m = item.name.match(/^Clip (\d+)/);
    if (m) number = Math.max(number, Number(m[1]));
  }

  const oldIn = await source.getInPoint();
  const oldOut = await source.getOutPoint();
  const time = (s) => ppro.TickTime.createWithSeconds(s);
  const frame = await source.getFrameSize();
  let skipped = 0;
  if ($("scaling").value === "custom" && !(Number($("custom").value) > 0)) throw new Error("Enter a scale above 0.");
  await source.clearSelection();

  try {
    for (const [i, c] of clips.entries()) {
      $("status").textContent = `Creating ${i + 1} of ${clips.length}...`;
      run(project, "Set clip range", () => [
        source.createSetInPointAction(time(c.start)),
        source.createSetOutPointAction(time(Math.min(c.end, length))),
      ]);
      const sub = await source.createSubsequence(true);
      const found = await findParent(root, sub.name);
      if (!found) throw new Error(`Made "${sub.name}" but could not move it.`);
      const name = `Clip ${++number}` + (c.title ? ` - ${c.title}` : "");
      run(project, "Name and file clip", () => [
        found.item.createSetNameAction(name),
        found.folder.createMoveItemAction(found.item, bin),
      ]);
      skipped += await applyLayout(project, sub, frame);
    }
    $("status").textContent = `Done: ${clips.length} clip(s) in "${binName}".` + (skipped ? ` Scale or position skipped on ${skipped} item(s).` : "");
  } finally {
    run(project, "Restore range", () => [
      source.createSetInPointAction(oldIn),
      source.createSetOutPointAction(oldOut),
    ]);
  }
}

/* EVENTS */
async function fillPosition() {
  const project = await ppro.Project.getActiveProject();
  const source = project && (await project.getActiveSequence());
  if (!source) return;
  const size = targetSize(await source.getFrameSize());
  $("posX").value = String(size.width / 2);
  $("posY").value = String(size.height / 2);
}
$("format").addEventListener("change", fillPosition);
$("position").addEventListener("change", () => {
  $("positionOptions").style.display = $("position").value === "set" ? "block" : "none";
  if ($("position").value === "set") fillPosition();
});
$("scaling").addEventListener("change", () => {
  $("customOptions").style.display = $("scaling").value === "custom" ? "block" : "none";
});
$("times").addEventListener("input", preview);
$("pad").addEventListener("input", preview);
$("around").addEventListener("input", preview);
$("useMarkers").addEventListener("change", () => {
  const on = $("useMarkers").checked;
  $("markerOptions").style.display = on ? "block" : "none";
  $("textOptions").style.display = on ? "none" : "block";
  preview();
});
$("create").addEventListener("click", async () => {
  if ($("create").disabled) return;
  $("create").disabled = true;
  try {
    await createClips();
  } catch (e) {
    $("status").textContent = e.message || String(e);
  }
  $("create").disabled = false;
});
