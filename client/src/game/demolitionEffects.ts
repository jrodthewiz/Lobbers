type Point = { x: number; y: number };
const ink = "#203834", cream = "#fff9e8", gold = "#ffca3a";

export function drawBoom(c: CanvasRenderingContext2D, anchor: Point, facing: number, charge: number, swing: number, reach: number) {
    c.save();
    c.translate(anchor.x, anchor.y);
    c.scale(facing, 1);
    c.lineJoin = "round";
    // Extend into the actual reach on release, then fold back without a pose jump.
    const stroke = Math.sin((1 - swing) * Math.PI);
    const windup = -1.23 - charge * .8;
    const angle = swing > 0 ? -1.23 + 1.27 * Math.min(1, swing * 2.7) : windup;
    const length = swing > 0 ? 108 + (reach - 108) * Math.min(1, swing * 2.7) : 108 + charge * 40;
    if (swing > .4) {
        c.globalAlpha = stroke * .65;
        for (let i = 0; i < 3; i++) {
            c.beginPath();
            c.arc(0, 0, length - i * 12, angle - swing * (1.35 - i * .25), angle);
            c.lineWidth = 8 - i * 2;
            c.strokeStyle = i === 1 ? gold : cream;
            c.stroke();
        }
        c.globalAlpha = 1;
    }
    c.rotate(angle);
    c.fillStyle = ink;
    c.fillRect(-4, -9, length, 18);
    c.fillStyle = "#df8350"; c.fillRect(0, -6, length - 8, 12);
    c.fillStyle = "#ffd28f"; c.fillRect(0, -5, length - 8, 4);
    c.fillStyle = ink; c.fillRect(21, -11, 6, 22); c.fillRect(length - 33, -11, 7, 22);
    c.strokeStyle = ink; c.lineWidth = 3;
    c.beginPath(); c.arc(0, 0, 11, 0, 2 * Math.PI); c.fillStyle = gold; c.fill(); c.stroke();
    c.fillStyle = ink; c.fillRect(-4, -4, 8, 8);
    c.translate(length, 0);
    // A folded back plate and a white die-cut rim separate the head from the scenery.
    c.fillStyle = "#ac4834"; c.strokeStyle = ink; c.lineWidth = 3;
    c.beginPath(); c.roundRect(-14,-24,45,62,5); c.fill(); c.stroke();
    c.fillStyle = charge >= 1 ? cream : gold;
    c.beginPath(); c.roundRect(-20, -28, 40, 56, 5); c.fill(); c.stroke();
    c.fillStyle = ink;
    for (const y of [-33, 23]) {
        c.fillRect(-23, y, 46, 10);
        c.fillStyle = "#89b7a8"; c.fillRect(-19, y + 2, 38, 3);
        c.fillStyle = ink;
    }
    for (const y of [-17, -4, 9]) {
        c.beginPath(); c.moveTo(-17, y + 5); c.lineTo(17, y - 4);
        c.lineTo(17, y + 3); c.lineTo(-17, y + 12); c.fill();
    }
    for (const y of [-28,28]) for(const x of [-15,15]){
        c.fillStyle = cream; c.beginPath(); c.arc(x,y,2.4,0,2*Math.PI);c.fill();
    }
    if(charge>.6){
        c.strokeStyle=charge>.95?cream:gold;c.lineWidth=4;
        for(let i=0;i<5;i++){
            const a=-1.4+i*.7, d=51+charge*13;
            c.beginPath();c.moveTo(Math.cos(a)*43,Math.sin(a)*43);c.lineTo(Math.cos(a)*d,Math.sin(a)*d);c.stroke();
        }
    }
    c.restore();
}

export function drawReach(c: CanvasRenderingContext2D, anchor: Point, facing: number, reach: number, contact?: Point) {
    c.save();
    const dx = contact ? contact.x - anchor.x : reach * facing;
    const dy = contact ? contact.y - anchor.y : -25;
    c.translate(anchor.x, anchor.y);
    c.rotate(Math.atan2(dy, dx));
    const length = Math.hypot(dx, dy);
    c.strokeStyle = ink; c.lineWidth = 6;
    c.beginPath(); c.moveTo(Math.min(28, length), 0); c.lineTo(length, 0); c.stroke();
    c.strokeStyle = contact ? "#73ffcb" : cream; c.lineWidth = 3;
    c.setLineDash([6, 5]); c.stroke(); c.setLineDash([]);
    c.translate(length, 0);
    c.rotate(-Math.atan2(dy, dx));
    c.beginPath(); c.arc(0, 0, 12, 0, 2 * Math.PI); c.fillStyle = ink; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-6, 0); c.lineTo(6, 0);
    c.moveTo(0, -6); c.lineTo(0, 6); c.stroke();
    c.restore();
}

export function drawImpact(c: CanvasRenderingContext2D, at: Point, t: number, broken: number, hits: number, finished = false) {
    if (t >= .65) return;
    c.save();
    c.translate(at.x, at.y);
    c.globalAlpha = Math.min(1, (.65 - t) * 4);
    if (hits && t < .37) {
        c.save();
        c.globalAlpha = 1 - t / .37;
        c.rotate(t * .7);
        c.lineWidth = 3;
        c.beginPath();
        for (let i = 0; i < 24; i++) {
            const a = i * Math.PI / 12;
            const r = (i % 2 ? 27 : i % 4 ? 63 : 86) * (.55 + 2.9 * t);
            c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        c.closePath(); c.fillStyle = gold; c.fill();
        c.strokeStyle=cream;c.lineWidth=10;c.stroke();c.strokeStyle=ink;c.lineWidth=4;c.stroke();
        for(let i=0;i<13;i++){
            const a=i*2*Math.PI/13;
            c.save();c.rotate(a);
            const start = 62 + 193*t;
            c.fillStyle = i%2 ? "#ee5136" : ink;
            c.beginPath();c.moveTo(start,-4);c.lineTo(start+14+(i%4)*9,0);c.lineTo(start,4);
            c.closePath();c.fill();c.restore();
        }
        c.beginPath(); c.arc(0, 0, 26 + 90 * t, 0, Math.PI * 2);
        c.lineWidth = 8; c.strokeStyle = cream; c.stroke();
        c.restore();
    }
    if (finished) { c.restore(); return; }
    c.translate(0, -95 - t * 90); c.rotate(-.12);
    c.font = "italic 40px Impact, sans-serif"; c.textAlign = "center";
    c.strokeStyle = ink; c.lineWidth = 7; c.lineJoin = "round";
    const word = broken ? "KRAK!" : hits ? "CLANG!" : "WHIFF!";
    c.strokeStyle=cream;c.lineWidth=12;c.strokeText(word,0,0);
    c.strokeStyle=ink;c.lineWidth=7;c.strokeText(word,0,3);c.strokeText(word,0,0);
    c.fillStyle = broken ? gold : cream; c.fillText(word, 0, 0);
    c.restore();
}
