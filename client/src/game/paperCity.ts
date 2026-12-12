// Decorative paper layers use world units. Only the street shares the physics camera.
const ink = "#263d38", paper = "#fff8e7";
const skies = ["#a0dcd8", "#94c8de", "#ffba91"];
const ridges = ["#91beb3", "#8baac1", "#c5979b"];

export function paperCity(c: CanvasRenderingContext2D, ground: number, camera: number, width: number, height: number, district: number) {
    c.save();
    c.translate(camera, ground);
    const sky = c.createLinearGradient(0, -height, 0, -155);
    sky.addColorStop(0, skies[district]!);
    sky.addColorStop(1, paper);
    c.fillStyle = sky;
    c.fillRect(0, -height, width, height);
    c.lineWidth = 1;
    c.strokeStyle = "#34584d13";
    c.beginPath();
    for (let x = -(camera * .07 % 32); x < width; x += 32) {
        c.moveTo(x, -height); c.lineTo(x, 0);
    }
    for (let y = 0; y > -height; y -= 32) {
        c.moveTo(0, y); c.lineTo(width, y);
    }
    c.stroke();

    const disc = (x: number, y: number, r: number, fill: string) => {
        c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI); c.fill();
    };
    const fold = (fill: string, ...points: number[]) => {
        c.fillStyle = fill; c.beginPath();
        for (let i = 0; i < points.length; i += 2) c.lineTo(points[i]!, points[i + 1]!);
        c.closePath(); c.fill();
    };
    // The tall phone HUD occupies the upper quarter. Keep the glider and sun below it.
    const portrait = height > width;
    const sunX = width * .26 - camera * .025, sunY = -height * (portrait ? .34 : .50);
    disc(sunX, sunY, 87, "#fff8e781");
    disc(sunX, sunY, 78, "#ffc650");
    c.save();
    c.translate(sunX, sunY);
    c.strokeStyle = "#d8913c"; c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i < 32; i++) {
        c.rotate(Math.PI / 16); c.moveTo(0, 94); c.lineTo(0, i % 2 ? 101 : 112);
    }
    c.stroke(); c.restore();
    for (let i = 0; i < width / 340 + 2; i++) {
        const x = i * 340 - camera * .11 + 58, y = -height * [.38, .5, .73, .64][i % 4]! * (portrait ? .6 : 1);
        c.save(); c.translate(x, y); c.scale(i % 2 ? .72 : 1, .65);
        for (const color of ["#608e892e", paper]) {
            disc(-45, 0, 26, color); disc(-8, -14, 43, color); disc(38, -4, 32, color);
            c.fillRect(-86, 0, 172, 25); c.fillRect(37, 31, 65, 6);
            c.translate(-3, -6);
        }
        c.restore();
    }
    // Folded glider and its looping pencil line.
    c.save(); c.translate(width * (portrait ? .83 : .57) - camera * .12, -height * (portrait ? .45 : .65));
    c.strokeStyle = "#49736a"; c.lineWidth = 2; c.setLineDash([7, 7]); c.beginPath();
    c.moveTo(-285, 57); c.bezierCurveTo(-123, 98, -112, -26, -158, 23);
    c.bezierCurveTo(-186, 64, -90, 76, -29, 21); c.stroke(); c.setLineDash([]);
    fold(paper, -45, -8, 52, -27, -6, 33, -17, 12); c.stroke();
    fold("#80b4ac", -17, 12, 52, -27, -9, 16, -18, 28); c.stroke();
    c.restore();

    c.save(); c.translate(-camera * .23, 0);
    for (let i = 0; i < width / 250 + 5; i++) {
        const x = i * 250, y = -235 - 84 * Math.sin(i * 3.5 + district);
        fold("#c1d9c9", x - 310, 0, x, y, x + 310, 0);
        fold("#a9c9bb", x - 30, 0, x, y, x + 310, 0);
        fold(paper, x - 65, y * .79, x, y, x + 65, y * .79, x + 22, y * .84, x, y * .75, x - 31, y * .85);
    }
    // A district landmark in the middle distance, behind the townhouses.
    const landmark = ridges[district]!;
    const x0 = district === 1 ? 270 : 528;
    c.save(); c.translate(x0, -235);
    c.fillStyle = landmark;
    c.strokeStyle = landmark;
    if (district === 0) {
        c.fillRect(-29, -59, 58, 180);
        fold(landmark, -38,-59, 0,-124, 38,-59);
        c.fillRect(-2,-143,4,26);
        fold(landmark, 0,-143, 34,-135, 0,-127);
        disc(0,-31,20,paper);
        c.lineWidth=4;
        c.beginPath(); c.moveTo(-10,-39); c.lineTo(0,-31); c.lineTo(10,-44); c.stroke();
        c.fillStyle = paper;
        for (const x of [-16,-3,10]) c.fillRect(x, 8, 6, 27);
    } else if (district === 1) {
        // A harbor lighthouse distinct from the breakable tank.
        fold(landmark, -41,90, -18,-109, 18,-109, 41,90);
        fold(paper, -25,-52, -21,-82, 21,-82, 25,-52);
        fold(paper, -33,14, -29,-16, 29,-16, 33,14);
        c.fillStyle = landmark;
        c.fillRect(-30,-117,60,10);
        c.fillRect(-21,-153,42,36);
        fold(landmark,-30,-153, 0,-181, 30,-153);
        c.fillStyle = "#fff2ba";
        c.fillRect(-14,-146,11,24); c.fillRect(3,-146,11,24);
    } else {
        c.lineWidth = 6;
        c.beginPath(); c.arc(0,-53,88,0,Math.PI*2); c.stroke();
        for(let i=0; i<10; i++){
            const a=i*Math.PI/5, x=Math.cos(a)*88, y=-53+Math.sin(a)*88;
            c.lineWidth=2; c.beginPath(); c.moveTo(0,-53); c.lineTo(x,y); c.stroke();
            c.fillRect(x-10,y,20,15);
        }
        c.lineWidth=10; c.beginPath(); c.moveTo(-58,90); c.lineTo(0,-53); c.lineTo(58,90); c.stroke();
    }
    c.restore();
    c.restore();
    c.save(); c.translate(-camera * .47, 0);
    const ridge = ridges[district]!;
    for (let i = 0; i < (width + camera * .47) / 79 + 1; i++) {
        const x = i * 79, y = -120 - (i * 113 + district * 43) % 92;
        if (x < camera * .47 - 85) continue;
        c.fillStyle = ridge; c.fillRect(x, y, 80, -y);
        if (i % 3) fold(ridge, x, y, x + 39, y - 42, x + 80, y);
        else {
            c.fillRect(x + 9, y - 78, 14, 80); c.fillRect(x + 6, y - 80, 20, 7);
            c.fillRect(x + 37, y - 48, 9, 50);
        }
        c.fillStyle = "#fff8e78a";
        for (let j = 0; j < 6; j++) c.fillRect(x + 11 + j % 3 * 21, y + 10 + Math.floor(j / 3) * 22, 11, 14);
    }
    c.restore();
    c.save(); c.translate(-(camera * .74 % 160), 0);
    c.fillStyle = "#658f85"; c.fillRect(0, -80, width + 160, 80);
    for (let x = 0; x < width + 160; x += 160) {
        disc(x + 80, -2, 60, "#9bc3af");
        c.fillStyle = "#658f85"; c.fillRect(x, -100, 4, 20); c.fillRect(x + 80, -100, 4, 20);
        c.fillRect(x, -100, 160, 4);
        disc(x, -15, 38, "#497a71"); disc(x + 33, -10, 23, "#497a71");
    }
    c.restore();
    c.translate(-camera, 0);
    c.fillStyle = "#edcf9b"; c.fillRect(0, 0, width + camera, height);
    c.fillStyle = ink; c.fillRect(0, 0, width + camera, 5);
    c.fillStyle = paper; c.fillRect(0, 5, width + camera, 5);
    c.fillStyle = "#263d38a0"; c.font = "bold 11px monospace";
    for (let x = 0; x < width + camera; x += 24) {
        c.fillRect(x, 10, 2, x % 120 ? 6 : 14);
        if (!(x % 120)) c.fillText(x / 10 + " m", x + 5, 26);
    }
    c.restore();
}
