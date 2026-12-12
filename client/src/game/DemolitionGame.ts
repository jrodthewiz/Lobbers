import { foldedEdge, tornFace, buggyCab } from "./paperCraft";

import { drawBoom, drawImpact, drawReach } from "./demolitionEffects";
import { paperCity } from "./paperCity";
import Phaser from "phaser";
import { Garage } from "../ui/Garage";
import { GameAudio } from "../audio/GameAudio";
import { soundEnabled, toggleSound } from "../audio/preferences";
import { currentVehicle, drawVehicleCanvas, drawEffectCanvas, garageDefault } from "./vehicleArt";
import type { VehicleDesign } from "../../../shared/game/vehicleDesign";
import { demolitionChallenge, completeDemolition, parseDemolitionProgress } from "../../../shared/game/demolitionChallenges";
import { demolitionBlueprint } from "../../../shared/game/demolitionBlueprint";
import { drawDemolitionPiece, drawDemolitionTargetBadge } from "./demolitionRender";
import { HAMMER_ACCESSIBLE_LABEL, updateHammerCue } from "../ui/hammerCue";
type Point = {
    x: number;
    y: number;
};
type Body = {
    id: number;
    position: Point;
    velocity: Point;
    angle: number;
    angularVelocity: number;
    mass: number;
    vertices: Point[];
    isStatic: boolean;
};
type Joint = {
    bodyA: Body;
    bodyB: Body;
};
type Engine = {
    world: unknown;
};
type MatterAPI = {
    Engine: {
        create(options?: unknown): Engine;
        update(engine: Engine, dt: number): void;
        clear(engine: Engine): void;
    };
    Bodies: {
        rectangle(x: number, y: number, w: number, h: number, options?: unknown): Body;
        circle(x: number, y: number, r: number, options?: unknown): Body;
        fromVertices(x:number,y:number,vertices:Point[][],options?:unknown):Body;
    };
    Body: {
        setVelocity(body: Body, v: Point): void;
        setAngularVelocity(body: Body, v: number): void;
        applyForce(body: Body, p: Point, f: Point): void;
        setPosition(body: Body, p: Point): void;
    };
    Composite: {
        add(world: unknown, objects: unknown[]): void;
        remove(world: unknown, object: unknown): void;
        clear(world: unknown, keepStatic: boolean): void;
    };
    Constraint: {
        create(options: unknown): Joint;
    };
};
const M = (Phaser.Physics.Matter as unknown as {
    Matter: MatterAPI;
}).Matter;
type Piece = {
    body: Body;
    w: number;
    h: number;
    color: string;
    start: Point;
    target: boolean;
    hit: boolean;
    label: string | undefined;
    kind: "brick" | "tank" | "plank";
    shop?: string;
    floor?: number;
    torn?: boolean;
    toughness:number;
    toughnessMax:number;
};
type Scrap = {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    color: string;
};
const GROUND = 770;
const COURSES = [
    { name: "The leaning bakery", hint: "Hit the red supports. Let gravity handle the paperwork.", goal: 3 },
    { name: "Water under the bridge", hint: "Break the blue tank. Wash the bridge into tomorrow.", goal: 3 },
    { name: "Absolutely no dominoes", hint: "One good swing can start a very bad chain reaction.", goal: 4 },
];
export class DemolitionGame {
    private audio = new GameAudio();
    private canvas!: HTMLCanvasElement;
    private ctx!: CanvasRenderingContext2D;
    private hammerButton: HTMLButtonElement | null = null;
    private root!: HTMLElement;
    private garage!: Garage;
    private engine!: Engine;
    private chassis!: Body;
    private wheels: Body[] = [];
    private pieces: Piece[] = [];
    private joints: Joint[] = [];
    private design: VehicleDesign = garageDefault();
    private keys = new Set<string>();
    private pointers = new Map<number, string>();
    private heldKeys = new Map<string, string>();
    private particles: Scrap[] = [];
    private water: Body[] = [];
    private charge = 0;
    private charging = false;
    private swing = 0;
    private facing = 1;
    private travel = 0;
    private fuel = 100;
    private time = 60;
    private score = 0;
    private course = 0;
    private completed = false;
    private last = 0;
    private accumulator = 0;
    private camera = 0;
    private waterReleased = false;
    private best = 0;
    private burst: (Point & { hits: number; broken: number; reach: number }) | null = null;
    private awards: (Point & { age: number; chain: number })[] = [];
    private burstAge = 0;
    private chain = 0;
    private bestChain = 0;
    private chainTime = 0;
    private jumpCooldown = 0;
    private progress=parseDemolitionProgress(null);
    private blueprint=demolitionBlueprint(this.design);
    private obstacles:{body:Body;w:number;h:number}[]=[];
    private get challenge(){return demolitionChallenge(this.course);}
    private lane=new URLSearchParams(location.search).get("lane");
    private matchStarted=false;
    private matchPaused=false;
    private duelRound=0;
    private requestedCourse=Math.max(0,Math.floor(Number(new URLSearchParams(location.search).get("challenge"))||0));
    start(): void {
        this.root = document.querySelector<HTMLElement>("#hud-root")!;
        this.root.className = "hud demo-ui";
        try{this.progress=parseDemolitionProgress(localStorage.getItem("lobbers-demolition-progress"));this.course=this.progress.unlocked;}catch{/* Optional saves. */}
        if(this.lane){this.course=this.requestedCourse;this.root.classList.add("demo-lane");}
        this.root.innerHTML = `<header class="demo-top"><div class="demo-brand">LOBBERS.<small>DOODLE DEMOLITION</small></div><div class="demo-ticket"><strong id="demoMission"></strong><span id="demoObjective">Draw a machine. Make a beautiful mess.</span></div><div class="demo-tools"><select id="demoCourse" aria-label="Demolition challenge">${COURSES.map((c, i) => `<option value="${i}">${c.name}</option>`).join("")}</select><button id="openGarageButton">✎ Draw your machine</button><button id="demoRetry" aria-keyshortcuts="R" aria-label="Retry challenge">↻ Retry</button></div></header><section class="demo-score" aria-label="Challenge progress"><div><strong id="demoTargets">0 / 3</strong><small>TARGETS</small></div><div><strong id="demoTime">60</strong><small>SECONDS</small></div><div><strong id="demoFuel">100%</strong><small>FUEL</small></div></section><div class="demo-hint" id="demoHint" role="status"></div><nav class="demo-controls" aria-label="Machine controls"><div><button data-hold="left" aria-label="Drive left">←<span> A</span></button><button data-hold="right" aria-label="Drive right"><span>D </span>→</button><button data-tap="hop"><span><span>↑</span> Hop</span> <kbd>Space</kbd></button></div><div><button data-hold="boost"><span><span>»</span> Boost</span> <kbd>Shift</kbd></button><button data-tap="water"><span><span>≈</span> Water</span> <kbd>W</kbd></button><button data-hold="hammer" class="hammer" aria-keyshortcuts="J" aria-label="${HAMMER_ACCESSIBLE_LABEL}">Hold → HAMMER</button></div></nav><section class="demo-results" id="demoResults" role="dialog" aria-label="Challenge results" hidden><small>OFFICIAL DAMAGE REPORT</small><h2 id="demoResultTitle"></h2><p id="demoResultText"></p><button id="demoAgain">↻ Replay</button><button id="demoNext">Next playground →</button></section>`;
        this.hammerButton = this.root.querySelector<HTMLButtonElement>('[data-hold="hammer"]');
        this.canvas = document.createElement("canvas");
        this.canvas.className = "demolition-canvas";
        this.canvas.setAttribute("aria-label", "Paper demolition playground. Drive with A/D, hop with Space, hold J and release to swing, Shift boosts, W sprays water, R retries.");
        document.querySelector("#game-root")!.replaceChildren(this.canvas);
        this.ctx = this.canvas.getContext("2d")!;
        const plan=document.createElement("div");plan.className="demo-blueprint-stats";plan.id="demoBlueprintStats";this.root.append(plan);
        if(!this.lane){const duel=document.createElement("a");duel.className="demo-duel-entry";duel.href="?mode=duel";duel.textContent="⚑ Side-by-side 1v1";this.root.append(duel);}
        else {
            this.root.dataset.lane = this.lane;
            this.canvas.setAttribute("aria-label", "Teal. Drive with A and D, hop with Space, hold J to swing, Shift boosts, W sprays water.");
            if (this.lane === "2") {
                this.root.querySelector('[data-hold="left"]')!.textContent = "←";
                this.root.querySelector('[data-hold="right"]')!.textContent = "→";
                this.hammerButton?.setAttribute("aria-keyshortcuts", "Enter");
                this.canvas.setAttribute("aria-label", "Coral. Drive with left and right, hop with up, hold Enter to swing, down boosts, slash sprays water.");
            }
            window.addEventListener("message", event => {
                if (event.origin !== location.origin || event.source !== parent) return;
                const data = event.data;
                if (data?.type === "demo-pause") {
                    this.matchPaused = Boolean(data.paused);
                    this.release();
                }
                if (data?.type === "demo-cancel") this.release();
                if (data?.type === "demo-start" || data?.type === "demo-stop") {
                    if (data.type === "demo-stop") {
                        if (data.round != null && data.round !== this.duelRound) return;
                        if (this.matchStarted && data.sound === true) this.audio.play("round-win");
                    }
                    this.matchStarted = data.type === "demo-start";
                    this.matchPaused = false;
                    this.root.dataset.racing = String(this.matchStarted);
                    this.root.querySelector<HTMLButtonElement>("#openGarageButton")!.disabled = this.matchStarted;
                    if (this.matchStarted) {
                        this.duelRound = Number(data.round) || 0;
                        this.reset();
                    } else this.release();
                }
                if (data?.type !== "demo-input" || !this.matchStarted || this.matchPaused
                    || (data.round != null && data.round !== this.duelRound)) return;
                const key = data.key;
                if (key === "hop" || key === "water") {
                    if (data.down) key === "hop" ? this.hop() : this.spray();
                } else if (["left","right","boost","hammer"].includes(key)) {
                    if (data.down) this.heldKeys.set(key, key);
                    else this.heldKeys.delete(key);
                    if (data.down || ![...this.pointers.values()].includes(key)) this.input(key, Boolean(data.down));
                }
            });
            this.root.querySelector<HTMLElement>("#demoResults")!.style.display = "none";
        }
        this.audio.preload();
        const sound = document.createElement("button");
        sound.type = "button";
        sound.id = "demoSound";
        sound.setAttribute("aria-label", "Toggle sound");
        const syncSound = () => { sound.textContent = soundEnabled() ? "♪ Sound on" : "♪ Sound off"; sound.setAttribute("aria-pressed", String(soundEnabled())); };
        syncSound();
        sound.addEventListener("click", () => { toggleSound(); syncSound(); });
        this.root.querySelector(".demo-tools")!.append(sound);
        this.garage = new Garage(this.root, "demolition");
        this.root.querySelector("#openGarageButton")!.addEventListener("click", () => { this.release(); this.garage.show(); });
        for (const id of ["demoRetry", "demoAgain"])
            this.root.querySelector(`#${id}`)!.addEventListener("click", () => this.reset());
        this.root.querySelector("#demoNext")!.addEventListener("click", () => { this.course = Math.min(this.progress.unlocked,this.course+1);this.reset(); });
        this.root.querySelector("#demoCourse")!.addEventListener("change", e => { this.course = Math.min(this.progress.unlocked,Number((e.target as HTMLSelectElement).value)); this.reset(); (e.target as HTMLSelectElement).blur(); });
        this.root.querySelectorAll<HTMLButtonElement>("[data-hold]").forEach(b => {
            const key = b.dataset.hold!;
            b.addEventListener("pointerdown", e => {
                if (this.completed || this.paused() || e.button !== 0) return;
                e.preventDefault();
                b.setPointerCapture(e.pointerId);
                this.pointers.set(e.pointerId, key);
                this.input(key, true);
                b.dataset.held = "true";
            });
            // Keep capture on the original button so a sliding thumb can switch
            // direction without disturbing a second finger or the other lane.
            if (key === "left" || key === "right") b.addEventListener("pointermove", e => {
                const held = this.pointers.get(e.pointerId);
                if (!held || e.pointerType !== "touch") return;
                const under = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-hold]");
                const next = under?.dataset.hold;
                if (!under || (next !== "left" && next !== "right") || next === held) return;
                this.pointers.set(e.pointerId, next);
                if (![...this.pointers.values()].includes(held)) {
                    this.root.querySelector<HTMLElement>(`[data-hold="${held}"]`)!.dataset.held = "false";
                    if (![...this.heldKeys.values()].includes(held)) this.input(held, false);
                }
                under.dataset.held = "true";
                this.input(next, true);
            });
            const end = (e: PointerEvent) => {
                const key = this.pointers.get(e.pointerId);
                if (!key || !this.pointers.delete(e.pointerId) || [...this.pointers.values()].includes(key)) return;
                const active = key === b.dataset.hold ? b : this.root.querySelector<HTMLElement>(`[data-hold="${key}"]`)!;
                active.dataset.held = "false";
                if ([...this.heldKeys.values()].includes(key)) return;
                if (e.type === "pointerup") this.input(key, false);
                else {
                    this.keys.delete(key);
                    if (key === "hammer") {
                        this.charging = false;
                        this.charge = 0;
                        updateHammerCue(this.hammerButton, false, 0);
                    }
                }
            };
            b.addEventListener("pointerup", end);
            b.addEventListener("pointercancel", end);
            b.addEventListener("lostpointercapture", end);
        });
        this.root.querySelectorAll<HTMLButtonElement>("[data-tap]").forEach(b => {
            const tap = () => b.dataset.tap === "hop" ? this.hop() : this.spray();
            // Secondary fingers often produce no click while the first holds Drive.
            b.addEventListener("pointerdown", e => { if (e.button === 0) { e.preventDefault(); tap(); } });
            b.addEventListener("click", e => { if (e.detail === 0) tap(); });
        });
        const mapping: Record<string, string> = { a: "left", ArrowLeft: "left", d: "right", ArrowRight: "right", Shift: "boost", j: "hammer" };
        window.addEventListener("keydown", e => { if (this.paused() || /INPUT|SELECT/.test((e.target as HTMLElement)?.tagName))
            return; if(this.lane){if(e.repeat){e.preventDefault();return;}parent.postMessage({type:"demo-key",key:e.code==="Slash"?"/":e.key,down:true},location.origin);if([" ","ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Enter","/"].includes(e.key))e.preventDefault();return;}const key = mapping[e.key]??mapping[e.key.toLowerCase()]; if (key) {
            e.preventDefault();
            if (!e.repeat) {
                this.heldKeys.set(e.code, key);
                this.input(key, true);
            }
        } if (!e.repeat) {
            if (e.code === "Space" && !this.completed) {
                e.preventDefault();
                this.hop();
            }
            if (e.key.toLowerCase() === "w")
                this.spray();
            if (e.key.toLowerCase() === "r")
                this.reset();
        } });
        window.addEventListener("keyup", e => { if(this.lane){parent.postMessage({type:"demo-key",key:e.code==="Slash"?"/":e.key,down:false},location.origin);return;}const key = mapping[e.key]??mapping[e.key.toLowerCase()]; if (key && this.heldKeys.delete(e.code)
            && ![...this.heldKeys.values()].includes(key) && ![...this.pointers.values()].includes(key))
            this.input(key, false); });
        window.addEventListener("blur", () => this.release());
        document.addEventListener("visibilitychange", () => { if (document.hidden)
            this.release(); });
        window.addEventListener("lobbers:vehicle", () => { this.design = garageDefault(); this.reset(); });
        window.addEventListener("resize", () => this.resize());
        this.resize();
        this.reset();
        (window as unknown as {
            render_game_to_text: () => string;
        }).render_game_to_text = () => JSON.stringify({ mode: "demolition", course: this.course, targets: this.score, goal: this.challenge.goal, time: Math.ceil(this.time), fuel: Math.round(this.fuel), vehicle: { x: Math.round(this.chassis.position.x), y: Math.round(this.chassis.position.y) }, charge: this.charge, pieces: this.pieces.filter(p => p.hit).length, water: this.water.length, completed: this.completed });
        requestAnimationFrame(t => this.frame(t));
    }
    private paused() { return this.root.dataset.garageOpen === "true" || document.hidden || Boolean(this.lane&&(!this.matchStarted||this.matchPaused)); }
    private resize() { const ratio = Math.min(devicePixelRatio || 1, 2); this.canvas.width = Math.round(innerWidth * ratio); this.canvas.height = Math.round(innerHeight * ratio); if (this.chassis) this.draw(performance.now()); }
    private input(key: string, down: boolean) { if(down&&(this.completed||this.paused()))return;if (down)
        this.keys.add(key);
    else
        this.keys.delete(key); if (key === "hammer") {
        if (down && !this.charging && !this.completed) {
            this.charging = true;
            this.audio.play("charge-start");
        }
        else if (!down && this.charging) {
            this.charging = false;
            this.strike();
        }
        updateHammerCue(this.hammerButton, this.charging, this.charge);
    } }
    private release() { this.pointers.clear(); this.heldKeys.clear(); this.keys.clear(); this.charging = false; this.charge = 0; this.root.querySelectorAll<HTMLElement>("[data-held]").forEach(b => b.dataset.held = "false"); updateHammerCue(this.hammerButton, this.charging, this.charge); }
    private reset() {
        if (this.engine) {
            M.Composite.clear(this.engine.world, false);
            M.Engine.clear(this.engine);
        }
        this.engine = M.Engine.create({ gravity: { x: 0, y: 1, scale: .001 } });
        this.pieces = [];
        this.joints = [];
        this.wheels = [];
        this.water = [];
        this.particles = [];
        this.waterReleased = false;
        this.charge = 0;
        this.swing = 0;
        this.time = this.challenge.time;
        this.score = 0;
        this.fuel = 100;
        this.completed = false;
        this.travel = 0;
        this.burst = null;
        this.awards = [];
        this.chain = this.bestChain = this.chainTime = 0;
        delete this.root.dataset.outcome;
        this.facing = 1;
        this.jumpCooldown = 0;
        this.obstacles=[];
        this.release();
        this.root.querySelector<HTMLElement>("#demoResults")!.hidden = true;
        this.root.dataset.urgent = "false";
        this.text("demoMission", this.challenge.name);
        this.text("demoHint", this.challenge.hint);
        this.text("demoObjective",`CHALLENGE ${this.course+1} · ${this.progress.unlocked+1} unlocked · best ${this.progress.best[this.course]??0}`);
        const picker=this.root.querySelector<HTMLSelectElement>("#demoCourse")!;
        picker.innerHTML=Array.from({length:Math.min(this.progress.unlocked+2,10000)},(_,i)=>`<option value="${i}" ${i>this.progress.unlocked?'disabled':''}>${i+1}. ${demolitionChallenge(i).name}${i>this.progress.unlocked?' · locked':''}</option>`).join("");picker.value=String(this.course);
        const floor = M.Bodies.rectangle(1100, GROUND + 35, 2400, 70, { isStatic: true, friction: .8 });
        M.Composite.add(this.engine.world, [floor, M.Bodies.rectangle(-50, 400, 80, 900, { isStatic: true }), M.Bodies.rectangle(2300, 400, 80, 900, { isStatic: true })]);
        this.design = currentVehicle() ?? garageDefault();
        this.blueprint=demolitionBlueprint(this.design);
        this.text("demoBlueprintStats",`${Math.round(this.blueprint.width)}×${Math.round(this.blueprint.height)}\u00a0hull · ${(this.blueprint.massFactor*this.blueprint.efficiency).toFixed(1)}×\u00a0impact · ${Math.round(this.blueprint.reach)}\u00a0reach · ${this.blueprint.cost}/100\u00a0build${this.blueprint.cost>100?' · power reduced':''}`);
        this.chassis = M.Bodies.fromVertices(350+this.blueprint.center.x,690+this.blueprint.center.y,[this.blueprint.vertices],{ density: .003, friction: .4, restitution: .1, collisionFilter: { group: -1 } });
        M.Composite.add(this.engine.world, [this.chassis]);
        const wheelParts = this.design.parts.filter(p => p.kind === "wheel");
        const mounts = wheelParts.length ? wheelParts.slice(0, 4) : [{ x: -55, y: 18, size: 20 }, { x: 55, y: 18, size: 20 }];
        for (const p of mounts) {
            const offset = { x: p.x * .65-this.blueprint.center.x, y: Math.max(12, p.y * .65 + 18)-this.blueprint.center.y };
            const wheel = M.Bodies.circle(this.chassis.position.x + offset.x,this.chassis.position.y + offset.y,Math.max(10,p.size*.65),{ density: .004, friction: 1.1, restitution: .15, collisionFilter: { group: -1 } });
            const joint = M.Constraint.create({ bodyA: this.chassis, pointA: offset, bodyB: wheel, length: 0, stiffness: .7, damping: .15 });
            M.Composite.add(this.engine.world, [wheel, joint]);
            this.wheels.push(wheel);
        }
        if (this.lane && !this.matchStarted) {
            // Settle the preview on its wheels without running the clock or disturbing towers.
            for (let i = 0; i < 36; i++) M.Engine.update(this.engine, 1000 / 60);
        }
        if (this.challenge.layout === 0) {
            this.tower(720, 4, "BAKERY", true);
            this.tower(1010, 5, "HOTEL", true);
            this.tower(1330, 3, "NOODLES", true);
            this.tank(1570, 570);
        }
        if (this.challenge.layout === 1) {
            this.tower(670, 3, "PAPER MILL", true);
            this.tower(1080, 4, "BRIDGE CLUB", true);
            this.tower(1490, 3, "SOGGY CAFE", true);
            this.tank(880, 450);
            for (let i = 0; i < 6; i++)
                this.piece(780 + i * 65, 570, 62, 16, "#91b4ae", false, "plank");
        }
        if (this.challenge.layout === 2) {
            for (let i = 0; i < 4; i++)
                this.tower(650 + i * 270, 3 + i % 2, ["OOPS", "UH OH", "YIKES", "FINALE"][i]!, true);
            this.tank(1750, 550);
        }
        if(this.challenge.gate){const body=M.Bodies.rectangle(510,GROUND-130,180,80,{isStatic:true});M.Composite.add(this.engine.world,[body]);this.obstacles.push({body,w:180,h:80});}
        const scale = innerWidth <= 700 ? .65 : Math.max(.45, Math.min(innerWidth / 1440, innerHeight / 900));
        this.camera = Math.max(0, 350 - innerWidth / scale * (innerWidth <= 700 ? .25 : .35));
        this.accumulator = 0;
        this.hud();
    }
    private piece(x: number, y: number, w: number, h: number, color: string, target = false, kind: Piece["kind"] = "brick", label?: string): Piece {
        const body = M.Bodies.rectangle(x, y, w, h, { density: kind === "tank" ? .0009 : .0015, friction: .65, restitution: .07 });
        const toughness=this.challenge.reinforcement*(w<30?1.1:.65);
        const p = { body, w, h, color, target, hit: false, start: { x, y }, kind, label,toughness,toughnessMax:toughness };
        this.pieces.push(p);
        M.Composite.add(this.engine.world, [body]);
        return p;
    }
    private tower(x: number, floors: number, name: string, target: boolean) {
        if(this.challenge.chapter>0)floors+=1+(this.challenge.chapter%2);
        const left = this.piece(x - 52, GROUND - 34, 24, 68, "#d75c46");
        const right = this.piece(x + 52, GROUND - 34, 24, 68, "#d75c46");
        let prev = [left, right];
        for (let row = 0; row < floors; row++) {
            const p = this.piece(x, GROUND - 100 - row * 66, 140, 62, ["#f0c34b", "#e9b59a", "#91b4ae"][row % 3]!, target && row === floors - 1, "brick", row === floors - 1 ? name : undefined);
            p.shop = name;
            p.floor = row;
            for (const q of prev) {
                const joint = M.Constraint.create({ bodyA: q.body, bodyB: p.body, pointA: { x: 0, y: -q.h / 2 }, pointB: { x: q.body.position.x - x, y: p.h / 2 }, length: 4, stiffness: .2 });
                this.joints.push(joint);
                M.Composite.add(this.engine.world, [joint]);
            }
            prev = [p];
        }
    }
    private tank(x: number, y: number) { this.piece(x, y, 110, 90, "#91b4ae", false, "tank", "WATER"); const height = GROUND - y - 45; this.piece(x - 42, GROUND - height / 2, 16, height, "#263d38"); this.piece(x + 42, GROUND - height / 2, 16, height, "#263d38"); }
    private hop() { if (this.completed || this.paused() || this.jumpCooldown > 0)
        return; const grounded = this.wheels.some(w => w.position.y > GROUND - 35) || this.pieces.some(p => Math.abs(p.body.position.x - this.chassis.position.x) < 90 && p.body.position.y > this.chassis.position.y && p.body.position.y - this.chassis.position.y < 70); if (!grounded)
        return; for (const b of [this.chassis, ...this.wheels])
        M.Body.setVelocity(b, { x: b.velocity.x, y: -9 }); this.jumpCooldown = .7; }
    private machineOrigin():Point {const c=this.blueprint.center,a=this.chassis.angle;return {x:this.chassis.position.x-c.x*Math.cos(a)+c.y*Math.sin(a),y:this.chassis.position.y-c.x*Math.sin(a)-c.y*Math.cos(a)};}
    private hammerAnchor(): Point { const mount = this.design.parts.find(p => p.kind === "cannon"); const x = (mount?.x ?? 15) * .65 * this.facing, y = (mount?.y ?? -25) * .65; const angle = this.chassis.angle;const origin=this.machineOrigin();return { x: origin.x + x * Math.cos(angle) - y * Math.sin(angle), y: origin.y + x * Math.sin(angle) + y * Math.cos(angle) }; }
    private strikeReach(power: number) {
        const size = this.design.parts.find(p => p.kind === "cannon")?.size ?? 18;
        return 100 + power * size * 5;
    }
    private inReach(p: Piece, origin: Point, reach: number) {
        const dx = (p.body.position.x - origin.x) * this.facing;
        return dx > -40 && dx < reach && Math.abs(p.body.position.y - origin.y + 25) < 110;
    }
    // Pick the closest reachable body independently of tower construction order.
    // The impulse still affects every piece in range.
    private contactPoint(origin: Point, reach: number) {
        let best: Point | undefined;
        let distance = Infinity;
        for (const p of this.pieces) {
            if (!this.inReach(p, origin, reach)) continue;
            const dx = (p.body.position.x - origin.x) * this.facing;
            const d = dx >= 0 ? dx : reach - dx;
            if (d < distance) {
                distance = d;
                best = p.body.position;
            }
        }
        return best;
    }
    private strike() {
        if (this.completed || this.paused())
            return;
        const power = .3 + this.charge * .7;
        this.swing = 1;
        const origin = this.hammerAnchor();
        const reach = this.strikeReach(power);
        const contact = this.contactPoint(origin, reach);
        let hits = 0;
        let broken=0,reinforced=0;
        for (const p of this.pieces) {
            if (this.inReach(p, origin, reach)) {
                p.toughness-=power*this.blueprint.massFactor*this.blueprint.efficiency;
                if(p.toughness<=0){this.breakPiece(p,power*this.blueprint.massFactor*this.blueprint.efficiency);broken++;}
                else {reinforced++;this.scraps(p.body.position.x,p.body.position.y,4,"#b98ac6");}
                hits++;
            }
        }
        this.burst = { x: contact?.x ?? origin.x + this.facing * reach, y: contact?.y ?? origin.y - 30, hits, broken, reach };
        this.burstAge = 0;
        if (hits) this.scraps(this.burst.x, this.burst.y, 22, "#f0c34b");
        this.charge = 0;
        this.audio.play(hits ? "fragment-impact" : "throw-release");
        if(reinforced)this.text("demoHint",`${reinforced} reinforced piece${reinforced===1?'':'s'} still holding. Charge again or build a heavier hull.${broken?` ${broken} broken.`:''}`);
        else if(broken)this.text("demoHint",broken>2?"That's a chain reaction. Our lawyers are delighted.":"Support removed. Stand back and admire your terrible work.");
        else if (this.contactPoint(origin, this.strikeReach(1)))
            this.text("demoHint", "Just short. Hold longer until the sight turns green.");
        else this.text("demoHint", "Move closer or fit a larger hammer.");
    }
    private breakPiece(p: Piece, power: number) { p.torn = true; for (const j of [...this.joints])
        if (j.bodyA === p.body || j.bodyB === p.body) {
            M.Composite.remove(this.engine.world, j);
            this.joints.splice(this.joints.indexOf(j), 1);
        } M.Body.setVelocity(p.body, { x: this.facing * (6 + power * 9), y: -3 - power * 4 }); M.Body.setAngularVelocity(p.body, this.facing * .035 * power); if (p.kind === "tank" && !this.waterReleased)
        this.flood(p.body.position); this.scraps(p.body.position.x, p.body.position.y, 6, p.color); }
    private flood(p: Point) { this.waterReleased = true; for (let i = 0; i < 100; i++) {
        const b = M.Bodies.circle(p.x + (i % 10) * 5 - 25, p.y - Math.floor(i / 10) * 6, 5, { density: .00035, friction: 0, restitution: .25 });
        M.Body.setVelocity(b, { x: (i % 9 - 4) * 1.5, y: -Math.floor(i / 10) * .3 });
        this.water.push(b);
        M.Composite.add(this.engine.world, [b]);
    } this.text("demoHint", "The tank burst! Water pushes loose paper. Follow the flood."); }
    private spray() { if (this.completed || this.paused() || this.fuel < 15)
        return; this.fuel -= 15; const p = this.chassis.position; for (let i = 0; i < 18; i++) {
        const b = M.Bodies.circle(p.x + this.facing * 70, p.y - 35 - i * 2, 4, { density: .0006, friction: 0, restitution: .2 });
        M.Body.setVelocity(b, { x: this.facing * (10 + i % 4), y: -3 - i % 3 });
        this.water.push(b);
        M.Composite.add(this.engine.world, [b]);
    } while (this.water.length > 180) {
        const b = this.water.shift()!;
        M.Composite.remove(this.engine.world, b);
    } }
    private scraps(x: number, y: number, count: number, color: string) { for (let i = 0; i < count; i++)
        this.particles.push({ x, y, vx: (Math.random() - .5) * 9, vy: -Math.random() * 8, life: 1, color }); if (this.particles.length > 180)
        this.particles.splice(0, this.particles.length - 180); }
    private step(dt: number) {
        if (this.completed || this.paused())
            return;
        this.time = Math.max(0, this.time - dt);
        this.chainTime = Math.max(0, this.chainTime - dt);
        this.jumpCooldown = Math.max(0, this.jumpCooldown - dt);
        this.swing = Math.max(0, this.swing - dt * 3);
        if (this.charging)
            this.charge = Math.min(1, this.charge + dt * .95);
        const direction = (this.keys.has("right") ? 1 : 0) - (this.keys.has("left") ? 1 : 0);
        if (direction)
            this.facing = direction;
        for (const w of this.wheels)
            M.Body.setAngularVelocity(w, direction * .24);
        if (direction)
            M.Body.applyForce(this.chassis, this.chassis.position, { x: direction * .0018 * this.chassis.mass, y: 0 });
        const boosting = this.keys.has("boost") && this.fuel > 0;
        const thruster = this.design.parts.find(p => p.kind === "thruster");
        if (boosting) {
            this.fuel = Math.max(0, this.fuel - dt * 32);
            M.Body.applyForce(this.chassis, { x: this.chassis.position.x, y: this.chassis.position.y + (thruster?.y ?? 0) * .5 }, { x: this.facing * .005 * this.chassis.mass, y: -.0009 * this.chassis.mass });
        }
        else
            this.fuel = Math.min(100, this.fuel + dt * 9);
        if (Math.abs(this.chassis.velocity.x) > 12)
            M.Body.setVelocity(this.chassis, { x: Math.sign(this.chassis.velocity.x) * 12, y: this.chassis.velocity.y });
        M.Engine.update(this.engine, 1000 / 60);
        this.travel += this.chassis.velocity.x;
        for (const p of this.pieces) {
            if (p.target && !p.hit && (Math.abs(p.body.angle) > .52 || p.body.position.y - p.start.y > 80)) {
                p.hit = true;
                this.score++;
                this.chain = this.chainTime > 0 ? this.chain + 1 : 1;
                this.bestChain = Math.max(this.bestChain, this.chain);
                this.chainTime = 1.65;
                this.awards.push({ ...p.body.position, age: 0, chain: this.chain });
                if (this.chain > 1) {
                    this.audio.play("item-pickup", .65, 1 + .08 * this.chain);
                    this.text("demoHint", this.chain + " in a row! Keep the chain going.");
                }
                this.scraps(p.body.position.x, p.body.position.y, 20, p.color);
            }
            if (p.kind === "tank" && !this.waterReleased && (Math.abs(p.body.angle) > .4 || p.body.position.y - p.start.y > 70))
                this.flood(p.body.position);
        }
        for (const p of this.particles) {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += .21;
            p.vx *= .993;
            if (p.y > GROUND && p.vy > 0) {
                p.y = GROUND;
                p.vy *= -.33;
                p.vx *= .75;
            }
            p.life -= dt * .7;
        }
        this.particles = this.particles.filter(p => p.life > 0);
        if (this.burst) this.burstAge += dt;
        for (const note of this.awards) note.age += dt;
        if (this.awards.length) this.awards = this.awards.filter(note => note.age < .86);
        if (this.chassis.position.y > 1000)
            this.recover();
        if (!this.lane) this.hud();
        if (this.score >= this.challenge.goal || this.time <= 0)
            this.finish();
    }
    private recover() { for (const b of [this.chassis, ...this.wheels]) {
        M.Body.setPosition(b, { x: 230 + (b === this.chassis ? 0 : (this.wheels.indexOf(b) - .5) * 60), y: b === this.chassis ? 690 : 730 });
        M.Body.setVelocity(b, { x: 0, y: 0 });
        M.Body.setAngularVelocity(b, 0);
    } this.text("demoHint", "Back on your wheels. Keep making bad decisions."); }
    private finish() { this.completed = true; this.hud(); this.release(); const won = this.score >= this.challenge.goal;
        // The duel parent owns the result. Never publish a race to the solo ladder.
        if (this.lane) return;
        this.audio.play(won ? "round-win" : "round-lose");
        this.root.dataset.outcome = won ? "clear" : "retry";
        this.text("demoResultTitle", won ? "Block cleared!" : "One more swing?"); const points = this.score * 1000 + Math.ceil(this.time) * 10;
        this.progress = completeDemolition(this.progress, this.course, points, won);
        try { localStorage.setItem("lobbers-demolition-progress", JSON.stringify(this.progress)); }
        catch { /* Keep progress in memory. */ }
        this.root.querySelector<HTMLButtonElement>("#demoNext")!.disabled=!won;this.text("demoNext",won?`Next challenge →`:"Next challenge locked");try {
        this.best = Math.max(points, Number(localStorage.getItem(`lobbers-demo-best-${this.course}`) || 0));
        localStorage.setItem(`lobbers-demo-best-${this.course}`, String(this.best));
    }
    catch {
        this.best = points;
    } this.text("demoResultText", `${this.score} / ${this.challenge.goal} targets · ${points.toLocaleString()} points · Best ${this.best.toLocaleString()}\n${this.bestChain>1 ? "Best chain ×" + this.bestChain + " · " : ""}${won ? Math.ceil(this.time) + " seconds to spare" : "Aim low at the striped supports."}`); this.root.querySelector<HTMLElement>("#demoResults")!.hidden = false;
        this.root.querySelector<HTMLButtonElement>(won ? "#demoNext" : "#demoAgain")!.focus(); }
    private text(id: string, value: string) { const el = this.root.querySelector(`#${id}`)!; if (el.textContent !== value)
        el.textContent = value; }
    private hud() {
        const urgent = String(this.time <= 10);
        if (this.root.dataset.urgent !== urgent) this.root.dataset.urgent = urgent;
        updateHammerCue(this.hammerButton, this.charging, this.charge); this.text("demoTargets", `${this.score} / ${this.challenge.goal}`); this.text("demoTime", String(Math.ceil(this.time))); this.text("demoFuel", `${Math.round(this.fuel)}%`); this.root.dataset.demoTargets = String(this.score); this.root.dataset.demoCompleted = String(this.completed);if(this.lane)parent.postMessage({type:"demo-state",round:this.duelRound,lane:this.lane,course:this.course,targets:this.score,goal:this.challenge.goal,time:this.time,completed:this.completed,garage:this.root.dataset.garageOpen==="true"},location.origin); }
    private frame(t: number) { const elapsed = Math.min(.08, (t - this.last) / 1000 || 0); this.last = t; if (!this.paused()) {
        this.accumulator += elapsed;
        let n = 0;
        while (this.accumulator >= 1 / 60 && n++ < 5) {
            this.step(1 / 60);
            this.accumulator -= 1 / 60;
        }
    }
    else
        this.accumulator = 0; if(this.lane)this.hud();this.draw(t); requestAnimationFrame(t2 => this.frame(t2)); }
    private draw(t: number) {
        const ctx = this.ctx;
        const w = innerWidth, h = innerHeight;
        const phone = w <= 700;
        const scale = this.lane?Math.max(.33,Math.min(.65,(h-112)/470)):phone ? Math.min(.65, Math.max(.38, (h - 150) / 480)) : Math.max(.45, Math.min(w / 1440, h / 900));
        const vw = w / scale;
        const groundScreenY = h - (this.lane ? 76 : h <= 540 ? 72 : phone ? 170 : 105);
        const desired = Math.max(0, Math.min(2300 - vw, this.chassis.position.x - vw * (phone ? .25 : .35)));
        this.camera += (desired - this.camera) * (this.lane ? .14 : .08);
        ctx.setTransform(this.canvas.width / w, 0, 0, this.canvas.height / h, 0, 0);
        ctx.fillStyle = "#fff8e7";
        ctx.fillRect(0, 0, w, h);
        ctx.save();
        ctx.scale(scale, scale);
        ctx.translate(-this.camera, groundScreenY / scale - GROUND);
        const kick = this.burst?.hits && this.burstAge < .19 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? 4 * (1 - this.burstAge / .19) * Math.sin(this.burstAge * 95) : 0;
        ctx.translate(kick, 0);
        paperCity(ctx, GROUND, this.camera, vw, h / scale, this.challenge.layout, t);
        for(const o of this.obstacles){ctx.fillStyle="#b98ac6";ctx.strokeStyle="#263d38";ctx.lineWidth=3;ctx.fillRect(o.body.position.x-o.w/2,o.body.position.y-o.h/2,o.w,o.h);ctx.strokeRect(o.body.position.x-o.w/2,o.body.position.y-o.h/2,o.w,o.h);ctx.fillStyle="#263d38";ctx.font="bold 12px Arial";ctx.textAlign="center";ctx.fillText("LOW CLEARANCE",o.body.position.x,o.body.position.y);}
        for (const piece of this.pieces) foldedEdge(ctx, piece);
        for (const piece of this.pieces) {
            drawDemolitionPiece(ctx, piece);
            if (piece.torn || piece.hit) tornFace(ctx, piece);
        }
        ctx.fillStyle = "#198dccbd";
        for (const b of this.water) {
            ctx.beginPath();
            ctx.arc(b.position.x, b.position.y, 6, 0, Math.PI * 2);
            ctx.fill();
        }
        const p = this.machineOrigin();
        ctx.save();
        ctx.fillStyle = "#263d3845";
        ctx.beginPath(); ctx.ellipse(p.x, GROUND + 3, 70, 7, 0, 0, 2 * Math.PI); ctx.fill();
        // Link the moving wheel centers to the real body instead of floating below it.
        ctx.lineCap = "round"; ctx.strokeStyle = "#203834"; ctx.lineWidth = 10;
        for (const wheel of this.wheels) {
            ctx.beginPath(); ctx.moveTo(this.chassis.position.x, this.chassis.position.y);
            ctx.lineTo(wheel.position.x, wheel.position.y); ctx.stroke();
        }
        ctx.restore();
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(this.chassis.angle);
        ctx.scale(.65 * this.facing, .65);
        drawVehicleCanvas(ctx, { ...this.design,
            ...(this.lane === "2" && !currentVehicle() ? { strokes: this.design.strokes.map(s => ({ ...s, color: "#d45138" })) } : {}),
            parts: this.design.parts.filter(part => part.kind !== "wheel" && part.kind !== "cannon") }, { angle: -.15, travel: this.travel, thrust: this.keys.has("boost") ? 1 : 0, charge: this.charge, shield: false, time: t });
        if (!currentVehicle()) buggyCab(ctx,this.lane==="2",this.charge,this.travel,this.keys.has("boost"));
        ctx.restore();
        for (const wheel of this.wheels) {
            const radius = Math.max(...wheel.vertices.map(v => Math.hypot(v.x - wheel.position.x, v.y - wheel.position.y)));
            ctx.save();
            ctx.translate(wheel.position.x, wheel.position.y);
            ctx.rotate(wheel.angle);
            ctx.fillStyle = "#263d38";
            ctx.beginPath();
            for(let i=0;i<10;i++) {
                ctx.rotate(Math.PI/5);
                ctx.fillRect(-3,-radius-3,6,6);
            }
            ctx.arc(0, 0, radius + 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#fff8e7";
            ctx.beginPath();
            ctx.arc(0, 0, radius * .65, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "#263d38";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-radius * .6, 0);
            ctx.lineTo(radius * .6, 0);
            ctx.moveTo(0, -radius * .6);
            ctx.lineTo(0, radius * .6);
            ctx.stroke();
            ctx.beginPath(); ctx.arc(0, 0, radius * .33, 0, Math.PI * 2);
            ctx.fillStyle = "#ffca3a"; ctx.fill(); ctx.stroke();
            ctx.restore();
        }
        const anchor = this.hammerAnchor();
        const extension = this.burst?.hits
            ? Math.max(58, Math.min(this.burst.reach, (this.burst.x - anchor.x) * this.facing))
            : 78;
        drawBoom(ctx, anchor, this.facing, this.charge, this.swing, extension);
        if (this.charging) {
            const reach = this.strikeReach(.3 + this.charge * .7);
            const contact = this.contactPoint(anchor, reach);
            const ready = Boolean(contact);
            const withinCharge = !ready && this.contactPoint(anchor, this.strikeReach(1));
            // Distinguish a short windup from a machine parked too far away.
            const cue = ready ? "IN REACH" : withinCharge ? "KEEP HOLDING" : "MOVE CLOSER";
            drawReach(ctx, anchor, this.facing, reach, contact);
            ctx.save();
            const size = Math.max(1, .9 / scale);
            ctx.translate(Math.max(this.camera + 56 * size, Math.min(p.x, this.camera + vw - 56 * size)), p.y - 216);
            ctx.scale(size, size);
            const tx = -54, ty = -33;
            ctx.fillStyle = "#203834"; ctx.fillRect(tx, ty, 108, 33);
            ctx.fillStyle = ready ? "#73ffcb" : "#fff8e7";
            ctx.textAlign = "center"; ctx.font = "bold 13px Arial";
            ctx.fillText(cue, 0, ty + 16);
            ctx.fillStyle = "#ffca3a"; ctx.fillRect(tx + 4, ty + 22, 100 * this.charge, 7);
            ctx.restore();
        }
        for (const s of this.particles) {
            ctx.globalAlpha = s.life;
            ctx.fillStyle = s.color;
            ctx.save();
            ctx.translate(s.x, s.y);
            ctx.rotate(s.vx * (1 - s.life) * 5);
            const flutter = Math.cos((1 - s.life) * 15 + s.vx);
            ctx.scale(1, flutter);
            ctx.beginPath();ctx.moveTo(-10,-6);ctx.lineTo(9,-4);ctx.lineTo(5,1);
            ctx.lineTo(8,6);ctx.lineTo(-8,4);ctx.closePath();ctx.fill();
            ctx.lineWidth=1.2;ctx.strokeStyle="#172d3b";ctx.stroke();
            ctx.fillStyle = "#fff8e7";
            ctx.beginPath();ctx.moveTo(-9,-5);ctx.lineTo(6,-3);ctx.lineTo(-2,1);ctx.fill();
            ctx.restore();
        }
        ctx.globalAlpha = 1;
        if (this.burst && this.burstAge < 1) {
            ctx.save();
            drawImpact(ctx, this.burst, this.burstAge, this.burst.broken, this.burst.hits, this.completed);
            ctx.translate(this.burst.x, this.burst.y);
            drawEffectCanvas(ctx, this.design, this.burstAge);
            ctx.restore();
        }
        for (const note of this.awards) {
            if (this.completed) break;
            ctx.save();
            ctx.globalAlpha = Math.min(1, (.86 - note.age) * 4);
            ctx.font = "30px Impact, sans-serif"; ctx.textAlign = "center";
            ctx.lineWidth = 7; ctx.strokeStyle = "#203834"; ctx.fillStyle = "#ffca3a";
            const y = note.y - 153 - note.age * 105;
            const stamp = note.chain > 1 ? "CHAIN ×" + note.chain : "+1 ★";
            ctx.translate(note.x, y);ctx.rotate(-.1);
            const pop = Math.max(1, .86 / scale) * (1 + .25 * Math.sin(Math.min(1,note.age * 6) * Math.PI));
            ctx.scale(pop,pop);
            ctx.strokeText(stamp,0,0);ctx.fillText(stamp,0,0);
            ctx.restore();
        }
        ctx.restore();
        const view = { scale, cameraX: this.camera-kick, worldOriginY: groundScreenY - GROUND * scale };
        for (const piece of this.pieces) drawDemolitionTargetBadge(ctx, piece, view);
        if (this.challenge.layout === 1 && !this.waterReleased && !this.lane && phone && h > 540) {
            const tank = this.pieces.find(piece => piece.kind === "tank");
            if (tank && (tank.body.position.x - this.camera) * scale > w + 24) {
                ctx.fillStyle = "#18606c";
                ctx.beginPath(); ctx.roundRect(w - 93, groundScreenY + 26, 93, 30, [6, 0, 0, 6]); ctx.fill();
                ctx.fillStyle = "#fff8e7"; ctx.textAlign = "center"; ctx.font = "bold 14px Arial";
                ctx.fillText("TANK →", w - 46, groundScreenY + 46);
            }
        }
    }
}
