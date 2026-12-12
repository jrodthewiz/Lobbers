import type { DemolitionPieceAppearance } from "./demolitionRender";

const ink = "#182f3c", paper = "#fff5d8", gold = "#ffc73d";
type Ctx = CanvasRenderingContext2D;

function shape(c:Ctx, fill:string, edge:number, ...p:number[]) {
    c.beginPath(); c.moveTo(p[0]!,p[1]!);
    for (let i=2;i<p.length;i+=2) c.lineTo(p[i]!,p[i+1]!);
    c.closePath(); c.fillStyle=fill; c.fill();
    if (edge) {c.lineWidth=edge;c.strokeStyle=ink;c.stroke();}
}
function disc(c:Ctx,x:number,y:number,r:number,col:string,stroke=0) {
    c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fillStyle=col;c.fill();
    if(stroke){c.strokeStyle=ink;c.lineWidth=stroke;c.stroke();}
}

// All folds belong to a single rigid body so no shadow hangs in midair.
export function foldedEdge(c:Ctx,p:DemolitionPieceAppearance) {
    const x=p.w/2,y=p.h/2,dx=Math.min(20,p.w*.28),dy=-dx*.54;
    c.save(); c.translate(p.body.position.x,p.body.position.y);c.rotate(p.body.angle);c.lineJoin="round";
    c.fillStyle="#172e4044";c.fillRect(-x+7,-y+7,p.w,p.h);
    shape(c,"#ffe7ad",2,-x,-y,-x+dx,-y+dy,x+dx,-y+dy,x,-y);
    shape(c,p.shop?"#984934":p.kind==="tank"?"#165f83":"#86372c",2,x,-y,x+dx,-y+dy,x+dx,y+dy,x,y);
    shape(c,"#ffdb9245",0,x,-y,x+dx,-y+dy,x,y);
    for(let j=-y+7;j<y-3;j+=9) shape(c,"#f5b87b88",0,x+2,j,x+dx-2,j+dy,x+dx-2,j+dy+2,x+2,j+2);
    if(p.shop) for(const j of [-12,11])shape(c,ink,0,x+5,j,x+15,j-5,x+15,j+7,x+5,j+12);
    c.restore();
}

export function facade(c:Ctx,p:DemolitionPieceAppearance) {
    const cafe = p.shop==="BAKERY" || p.shop==="SOGGY CAFE";
    const hotel = p.shop==="HOTEL" || p.shop==="BRIDGE CLUB";
    const noodles = p.shop==="NOODLES";
    const accent = cafe?"#ed5035":hotel?"#176885":noodles?"#bf372c":"#267b70";
    const row=p.floor??0;
    c.lineJoin="round";
    if (row===0) {
        // Folded, scalloped awning and its cast shadow.
        c.fillStyle="#192f3c55";c.fillRect(-67,-18,137,17);
        for(let j=0;j<10;j++){
            const x=-69+j*13.8, col=j%2?paper:accent;
            shape(c,col,.85,x,-28,x+14,-28,x+9,-14,x-5,-14);
            c.beginPath();c.arc(x+2,-14,7,0,Math.PI);c.fillStyle=col;c.fill();c.stroke();
        }
        return;
    }
    if(p.label) {
        // The shop title is a raised sign, with a separate silhouette per business.
        c.fillStyle="#132e3e66";c.fillRect(-72,-6,150,40);
        shape(c,accent,3,-78,-13,72,-18,77,20,-74,25);
        shape(c,ink,0,-71,-9,67,-13,71,16,-69,20);
        for (let i=0;i<9;i++) disc(c,-60+i*15,-9-i*.45,1.65,gold);
        c.fillStyle=paper;c.font="24px Impact, 'Arial Black', sans-serif";c.textAlign="center";
        c.save();c.rotate(-.036);c.fillText(p.label,0,13,123);c.restore();
        if(cafe) {
            c.save();c.translate(-46,-32);c.rotate(-.32);
            c.beginPath();c.ellipse(0,0,36,16,0,0,Math.PI*2);c.fillStyle="#e9872d";c.fill();c.lineWidth=3;c.strokeStyle=ink;c.stroke();
            for(const x of [-18,-3,12])shape(c,"#ffdf82",0,x,-12,x+8,-10,x+12,5,x+5,2);
            c.restore();
        } else if(hotel) {
            for(const x of [-58,49]){
                shape(c,"#138593",2,x-13,-24,x,-63,x+13,-24);
                disc(c,x,-63,4,gold,1.5);
                c.fillStyle=gold;c.fillRect(x-4,-37,8,14);
            }
            c.fillStyle=paper;c.fillRect(-35,-28,68,6);
        } else if(noodles) {
            c.save();c.translate(49,-36);
            for(const x of [2,12])shape(c,gold,1.5,x,4,x+16,-34,x+19,-33,x+5,5);
            shape(c,"#fc6d3f",2,-26,-5,24,-5,14,12,6,17,-9,17,-17,12);
            c.fillStyle=paper;c.fillRect(-21,-3,42,5);c.restore();
        } else {
            shape(c,accent,2,-70,-30,-46,-54,-22,-30);
            disc(c,-46,-38,6,paper,2);
        }
    } else {
        const trim=row%2?accent:"#f69a38";
        c.fillStyle=trim; c.fillRect(-67,-29,134,7);
        c.fillStyle="#fff6df";c.fillRect(-67,-21,134,3);
        if (!hotel && row%2===1) {
            c.fillStyle=ink; c.fillRect(-71,18,140,5);
            for(const x of [-49,35]) {
                shape(c,"#ac4b36",1,x-14,12,x+15,12,x+12,23,x-10,23);
                for(let i=-1;i<2;i++){disc(c,x+8*i,8+3*Math.abs(i),6,"#377454");disc(c,x+8*i,5+3*Math.abs(i),3,i===0?paper:gold);}
            }
        }
        if(hotel && row===2){
            shape(c,"#ffb547",2,-75,16,70,16,65,25,-70,25);
            c.fillStyle=ink;c.fillRect(-73,0,143,3);
            for(let i=-70;i<71;i+=14)c.fillRect(i,0,2,17);
        }
    }
}

export function tornFace(c:Ctx,p:DemolitionPieceAppearance) {
    const x=p.w*.5,y=p.h*.5;
    c.save();c.translate(p.body.position.x,p.body.position.y);c.rotate(p.body.angle);
    shape(c,paper,2,-x,-y,-x+Math.min(23,x),-y,-x+Math.min(15,x),-y+13,-x,-y+18);
    c.lineJoin="round";c.beginPath();c.moveTo(-x*.6,-y);c.lineTo(-x*.08,-y*.3);c.lineTo(-x*.4,0);
    c.lineTo(x*.18,y*.35);c.lineTo(0,y*.54);c.lineTo(x*.58,y);
    c.strokeStyle=ink;c.lineWidth=5;c.stroke();c.strokeStyle=paper;c.lineWidth=2.4;c.stroke();c.restore();
}

export function buggyCab(c:Ctx,coral:boolean,charge:number,travel:number,boost:boolean) {
    c.lineJoin="round";
    const paint=coral?"#e45037":"#00a1a1";
    shape(c,ink,3,-91,2,-85,-26,-44,-31,-30,-61,17,-61,46,-33,76,-28,89,2);
    shape(c,paint,2,-87,-7,-81,-24,-38,-29,-26,-56,13,-56,43,-29,75,-24,82,-7);
    shape(c,paper,3,-32,-28,-23,-52,10,-52,31,-28);
    shape(c,"#9cdbd6",0,-20,-50,-8,-50,-20,-29,-29,-29);
    // Two big windscreen eyes squint at full charge.
    for(const x of [-8,8]){
        disc(c,x,-39,5,ink);disc(c,x+1,-41,1.6,paper);
        if(charge>.72)shape(c,paint,1,x-7,-48,x+6,-48,x+6,-39);
    }
    c.fillStyle=gold;c.fillRect(-83,-6,168,8);
    c.fillStyle=paper;c.fillRect(58,-22,15,10);c.fillRect(-83,-18,12,7);
    c.fillStyle=ink;for(let x=-59;x<-26;x+=8)c.fillRect(x,-22,4,10);
    const flutter=Math.sin(travel*.05)*5;
    c.fillRect(-66,-93,4,68);
    shape(c,coral?gold:"#ff5137",3,-64,-94,-116,-89+flutter,-102,-76+flutter,-115,-61+flutter,-64,-65);
    disc(c,-83,-79,6,paper);
    if(boost){
        shape(c,"#ff6232",3,-90,-22,-128,-32,-122,-20,-161,-14,-115,-3,-89,-7);
        shape(c,gold,0,-90,-17,-132,-13,-91,-8);
    }
}
