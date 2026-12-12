import "./garageDemolition.css";
import { drawBoom } from "../game/demolitionEffects";
import { cloneVehicle, createVehiclePreset, parseVehicleDesign, VEHICLE_COLORS, type MechanicalKind, type VehicleDesign, type VectorPoint } from "../../../shared/game/vehicleDesign";
import { drawEffectCanvas, drawVehicleCanvas, garageDefault, saveVehicle, type VehicleMotion } from "../game/vehicleArt";
import { createBurstFrames } from "../../../shared/game/vectorMorph";
import { demolitionBlueprint } from "../../../shared/game/demolitionBlueprint";
import type { VehicleStroke } from "../../../shared/game/vehicleDesign";

type Tool = "select" | "hull" | "ink" | "erase" | MechanicalKind;
type DrawingStage = "vehicle" | "pose" | "start" | "end";
const PART_INFO: Record<MechanicalKind, string> = {
  wheel: "Wheels rotate by travel ÷ radius. Place them along the bottom of your chassis.",
  cannon: "Your cannon follows the aim vector. Pick a weapon in battle, then hold and release to fire.",
  thruster: "Thrusters flame with motion. Shift or DASH gives your existing movement burst.",
  shield: "Shield coils glow when you collect armor. The shell fades as your shield takes hits.",
};
export class Garage {
  private readonly panel: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private design = cloneVehicle(garageDefault());
  private tool: Tool = "select";
  private stage: DrawingStage = "vehicle";
  private color = "#237f87";
  private selected = -1;
  private open = false;
  private drawing: VectorPoint[] | null = null;
  private dragOffset: VectorPoint | null = null;
  private readonly history: VehicleDesign[] = [];
  private frame = 0;
  private frameStart = 0;
  private testThrust = 0;
  private reachTest?: HTMLButtonElement;
  private testShield = false;
  constructor(private readonly root: HTMLElement, private readonly mode: "battle" | "demolition" = "battle") {
    this.panel = document.createElement("section");
    this.panel.className = "drawing-garage"; this.panel.hidden = true;
    this.panel.setAttribute("role", "dialog"); this.panel.setAttribute("aria-modal", "true"); this.panel.setAttribute("aria-label", "Contraption garage");
    this.panel.innerHTML = `
      <header class="garage-header"><div><span>THE HIGHLY QUESTIONABLE ENGINEERING DEPARTMENT</span><h2>Draw trouble.</h2></div><button type="button" data-garage="close" aria-label="Close garage">×</button></header>
      <div class="garage-layout">
        <aside class="garage-toolbox"><label for="vehicleName">NAME YOUR CONTRAPTION</label><input id="vehicleName" maxlength="24"/><div class="garage-tools" role="toolbar" aria-label="Drawing tools">
          ${[["select", "↖", "Move parts"], ["hull", "⬡", "Draw hull"], ["ink", "✎", "Draw ink"], ["erase", "×", "Erase"], ["wheel", "◎", "Wheel"], ["cannon", "↗", "Cannon"], ["thruster", "»", "Thruster"], ["shield", "◈", "Shield coil"]].map(([id, icon, label]) => `<button type="button" data-tool="${id}" aria-pressed="${id === "select"}"><b aria-hidden="true">${icon}</b>${label}</button>`).join("")}
        </div><div class="garage-colors" role="group" aria-label="Ink colors">${VEHICLE_COLORS.map(color => `<button type="button" data-ink="${color}" aria-label="Ink ${color}" aria-pressed="${color === this.color}" style="--ink:${color}"></button>`).join("")}</div>
        <label for="partSize">PART SIZE <span id="partSizeValue">18</span></label><input id="partSize" type="range" min="8" max="26" value="18"/>
        <p id="garageTip" class="garage-tip">Draw a hull, bolt on parts, and take your ridiculous idea into battle.</p>
        <div class="garage-presets"><span>START SOMEWHERE WEIRD</span><button type="button" data-preset="buggy">Bad idea buggy</button><button type="button" data-preset="crawler">Crater crawler</button><button type="button" data-preset="saucer">Lawn invader</button></div></aside>
        <div class="garage-workbench"><div class="garage-canvas-label"><span>BLUEPRINT / FRONT →</span><span id="garagePartCount">5 PARTS</span></div><canvas id="vehicleDrawingCanvas" width="880" height="520" aria-label="Vehicle drawing canvas. Draw a hull or choose a mechanical part and tap to place. Touch and mouse supported."></canvas><div class="garage-bench-actions"><button type="button" data-garage="undo">↶ Undo</button><button type="button" data-garage="clear">Clear hull</button><span id="garageStatus" role="status">Your imagination. Our insurance problem.</span></div>
        <div class="garage-test"><div><strong>DOES IT LOOK LIKE A BAD IDEA?</strong><p>Live vector preview · wheels + aim + exhaust + shield</p></div><div><button type="button" data-garage="thrust">Test thruster »</button><button type="button" data-garage="shield" aria-pressed="false">Test shield ◈</button></div></div><canvas id="vehiclePreviewCanvas" width="700" height="180" aria-label="Animated vehicle preview"></canvas>
        </div>
      </div><footer class="garage-footer"><p>Mechanical parts use the existing weapons, dash and armor. Every ride keeps the same battle hitbox.</p><div><button type="button" data-garage="stock">Use stock tank</button><button type="button" class="garage-save" data-garage="save">SAVE &amp; USE THIS RIDICULOUS THING ↗</button></div></footer>`;
    root.append(this.panel);
    if (mode === "demolition") {
      this.panel.classList.add("paper-workshop");
      this.panel.querySelector(".garage-header span")!.textContent = "LOBBERS / DESIGN DEPT.";
      this.panel.querySelector(".garage-header h2")!.textContent = "Machine shop";
      this.panel.querySelector(".garage-test strong")!.textContent = "TEST RUN";
      this.panel.querySelector(".garage-test p")!.textContent = "Live preview";
      this.panel.querySelector("[data-garage='shield']")!.textContent = "Glow coil";
      this.panel.querySelector("[data-garage='save']")!.textContent = "Save & drive →";
      this.panel.querySelector(".garage-presets span")!.textContent = "STARTER DESIGNS";
      this.panel.querySelector("#garageStatus")!.textContent = "Drag a part to move it.";
      const readout=document.createElement("p");readout.id="garagePhysics";readout.className="garage-physics";readout.setAttribute("aria-live","polite");this.panel.querySelector(".garage-presets")!.before(readout);
      this.panel.querySelector(".garage-footer p")!.textContent = "Big hulls hit harder. Low ones slip under arches. Stay within 100 points for full impact.";
      this.panel.querySelector("[data-tool='cannon']")!.innerHTML = '<b aria-hidden="true">↗</b>Hammer';
      this.panel.querySelector("[data-tool='shield']")!.innerHTML = '<b aria-hidden="true">◈</b>Decoration';
      this.panel.querySelector("[data-garage='stock']")!.textContent = "Use starter buggy";
      this.panel.querySelector("#garageTip")!.textContent = "Draw a machine, move its wheels, and make a beautiful mess.";
    }
    const frames = document.createElement("div"); frames.className = "garage-frame-tabs";
    frames.setAttribute("role", "group"); frames.setAttribute("aria-label", "Animation drawing frames");
    frames.innerHTML = `<span>DRAW THE BEFORE. DRAW THE AFTER. LET PHYSICS DO THE REST.</span><div><button type="button" data-stage="vehicle" aria-pressed="true">Ride / beginning</button><button type="button" data-stage="pose" aria-pressed="false">Charged / end</button><button type="button" data-stage="start" aria-pressed="false">Burst / beginning</button><button type="button" data-stage="end" aria-pressed="false">Burst / end</button></div><div class="garage-animation-actions"><button type="button" data-frame-copy>Copy beginning → end</button><button type="button" data-effect-test>Test drawn burst ✹</button><span id="garageFrameHint">Your wheels and aim animate procedurally.</span></div>`;
    if (mode === "demolition") {
      const labels = ["Ride", "Charged", "Burst start", "Burst end"];
      frames.querySelectorAll("[data-stage]").forEach((button, index) => button.textContent = labels[index]!);
      frames.querySelector("[data-frame-copy]")!.textContent = "Copy start → end";
      frames.querySelector("[data-effect-test]")!.textContent = "Preview burst";
      frames.querySelector("span")!.remove();
      const test = document.createElement("button");
      this.reachTest = test;
      test.type = "button";
      test.textContent = "Test reach";
      test.setAttribute("aria-pressed", "false");
      frames.querySelector("#garageFrameHint")!.before(test);
      test.addEventListener("click", () => {
        const active = test.getAttribute("aria-pressed") !== "true";
        this.setReachTest(active);
        this.status(active ? "Maximum reach. Tap the sheet to return." : "Back to the drawing board.");
      });
      this.panel.addEventListener("click", event => {
        if (event.target !== test) this.setReachTest(false);
      }, true);
    }
    this.panel.querySelector(".garage-workbench")!.prepend(frames);
    this.canvas = this.panel.querySelector<HTMLCanvasElement>("#vehicleDrawingCanvas")!;
    this.bind();
    window.addEventListener("keydown", event => {
      if (!this.open) return;
      if (event.key === "Tab") {
        const targets = Array.from(this.panel.querySelectorAll<HTMLElement>("button:not(:disabled),input:not(:disabled)"));
        const index = targets.indexOf(document.activeElement as HTMLElement);
        event.preventDefault(); targets[(index + (event.shiftKey ? -1 : 1) + targets.length) % targets.length]?.focus();
      }
      if (event.key === "Escape") { event.preventDefault(); this.close(); }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") { event.preventDefault(); this.undo(); }
      event.stopImmediatePropagation();
    }, { capture: true });
  }
  show(): void {
    this.design = cloneVehicle(garageDefault()); this.history.length = 0; this.selected = -1;
    this.setStage("vehicle");
    if (this.mode === "demolition") {
      this.panel.querySelector<HTMLButtonElement>('[data-tool="select"]')!.click();
      this.status("Drag a part to move it.");
      this.panel.querySelector(".garage-layout")!.scrollTop = 0;
    }
    this.open = true; this.panel.hidden = false; this.root.dataset.garageOpen = "true";
    this.panel.querySelector<HTMLInputElement>("#vehicleName")!.value = this.design.name;
    this.panel.querySelector<HTMLButtonElement>("[data-garage='close']")!.focus();
    this.frameStart = performance.now(); this.animate();
  }
  private close(): void {
    this.setReachTest(false);
    this.open = false; this.panel.hidden = true; delete this.root.dataset.garageOpen;
    cancelAnimationFrame(this.frame); this.drawing = null; this.dragOffset = null;
    this.root.querySelector<HTMLButtonElement>("#openGarageButton")?.focus();
  }
  private stash(): void { this.history.push(cloneVehicle(this.design)); if (this.history.length > 30) this.history.shift(); }
  private undo(): void { const previous = this.history.pop(); if (previous) { this.design = previous; this.selected = -1; this.paint(); this.status("Last edit undone."); } }
  private point(event: PointerEvent): VectorPoint {
    const box = this.canvas.getBoundingClientRect();
    return { x: Math.round(Math.max(-110, Math.min(110, ((event.clientX - box.left) / box.width * 880 - 440) / 3.1)) * 10) / 10, y: Math.round(Math.max(-85, Math.min(38, ((event.clientY - box.top) / box.height * 520 - 325) / 3.1)) * 10) / 10 };
  }
  private bind(): void {
    this.panel.querySelectorAll<HTMLButtonElement>("[data-stage]").forEach(button => button.addEventListener("click", () => this.setStage(button.dataset.stage as DrawingStage)));
    this.panel.querySelector("[data-frame-copy]")!.addEventListener("click", () => {
      this.stash();
      if (this.stage === "pose" || this.stage === "vehicle") { this.design.chargedPose = cloneVehicle(this.design).strokes; this.setStage("pose"); }
      else { this.design.effect ??= createBurstFrames(); this.design.effect.end = JSON.parse(JSON.stringify(this.design.effect.start)); this.setStage("end"); }
    });
    this.panel.querySelector("[data-effect-test]")!.addEventListener("click", () => { this.design.effect ??= createBurstFrames(); this.setStage("start"); });
    this.panel.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach(button => button.addEventListener("click", () => {
      this.tool = button.dataset.tool as Tool;
      if (this.mode === "demolition") {
        this.selected = -1;
        this.status(this.tool === "select" ? "Drag a part to move it." : this.tool === "erase" ? "Tap a part or stroke to erase it."
          : this.tool === "hull" ? "Trace a shape. Lift to fill." : this.tool === "ink" ? "Drag to draw a detail." : "Tap to place a part.");
      }
      this.panel.querySelectorAll("[data-tool]").forEach(b => b.setAttribute("aria-pressed", String(b === button)));
      const demolitionInfo:Partial<Record<MechanicalKind,string>> = { cannon:"A bigger hammer reaches farther.",thruster:"Move the thruster to change your spin.",shield:"A decorative coil for your machine." };
      if (this.mode === "demolition" && this.tool === "hull" && this.stage === "vehicle") {
        this.tip("Clear Ride to replace the main hull.");
        return;
      }
      if (this.mode === "demolition" && this.tool === "select") {
        this.tip("Move wheels for balance. Select a part to resize.");
        return;
      }
      this.tip(this.tool in PART_INFO ? (this.mode === "demolition" ? demolitionInfo[this.tool as MechanicalKind] : undefined) ?? PART_INFO[this.tool as MechanicalKind] : this.tool === "select" ? "Grab a part and drag it. Adjust its size below. Wheels turn using vector travel." : this.tool === "hull" ? "Draw a closed silhouette. We fill and outline it when you lift your finger." : this.tool === "erase" ? "Tap a part or an ink stroke to remove it. Undo brings it back." : "Draw stripes, eyes, bolts, lightning, a questionable spoiler…");
    }));
    this.panel.querySelectorAll<HTMLButtonElement>("[data-ink]").forEach(button => button.addEventListener("click", () => {
      this.color = button.dataset.ink!;
      this.panel.querySelectorAll("[data-ink]").forEach(b => b.setAttribute("aria-pressed", String(b === button)));
    }));
    this.panel.querySelectorAll<HTMLButtonElement>("[data-preset]").forEach(button => button.addEventListener("click", () => {
      this.stash(); this.design = createVehiclePreset(button.dataset.preset as "buggy" | "crawler" | "saucer"); this.selected = -1;
      this.setStage("vehicle");
      this.panel.querySelector<HTMLInputElement>("#vehicleName")!.value = this.design.name;
    }));
    this.panel.querySelector<HTMLInputElement>("#partSize")!.addEventListener("input", event => {
      const size = Number((event.target as HTMLInputElement).value);
      this.panel.querySelector("#partSizeValue")!.textContent = String(size);
      if (this.selected >= 0 && this.design.parts[this.selected]) this.design.parts[this.selected]!.size = size;
    });
    this.panel.querySelector<HTMLInputElement>("#partSize")!.addEventListener("pointerdown", () => this.stash());
    // An expanded duel iframe can receive the full pointer gesture without a
    // compatibility click. Accept a stationary touch released inside Save.
    if (this.mode === "demolition") {
      const save = this.panel.querySelector<HTMLButtonElement>('[data-garage="save"]')!;
      let press: PointerEvent | undefined;
      save.addEventListener("pointerdown", event => {
        if (event.pointerType === "touch" && event.isPrimary) press = event;
      });
      save.addEventListener("pointercancel", () => { press = undefined; });
      save.addEventListener("pointerup", event => {
        const down = press;
        press = undefined;
        if (!down || down.pointerId !== event.pointerId || !this.open) return;
        if (Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) > 12) return;
        if (document.elementFromPoint(event.clientX, event.clientY) === save) save.click();
      });
    }
    this.panel.querySelectorAll<HTMLButtonElement>("[data-garage]").forEach(button => button.addEventListener("click", () => {
      if (!this.open) return;
      const action = button.dataset.garage;
      if (action === "close") this.close();
      if (action === "undo") this.undo();
      if (action === "clear") { this.stash(); this.setFrameStrokes([]); this.status("Frame cleared. Undo restores it."); }
      if (action === "thrust") this.testThrust = performance.now() + 1800;
      if (action === "shield") { this.testShield = !this.testShield; button.setAttribute("aria-pressed", String(this.testShield)); }
      if (action === "stock") { saveVehicle(null); this.close(); }
      if (action === "save") {
        if (!this.design.strokes.length) { this.tip("Draw at least one hull or ink stroke before saving."); this.status("Draw a hull or ink on Ride first."); return; }
        this.design.name = this.panel.querySelector<HTMLInputElement>("#vehicleName")!.value.trim().slice(0, 24) || "My contraption";
        const valid = parseVehicleDesign(JSON.stringify(this.design));
        if (!valid) { this.tip("This blueprint is too complex. Erase a stroke or simplify it before saving."); this.status("Too complex. Try erasing a stroke."); return; }
        saveVehicle(valid); this.close();
      }
    }));
    this.canvas.addEventListener("pointerdown", event => {
      if (this.reachTest?.getAttribute("aria-pressed") === "true") {
        this.setReachTest(false);
        this.status("Back to the drawing board.");
        return;
      }
      event.preventDefault(); this.canvas.setPointerCapture(event.pointerId);
      const p = this.point(event);
      const partIndex = this.stage === "start" || this.stage === "end" ? -1 : this.design.parts.map((part, i) => Math.hypot(part.x - p.x, part.y - p.y) < part.size + 10 ? i : -1).filter(i => i >= 0).at(-1) ?? -1;
      if (this.tool === "select") {
        this.selected = partIndex;
        if (partIndex >= 0) { this.stash(); const part = this.design.parts[partIndex]!; this.dragOffset = { x: p.x - part.x, y: p.y - part.y }; this.panel.querySelector<HTMLInputElement>("#partSize")!.value = String(part.size);
          this.panel.querySelector("#partSizeValue")!.textContent = String(part.size);
          this.status("Drag to move · slider to resize."); }
      } else if (this.tool === "erase") {
        this.stash(); if (partIndex >= 0) this.design.parts.splice(partIndex, 1);
        else { const strokes = this.frameStrokes(); const stroke = strokes.map((s, i) => s.points.some(v => Math.hypot(v.x - p.x, v.y - p.y) < 14) ? i : -1).filter(i => i >= 0).at(-1) ?? -1; if (stroke >= 0) strokes.splice(stroke, 1); }
      } else if (this.tool === "hull" || this.tool === "ink") {
        if (this.frameStrokes().length >= (this.stage === "start" || this.stage === "end" ? 4 : 10)) { this.tip("This frame has enough strokes. Erase one or start again."); return; }
        this.stash(); this.drawing = [p];
      } else {
        if (this.design.parts.length >= 12) { this.tip("12 parts is plenty of bad engineering. Erase one to add another."); return; }
        this.stash(); this.design.parts.push({ kind: this.tool, x: Math.max(-95, Math.min(95, p.x)), y: Math.max(-65, Math.min(25, p.y)), size: Number(this.panel.querySelector<HTMLInputElement>("#partSize")!.value) });
        this.selected = this.design.parts.length - 1; this.status("Part added. Adjust its size or place another.");
      }
    });
    this.canvas.addEventListener("pointermove", event => {
      if (!this.canvas.hasPointerCapture(event.pointerId)) return;
      const p = this.point(event);
      if (this.dragOffset && this.selected >= 0) {
        const part = this.design.parts[this.selected]!; part.x = Math.max(-95, Math.min(95, p.x - this.dragOffset.x)); part.y = Math.max(-65, Math.min(25, p.y - this.dragOffset.y));
      }
      if (this.drawing && this.drawing.length < 128) { const last = this.drawing.at(-1)!; if (Math.hypot(p.x - last.x, p.y - last.y) > 1.8) this.drawing.push(p); }
    });
    const finish = () => {
      if (this.drawing && this.drawing.length >= 2) {
        const strokes = this.frameStrokes();
        const detail = this.stage === "vehicle" && this.tool === "hull" && strokes.some(s => s.filled);
        strokes.push({ points: this.drawing, color: this.color, width: this.tool === "hull" ? 3 : 4, filled: this.tool === "hull" });
        this.status(detail ? "Detail added. First hull sets physics." : this.tool === "hull" ? "Shape filled." : "Ink added.");
      } else if (this.drawing) this.status("Drag across the paper to draw.");
      this.drawing = null; this.dragOffset = null;
    };
    this.canvas.addEventListener("pointerup", finish);
    this.canvas.addEventListener("pointercancel", () => { this.drawing = null; this.dragOffset = null; });
    this.canvas.addEventListener("lostpointercapture", finish);
  }
  private status(text: string): void {
    if (this.mode === "demolition") this.panel.querySelector("#garageStatus")!.textContent = text;
  }
  private tip(text: string): void { this.panel.querySelector("#garageTip")!.textContent = text; }
  private frameStrokes(): VehicleStroke[] {
    if (this.stage === "vehicle") return this.design.strokes;
    if (this.stage === "pose") return this.design.chargedPose ??= cloneVehicle(this.design).strokes;
    this.design.effect ??= createBurstFrames(); return this.stage === "start" ? this.design.effect.start : this.design.effect.end;
  }
  private setFrameStrokes(strokes: VehicleStroke[]): void {
    if (this.stage === "vehicle") this.design.strokes = strokes;
    else if (this.stage === "pose") this.design.chargedPose = strokes;
    else { this.design.effect ??= createBurstFrames(); if (this.stage === "start") this.design.effect.start = strokes; else this.design.effect.end = strokes; }
  }
  private setStage(stage: DrawingStage): void {
    this.stage = stage; this.drawing = null; this.dragOffset = null; this.selected = -1;
    const effect = stage === "start" || stage === "end";
    this.frameStrokes();
    this.panel.querySelectorAll<HTMLButtonElement>("[data-stage]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.stage === stage)));
    this.panel.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach(button => { button.disabled = effect && !["hull", "ink", "erase"].includes(button.dataset.tool!); });
    if (effect) { this.tool = "ink"; this.panel.querySelectorAll("[data-tool]").forEach(button => button.setAttribute("aria-pressed", String(button.getAttribute("data-tool") === "ink"))); }
    if (this.mode === "demolition") {
      this.panel.querySelector("#garageFrameHint")!.textContent = effect ? "Your burst plays on impact." : stage === "pose" ? "Hold the hammer to morph into this shape." : "Draw the body your machine drives with.";
      if (effect) this.panel.querySelector<HTMLButtonElement>('[data-tool="ink"]')!.click();
    } else this.panel.querySelector("#garageFrameHint")!.textContent = effect ? "Draw small → draw big. Your burst plays when a shot lands." : stage === "pose" ? "Draw a second silhouette. It morphs as you charge a shot." : "Your wheels and aim animate procedurally.";
    this.panel.querySelector("[data-garage='clear']")!.textContent = effect ? "Clear effect frame" : "Clear hull frame";
  }
  private drawDesign(ctx: CanvasRenderingContext2D, design: VehicleDesign, motion: VehicleMotion, preview = false) {
    if (this.mode !== "demolition") return drawVehicleCanvas(ctx, design, motion);
    const mount = design.parts.find(part => part.kind === "cannon");
    drawVehicleCanvas(ctx, { ...design, parts: design.parts.filter(part => part.kind !== "cannon") }, motion);
    if (!mount) return;
    // Use the same joint and striped head as the race. Fold the boom to fit the sheet.
    const scale = Math.min(.5, Math.max(.29, mount.size / 38), Math.max(.14, (mount.y + (preview ? 74 : 104)) / 138));
    ctx.save();
    ctx.translate(mount.x, mount.y);
    ctx.scale(scale, scale);
    drawBoom(ctx, { x: 0, y: 0 }, 1, motion.charge, 0, 108);
    ctx.restore();
  }
  private setReachTest(active: boolean) {
    if (!this.reachTest || this.reachTest.getAttribute("aria-pressed") === String(active)) return;
    this.reachTest.setAttribute("aria-pressed", String(active));
    this.reachTest.textContent = active ? "Edit ride" : "Test reach";
  }
  private paintReach(ctx: CanvasRenderingContext2D) {
    const mount = this.design.parts.find(p => p.kind === "cannon") ?? { x: 15, y: -25 };
    const anchor = { x: mount.x * .65, y: mount.y * .65 };
    const reach = demolitionBlueprint(this.design).reach;
    const end = anchor.x + reach;
    ctx.save();
    ctx.translate(208, 311);
    ctx.scale(1.82, 1.82);
    ctx.fillStyle = "#263d38"; ctx.fillRect(-105, 32, 452, 3);
    // Gameplay requires the support center to be strictly inside the reach ruler.
    const supportX = end - 4;
    ctx.fillStyle = "#d75c46"; ctx.fillRect(supportX - 12, -36, 24, 68);
    ctx.strokeStyle = "#263d38"; ctx.lineWidth = 2; ctx.strokeRect(supportX - 12, -36, 24, 68);
    ctx.save(); ctx.scale(.65, .65);
    drawVehicleCanvas(ctx, { ...this.design, parts: this.design.parts.filter(p => p.kind !== "cannon") },
      { angle: 0, travel: 0, thrust: 0, charge: 1, shield: false, time: 0 });
    ctx.restore();
    drawBoom(ctx, anchor, 1, 0, 1, reach);
    ctx.strokeStyle = "#216969"; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(anchor.x, anchor.y - 12); ctx.lineTo(anchor.x, -102);
    ctx.lineTo(end, -102); ctx.lineTo(end, anchor.y - 36); ctx.stroke();
    ctx.fillStyle = "#203834"; ctx.textAlign = "center"; ctx.font = "bold 20px Arial";
    ctx.fillText("REACH  " + reach, anchor.x + reach / 2, -113);
    ctx.font = "bold 17px Arial"; ctx.fillText("FULL CHARGE", 128, 78);
    ctx.restore();
  }
  private paint(): void {
    const ctx = this.canvas.getContext("2d")!;
    ctx.clearRect(0, 0, 880, 520); ctx.fillStyle = "#e8ede2"; ctx.fillRect(0, 0, 880, 520);
    ctx.strokeStyle = "#263d3814"; ctx.lineWidth = 1;
    for (let x = 0; x < 880; x += 31) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 520); ctx.stroke(); }
    for (let y = 15; y < 520; y += 31) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(880, y); ctx.stroke(); }
    if (this.mode === "demolition") {
      if (this.reachTest?.getAttribute("aria-pressed") === "true") {
        this.paintReach(ctx);
        return;
      }
      // Folded corner and drafting marks stay outside the usable drawing area.
      ctx.save();
      ctx.fillStyle="#b8d2c2";
      ctx.beginPath();ctx.moveTo(827,0);ctx.lineTo(880,53);ctx.lineTo(827,53);ctx.fill();
      ctx.fillStyle="#fff3cc";
      ctx.beginPath();ctx.moveTo(827,0);ctx.lineTo(880,0);ctx.lineTo(880,53);ctx.fill();
      ctx.strokeStyle="#34797a66"; ctx.lineWidth=2;
      for (const x of [49,831]) for (const y of [76,437]) {
        ctx.beginPath();ctx.arc(x,y,11,0,Math.PI*2);ctx.moveTo(x-19,y);ctx.lineTo(x+19,y);
        ctx.moveTo(x,y-19);ctx.lineTo(x,y+19);ctx.stroke();
      }
      ctx.fillStyle="#226062";ctx.font="bold 19px Consolas, monospace";
      ctx.fillText("FIG. "+String(["vehicle","pose","start","end"].indexOf(this.stage)+1).padStart(2,"0"),27,35);
      ctx.fillText("FRONT   →",714,490);
      ctx.restore();
      // Registration ticks mark the actual drawing limits, including the bottom wheel clearance.
      ctx.save();
      ctx.strokeStyle = "#237f8790"; ctx.lineWidth = 2; ctx.beginPath();
      for (const x of [99, 781]) for (const y of [61.5, 442.8]) {
        ctx.moveTo(x + (x < 440 ? 25 : -25), y); ctx.lineTo(x, y); ctx.lineTo(x, y + (y < 325 ? 25 : -25));
      }
      for (let i = -11; i <= 8; i++) {
        const x = 440 + 31 * i;
        ctx.moveTo(x, 479); ctx.lineTo(x, i % 5 === 0 ? 499 : 488);
      }
      ctx.stroke(); ctx.restore();
    }
    ctx.save(); ctx.translate(440, 325); ctx.scale(3.1, 3.1);
    ctx.setLineDash([3, 3]); ctx.strokeStyle = "#263d383b"; ctx.strokeRect(-88, -64, 176, 95); ctx.setLineDash([]);
    this.drawDesign(ctx, { version: 1, name: this.design.name, strokes: this.frameStrokes(), parts: this.stage === "start" || this.stage === "end" ? [] : this.design.parts }, { angle: -.35, travel: 0, thrust: 0, charge: 0, shield: false, time: 0 });
    if (this.drawing) {
      ctx.strokeStyle = this.color; ctx.lineWidth = 3; ctx.beginPath();
      this.drawing.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.stroke();
      if (this.mode === "demolition") {
        const tip = this.drawing.at(-1)!;
        if (this.tool === "hull") {
          ctx.fillStyle = this.color + "70"; ctx.fill();
          const first = this.drawing[0]!;
          ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(first.x, first.y);
          ctx.setLineDash([3, 2]); ctx.lineWidth = 1; ctx.strokeStyle = "#263d38"; ctx.stroke(); ctx.setLineDash([]);
        }
        ctx.beginPath(); ctx.arc(tip.x, tip.y, 3, 0, 2 * Math.PI);
        ctx.fillStyle = this.color; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = "#fff8e7"; ctx.stroke();
      }
    }
    const part = this.design.parts[this.selected];
    if (part) { ctx.strokeStyle = "#d75c46"; ctx.lineWidth = 1; ctx.setLineDash([2, 2]); ctx.strokeRect(part.x - part.size - 4, part.y - part.size - 4, part.size * 2 + 8, part.size * 2 + 8); }
    ctx.restore();
    const count = this.panel.querySelector("#garagePartCount")!;
    let summary = this.frameStrokes().length + " STROKES";
    if (this.mode === "demolition") {
      const b = demolitionBlueprint(this.design);
      const text = `Hull ${Math.round(b.width)}×${Math.round(b.height)} · Impact ${(b.massFactor*b.efficiency).toFixed(1)}× · Reach ${Math.round(b.reach)}${b.cost>100?' — over budget: reduced impact':''}`;
      const el = this.panel.querySelector("#garagePhysics")!;
      if (el.textContent !== text) {
        el.textContent = text;
        el.classList.toggle("over-budget", b.cost > 100);
      }
      summary = b.cost + "/100 BUILD";
    }
    const label = `${this.design.parts.length} PARTS · ${summary}`;
    if (count.textContent !== label) count.textContent = label;
  }
  private animate = (): void => {
    if (!this.open) return;
    this.paint();
    const preview = this.panel.querySelector<HTMLCanvasElement>("#vehiclePreviewCanvas")!;
    const ctx = preview.getContext("2d")!; const now = performance.now(); const elapsed = (now - this.frameStart) / 1000;
    ctx.clearRect(0, 0, 700, 180); ctx.fillStyle = "#fff8e7"; ctx.fillRect(0, 0, 700, 180);
    ctx.strokeStyle = "#263d3830"; ctx.beginPath(); ctx.moveTo(20, 148); ctx.lineTo(680, 148); ctx.stroke();
    ctx.save(); ctx.translate(350, 105); ctx.scale(1.4, 1.4);
    this.drawDesign(ctx, this.design, { angle: -.4 + Math.sin(elapsed * .7) * .4, travel: elapsed * 50, thrust: now < this.testThrust ? 1 : .22, charge: this.stage === "pose" ? (Math.sin(elapsed * 2) + 1) / 2 : 0, shield: this.testShield, time: now }, true);
    if (this.stage === "start" || this.stage === "end") { ctx.translate(110, -10); drawEffectCanvas(ctx, this.design, (elapsed % 1.4) / 1.4); } ctx.restore();
    this.frame = requestAnimationFrame(this.animate);
  };
}
