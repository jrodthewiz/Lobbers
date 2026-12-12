// Scenic sheets scroll independently of the street and its Matter bodies.
const cream = "#fff5d9", dark = "#163d49";
let stock: HTMLCanvasElement | undefined;
function grain() {
    if (stock) return stock;
    stock = document.createElement("canvas");
    stock.width = stock.height = 192;
    const g = stock.getContext("2d")!;
    const pixels = g.createImageData(192,192);
    let seed = 331;
    for (let p=0; p<pixels.data.length; p+=4) {
        seed = (Math.imul(seed,1664525)+1013904223)>>>0;
        pixels.data[p] = pixels.data[p+1] = pixels.data[p+2] = seed & 1 ? 255 : 9;
        pixels.data[p+3] = seed >>> 28;
    }
    g.putImageData(pixels,0,0);
    g.fillStyle = "#fff9df30";
    for (let i=0;i<48;i++) g.fillRect((i*107)%192,(i*i*71)%192,i%6+2,1);
    return stock;
}

export function paperCity(c: CanvasRenderingContext2D, ground: number, camera: number, width: number, height: number, district: number, time = 0) {
    c.save();
    c.translate(camera,ground);
    const portrait = height > width * 1.35;
    const blue = district===1, dusk = district===2;
    const sky = c.createLinearGradient(0,-height*.77,0,-100);
    sky.addColorStop(0, dusk ? "#b57193" : blue ? "#4088bd" : "#36adc4");
    sky.addColorStop(.57, dusk ? "#ffad85" : blue ? "#91d2e2" : "#a3e4dc");
    sky.addColorStop(1, dusk ? "#ffde96" : "#fff0ba");
    const box = (color: string,x:number,y:number,w:number,h:number) => { c.fillStyle=color; c.fillRect(x,y,w,h); };
    const poly = (color:string,...p:number[]) => {
        c.beginPath();c.moveTo(p[0]!,p[1]!);
        for(let k=2;k<p.length;k+=2)c.lineTo(p[k]!,p[k+1]!);
        c.closePath(); c.fillStyle=color; c.fill();
    };
    const dot = (color:string,x:number,y:number,r:number) => {c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();};
    const pen = (color:string,w:number) => { c.strokeStyle=color;c.lineWidth=w;c.stroke(); };
    c.fillStyle=sky; c.fillRect(0,-height,width,height);
    c.lineCap="round"; c.lineJoin="round";
    const sunX=width*(portrait ? .24 : .26)-camera*.03, sunY=-height*(portrait ? .38 : .535);
    c.save();c.translate(sunX,sunY);
    for(let i=0;i<24;i++) {
        c.rotate(Math.PI/12);
        poly("#fff4c721", -8,-72, -31,-320, 18,-320, 8,-72);
        box("#ffe598", -2,-119-i%2*13,4,22+i%2*13);
    }
    dot("#36708030",5,9,88);dot(cream,0,0,88);dot("#ffbe32",0,0,82);
    c.beginPath();c.arc(0,-4,78,Math.PI,Math.PI*2);c.fillStyle="#ffdb54";c.fill();
    for(const x of [-25,25]){
        dot("#f68b41",x*1.6,15,11);
        c.beginPath();c.arc(x,0,8,Math.PI,Math.PI*2);pen(dark,5);
    }
    c.beginPath();c.arc(0,5,18,.2,Math.PI-.2);pen(dark,4);
    c.restore();

    // Scissors-cut clouds with a darker folded lip.
    const cloud = (x:number,y:number,size:number) => {
        c.save();c.translate(x,y);c.scale(size,size);
        for (const col of ["#35738138","#f1d9ad",cream]) {
            c.beginPath(); c.moveTo(-122,13); c.lineTo(-115,-4);
            c.quadraticCurveTo(-100,-21,-77,-18); c.bezierCurveTo(-59,-65,-25,-51,-17,-41);
            c.bezierCurveTo(10,-98,72,-56,70,-18); c.quadraticCurveTo(110,-25,118,11);
            c.lineTo(45,12); c.lineTo(41,19); c.lineTo(-89,21); c.lineTo(-94,14);c.closePath();
            c.fillStyle=col;c.fill(); c.translate(-4,-5);
        }
        box(cream,46,29,75,5);box(cream,-145,23,44,5);c.restore();
    };
    for(let i=0;i<width/330+2;i++) cloud(i*335+72-camera*.12+Math.sin(time*.00017+i)*17,
        -height*(portrait ? .65:1)*[.39,.42,.7,.53,.68][i%5]!,[.86,.58,.74,1,.67][i%5]!);

    // The air-mail packet flies a stitched route above the district.
    c.save();
    c.translate(width*(portrait ? .75:.67)-camera*.075, -height*(portrait ? .45:.615)+Math.sin(time*.001)*7);
    c.scale(portrait ? .69:1,portrait ? .69:1); c.rotate(-.09);
    c.beginPath();c.moveTo(-286,56);c.bezierCurveTo(-172,104,-201,-28,-244,10);
    c.bezierCurveTo(-273,47,-188,68,-118,16);c.setLineDash([8,8]);pen("#266071a1",2.1);c.setLineDash([]);
    poly(cream,-66,-17,-129,-49,-115,0,-124,36,-61,11);pen(dark,3);
    poly("#e55339",-102,-32,-128,-47,-123,-28,-96,-16);
    poly("#ffd562",-54,25,-39,60,28,60,46,24);pen(dark,3);
    for(let j=0;j<4;j++)box(dark,-32+j*15,43,10,10);
    c.beginPath();c.ellipse(0,0,103,43,0,0,Math.PI*2);c.fillStyle="#d94734";c.fill();pen(dark,3);
    c.save();c.clip();
    c.beginPath();c.ellipse(0,-15,101,42,0,0,Math.PI*2);c.fillStyle="#ff7146";c.fill();
    for (const x of [-72,49]) poly(cream,x+5,-47,x+32,-47,x+15,-11,x+17,17,x+36,49,x+8,49,x-4,15,x-4,-11);
    box("#ffca79",-29,-34,39,4);box("#ffca79",-42,-34,8,4);
    c.restore();
    c.fillStyle=cream;c.textAlign="center";c.font="italic bold 25px Impact, sans-serif";
    c.fillText("AIR MAIL",-2,10);
    c.restore();

    const far=dusk?"#cf8981":blue?"#83b8c9":"#83c9b8";
    const mid=dusk?"#ac6677":blue?"#588eae":"#4f9d9c";
    const near=dusk?"#844862":blue?"#356e94":"#30747c";
    c.save(); c.translate(-camera*.2,0);
    for(let i=0;i<width/210+5;i++){
        const x=220*i, y=-258-(i*157+district*61)%162;
        poly("#fff2cb",x-310,0,x-114,y*.68,x-88,y*.69,x,y-7,x+330,0);
        poly(far,x-308,0,x-111,y*.68,x-82,y*.68,x,y,x+326,0);
        poly("#244f6729",x-57,0,x-18,y*.67,x-48,y*.71,x,y,x+326,0);
        poly(cream,x-75,y*.72,x,y,x+76,y*.77,x+33,y*.81,x+17,y*.74,x-12,y*.85,x-27,y*.8,x-45,y*.83);
    }
    c.restore();
    c.save();c.translate(-camera*.31,0);
    c.translate(portrait ? 382 : blue ? 345 : 495,-180);
    if (dusk) {
        c.save();c.translate(0,-102);
        for(const a of [-1,1])poly(near,-8,0,8,0,a*81+10,164,a*81-10,164);
        c.beginPath();c.arc(0,0,131,0,2*Math.PI);pen(cream,11);pen(mid,6);
        c.beginPath();c.arc(0,0,109,0,2*Math.PI);pen(mid,3);
        for(let i=0;i<12;i++) {
            const a=i*Math.PI/6+time*.00007, x=Math.cos(a)*131, y=Math.sin(a)*131;
            c.beginPath();c.moveTo(0,0);c.lineTo(x,y);pen(mid,3);
            box(near,x-16,y,32,31);box(cream,x-12,y+4,24,9);box(i%2?"#f49a45":"#dc5650",x-17,y+17,34,13);
        }
        dot(cream,0,0,23);dot("#e96244",0,0,17);c.restore();
    } else if (blue) {
        poly(cream,-58,100,-22,-211,22,-211,58,100);
        for(let i=0;i<3;i++){ const y=-178+84*i,w=25+10*i;
            poly("#d46855",-w,y+12,w,y-9,w+5,y+30,-w-5,y+54);
            box(near,-7,y+9,14,20);
        }
        poly("#1a577d44",9,-208,22,-208,58,100,17,100);
        box(near,-40,-209,80,13);box(near,-29,-257,58,48);box("#ffcf62",-22,-248,44,33);
        box(cream,-4,-249,6,36);poly("#d65d49",-42,-257,0,-293,42,-257);box(near,-2,-308,4,22);
    } else {
        // Folded civic clock with a copper roof and a tiny pennant.
        box(near,-46,-155,98,267);box("#f6cf93",-42,-150,71,262);
        box("#da9361",29,-150,19,254);
        for (let i=0;i<3;i++){box(mid,-35+i*22,-63,12,115);box(cream,-34+i*22,-61,4,96);}
        box(near,-54,-168,112,18);box(cream,-51,-162,104,6);
        poly(near,-54,-168,-22,-215,-7,-257,6,-257,25,-215,58,-168);
        poly("#4a9b92",-45,-171,-17,-210,-4,-247,-9,-171);
        box(near,-2,-304,4,54);poly("#ef6043",1,-303,53,-294,32,-282,46,-271,1,-272);
        dot(near,-6,-110,34);dot(cream,-6,-110,29);
        c.save();c.translate(-6,-110);
        for(let i=0;i<12;i++){c.rotate(Math.PI/6);box(near,-1,-26,2,4);}
        c.beginPath();c.moveTo(-15,-9);c.lineTo(0,0);c.lineTo(7,-18);pen(near,4);c.restore();
    }
    c.restore();

    c.save();c.translate(-camera*.48,0);
    for(let i=Math.floor(camera*.48/82);i<(width+camera*.48)/82+1;i++){
        const x=i*82-22,y=-128-((i*131+district*41)%83);
        const wall=i%3 ? mid:far;
        box(wall,x,y,83,-y);
        box("#163d4929",x+57,y,26,-y);
        if(i%4===2) {
            box(wall,x+13,y-50,20,54);box(wall,x+9,y-52,28,8);
            box(wall,x+48,y-28,13,30);
        } else {
            poly(near,x-5,y,x+33,y-37,x+57,y-37,x+88,y);
            poly(mid,x,y,x+33,y-33,x+60,y);
            dot("#fff2c2",x+32,y-12,6);
        }
        for(let row=0;row<3;row++)for(let col=0;col<3;col++){
            box((i+row*2+col)%5===0?"#ffdf9b":"#fffae45c",x+8+col*17,y+10+row*27,10,16);
        }
    }
    c.restore();
    // A hand-cut rail viaduct behind the tree line.
    c.save();c.translate(-(camera*.71%168),0);
    box(near,0,-114,width+168,114);
    for(let x=0;x<width+168;x+=168) {
        c.beginPath();c.arc(x+84,-12,68,Math.PI,Math.PI*2);c.lineTo(x+152,0);c.lineTo(x+16,0);c.closePath();
        c.fillStyle=mid;c.fill();pen("#1d485961",9);
        box("#ffeaba",x,-113,168,5);
        for(let j=0;j<4;j++)box(near,x+j*42,-137,4,26);
        box(near,x,-137,168,4);
    }
    c.restore();
    const foliage = dusk ? "#873f53" : "#22636a";
    c.save();c.translate(-(camera*.84%430),0);
    for(let x=-20;x<width+480;x+=430) {
        for(const off of [0,82,362]){
            const y=off===0?-135:off===82?-79:-99;
            box(near,x+off-5,y,11,-y);
            dot("#234b5544",x+off+6,y+4,45);dot(foliage,x+off,y,44);
            dot(mid,x+off-5,y-10,36);dot("#ffffff27",x+off-16,y-21,19);
            box(near,x+off-3,y-17,6,67);
            poly(near,x+off,y+17,x+off+24,y-8,x+off+2,y+26);
        }
        for(let k=0;k<8;k++)dot(foliage,x+k*54,-5,34+((k*13)%26));
        for(let k=0;k<17;k++)dot("#ffffff20",x+k*25,-13-(k*53)%14,7);
    }
    c.restore();
    c.translate(-camera,0);
    box("#d7a462",camera,0,width,height);box(dark,camera,0,width,8);
    box("#fff2c9",camera,6,width,17);box("#a76b39",camera,23,width,8);
    box("#edc68f",camera,31,width,height-31);
    for(let x=Math.floor(camera/20)*20;x<camera+width;x+=20){
        box("#4b412d91",x,6,2,x%100===0?15:8);
        poly("#d59453",x,24,x+6,24,x+12,30,x+7,30);
    }
    c.translate(camera,0);
    const texture=c.createPattern(grain(),"repeat");
    if(texture){c.fillStyle=texture;c.fillRect(0,-height,width,height*2);}
    c.restore();
}

