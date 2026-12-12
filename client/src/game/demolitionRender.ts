import { facade } from "./paperCraft";
/** Paper/ink presentation only; positions and awarded target states come from the game. */
export type DemolitionPieceAppearance = {
  body: { position: { x: number; y: number }; angle: number };
  w: number;
  h: number;
  color: string;
  kind: "brick" | "tank" | "plank";
  target: boolean;
  hit: boolean;
  label: string | undefined;
  shop?: string;
  floor?: number;
  toughness?: number;
  toughnessMax?: number;
};
export type DemolitionView = { scale: number; cameraX: number; worldOriginY: number };
const INK = "#263d38";
const PAPER = "#fff8e7";
export const TARGET_BADGE_RADIUS = 15; // CSS pixels, independent of world scale and device-pixel ratio.
export const TARGET_BADGE_GAP = 5;
export const TARGET_BADGE_STROKE_WIDTH = 2.5;
const PIECE_STROKE_WIDTH = 2.5;

/** Repeated cut-paper facades stay attached to the individual falling floors. */
function shopFront(ctx: CanvasRenderingContext2D, p: DemolitionPieceAppearance) {
  const hotel = p.shop === "HOTEL" || p.shop === "BRIDGE CLUB";
  const cafe = p.shop === "BAKERY" || p.shop === "SOGGY CAFE";
  const accent = hotel ? "#346a79" : cafe ? "#ca5035" : "#27695e";
  const row = p.floor ?? 0;
  const noodles = p.shop === "NOODLES";
  const columnCount = hotel ? (row % 2 ? 4 : 3) : cafe ? 3 : 4;
  const span = 120 / columnCount;
  const height = p.label ? 21 : 32;
  ctx.fillStyle = "#263d3829"; ctx.fillRect(58, -29, 10, 58);
  ctx.fillStyle = PAPER; ctx.fillRect(-67, -28, 4, 56);
  if (row === 0 && !p.label) {
    // Each business has its own shopfront, drawn inside the moving rigid body.
    ctx.fillStyle = INK;
    ctx.fillRect(-61, -18, 122, 44);
    ctx.fillStyle = "#365d5a";
    ctx.fillRect(-58, -16, 116, 38);
    if (cafe) {
      ctx.fillStyle = "#ffdb83"; ctx.fillRect(-58, -12, 78, 30);
      for (const x of [-44,-20,4]) {
        ctx.beginPath(); ctx.ellipse(x, 9, 11, 7, -.24, 0, Math.PI*2);
        ctx.fillStyle = "#b85d2f"; ctx.fill();
        ctx.strokeStyle = PAPER; ctx.lineWidth = 2;
        ctx.beginPath();
        for (const k of [-4,2]) { ctx.moveTo(x+k,6); ctx.lineTo(x+k+2,10); }
        ctx.stroke();
      }
      ctx.fillStyle = INK; ctx.fillRect(20,-16,5,40);
      ctx.fillStyle = PAPER; ctx.fillRect(31,-8,20,15);
      ctx.fillStyle = "#ffca3a"; ctx.fillRect(30,12,5,4);
    } else if (hotel) {
      for (const x of [-56,32]) {
        ctx.fillStyle = "#ffcc65"; ctx.fillRect(x,-12,24,30);
        ctx.fillStyle = accent; ctx.fillRect(x+10,-12,4,30);
      }
      for (const x of [-23,2]) {
        ctx.fillStyle = "#b3ded6"; ctx.fillRect(x,-10,21,31);
        ctx.fillStyle = PAPER; ctx.fillRect(x+3,-6,4,18);
      }
    } else {
      for (const x of [-45,-15,15,45]) {
        ctx.fillStyle = "#ffca3a"; ctx.fillRect(x-3,-17,6,34);
        ctx.fillStyle = noodles ? "#f25b3e" : "#d1eee4";
        ctx.beginPath();ctx.ellipse(x,0,11,14,0,0,2*Math.PI);ctx.fill();
        ctx.fillStyle = PAPER; ctx.fillRect(x-6,-6,3,10);
      }
    }
  } else for (let i = 0; i < columnCount; i++) {
    const x = -60 + i * span + 4;
    ctx.fillStyle = INK; ctx.fillRect(x - 2, -17, span - 4, height + 4);
    ctx.fillStyle = (i + (p.floor ?? 0)) % 3 === 0 ? "#ffda82" : PAPER;
    ctx.fillRect(x, -15, span - 8, height);
    ctx.fillStyle = "#387c80"; ctx.fillRect(x, -15, span - 8, 6);
    ctx.fillStyle = INK; ctx.fillRect(x, -10, span - 8, 2);
    if (cafe && !p.label) {
      // Scalloped valances, independent of the lettering and floor angle.
      for (let scallop = 0; scallop < 4; scallop++) {
        ctx.fillStyle = scallop % 2 ? PAPER : accent;
        ctx.beginPath(); ctx.arc(x + 4 + 8 * scallop, -9, 4, 0, Math.PI); ctx.fill();
      }
    } else if (noodles && !p.label) {
      ctx.fillStyle = accent;
      ctx.fillRect(x + 3, -8, 2, 24); ctx.fillRect(x + span - 13, -8, 2, 24);
      ctx.fillRect(x, 3, span - 8, 2);
    } else if (hotel && !p.label && row % 2) {
      ctx.fillStyle = i % 2 ? "#d78966" : "#74a4a3";
      ctx.beginPath(); ctx.moveTo(x,-9); ctx.lineTo(x+9,-9);
      ctx.lineTo(x+3,6); ctx.lineTo(x+6,16); ctx.lineTo(x,16); ctx.fill();
    }
    ctx.fillStyle = INK;
    if (cafe) ctx.fillRect(x + span / 2 - 5, -15, 2, height);
    if (!p.label) ctx.fillRect(x - 4, 19, span, 3);
    if (hotel && !p.label && row % 2 === 0) {
      ctx.fillStyle = accent;
      ctx.fillRect(x - 4, 7, span, 3);
      for (let j=1;j<5;j++) ctx.fillRect(x - 4 + j*span/5, 10, 2, 9);
    }
    if (!p.label && (row + i) % 4 === 1) {
      ctx.fillStyle = "#3b7558";
      for (let j=0;j<3;j++) {
        ctx.beginPath();ctx.arc(x+3+5*j,13-j%2*3,4,0,Math.PI*2);ctx.fill();
      }
      ctx.fillStyle = "#ba4f37";ctx.fillRect(x,14,16,6);
    }
  }
  ctx.fillStyle = accent;
  ctx.fillRect(-69, -28, 138, 8);
  if (!hotel && (row === 0 || p.label)) {
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = PAPER; ctx.fillRect(-65 + i * 19, -28, 9, row ? 8 : 15);
      if (!row) {
        ctx.fillStyle = accent; ctx.fillRect(-56 + i * 19, -28, 10, 15);
      }
    }
  }
  if (p.label) {
    ctx.fillStyle = INK; ctx.fillRect(-63, 9, 126, 19);
    ctx.fillStyle = PAPER; ctx.font = "bold 14px Arial"; ctx.textAlign = "center";
    ctx.fillText(p.label, 0, 24);
    ctx.fillStyle = "#ffc650"; ctx.fillRect(-59, 16, 5, 5); ctx.fillRect(54, 16, 5, 5);
  }
}

export const drawDemolitionPiece = (ctx: CanvasRenderingContext2D, piece: DemolitionPieceAppearance): void => {
  ctx.save();
  try {
    ctx.translate(piece.body.position.x, piece.body.position.y);
    ctx.rotate(piece.body.angle);
    ctx.fillStyle = piece.hit ? "#f0c34b" : piece.color;
    ctx.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h);
    ctx.fillStyle = "#fff8e74d";
    ctx.fillRect(-piece.w / 2 + 3, -piece.h / 2 + 3, Math.max(0, piece.w - 6), Math.min(4, Math.max(0, piece.h - 6)));
    ctx.fillStyle = "#263d381f";
    ctx.fillRect(-piece.w / 2 + 3, piece.h / 2 - 6, Math.max(0, piece.w - 6), 3);
    ctx.strokeStyle = INK;
    ctx.lineWidth = PIECE_STROKE_WIDTH;
    ctx.strokeRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h);
    if (piece.kind === "tank") {
      ctx.fillStyle = "#237f8780";
      ctx.fillRect(-piece.w / 2 + 5, 0, piece.w - 10, piece.h / 2 - 5);
      ctx.strokeStyle = "#237f87"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-piece.w / 2 + 6, 0); ctx.lineTo(piece.w / 2 - 6, 0); ctx.stroke();
      ctx.fillStyle = "#fff8e780";
      ctx.fillRect(-piece.w / 2 + 10, 10, 22, 3);
      ctx.fillRect(-piece.w / 2 + 10, 18, 12, 2);
    } else if (piece.kind === "plank" || (piece.color === "#d75c46" && piece.w <= 30)) {
      ctx.strokeStyle = "#263d3855"; ctx.lineWidth = 1;
      ctx.beginPath();
      if (piece.kind === "plank") {
        for (let i = -1; i <= 1; i++) {
          ctx.moveTo(-piece.w / 2 + 6, i * piece.h * .15);
          ctx.lineTo(piece.w / 2 - 6, i * piece.h * .15);
        }
      } else {
        ctx.strokeStyle = "#ffe3ab";
        ctx.lineWidth = 4;
        for (let i = 0; i < 4; i++) {
          const y = -piece.h / 2 + 10 + i * (piece.h - 20) / 3;
          ctx.moveTo(-piece.w / 2 + 5, y + 3); ctx.lineTo(piece.w / 2 - 5, y - 3);
        }
      }
      ctx.stroke();
    } else if (piece.shop) {
      shopFront(ctx, piece);
      facade(ctx, piece);
    } else if (piece.w > 80) {
      for (let i = -1; i <= 1; i++) {
        ctx.fillStyle = PAPER;
        ctx.fillRect(i * 35 - 9, -10, 18, 22);
        ctx.strokeRect(i * 35 - 9, -10, 18, 22);
      }
    }
    if ((piece.toughnessMax ?? 0) > 0 && (piece.toughness ?? 0) > 0) {
      ctx.fillStyle = INK;
      ctx.fillRect(-piece.w / 2 + 3, -piece.h / 2 + 3, Math.max(0, piece.w - 6), 5);
      ctx.fillStyle = "#b98ac6";
      const ratio = Math.max(0, Math.min(1, piece.toughness! / piece.toughnessMax!));
      ctx.fillRect(-piece.w / 2 + 4, -piece.h / 2 + 4, Math.max(0, piece.w - 8) * ratio, 3);
    }
    if (piece.label && !piece.shop) {
      ctx.fillStyle = INK; ctx.font = "bold 10px Arial"; ctx.textAlign = "center";
      ctx.fillText(piece.label, 0, 23);
    }
  } finally { ctx.restore(); }
};

export const resolveDemolitionTargetBadge = (piece: DemolitionPieceAppearance, view: DemolitionView) => {
  if (!piece.target) return null;
  // Expand local rectangle corners by the mitered ink stroke before rotating.
  const halfHeight = Math.abs(Math.sin(piece.body.angle)) * (piece.w + PIECE_STROKE_WIDTH) / 2
    + Math.abs(Math.cos(piece.body.angle)) * (piece.h + PIECE_STROKE_WIDTH) / 2;
  const bodyTop = (piece.body.position.y - halfHeight) * view.scale + view.worldOriginY;
  return {
    x: (piece.body.position.x - view.cameraX) * view.scale,
    y: bodyTop - TARGET_BADGE_GAP - TARGET_BADGE_RADIUS - TARGET_BADGE_STROKE_WIDTH / 2,
    radius: TARGET_BADGE_RADIUS,
    glyph: piece.hit ? "✓" : "★",
    fill: piece.hit ? PAPER : "#d75c46",
    glyphColor: piece.hit ? INK : PAPER,
  };
};

/** Call in the CSS-coordinate overlay after the complete world layer has been restored. */
export const drawDemolitionTargetBadge = (ctx: CanvasRenderingContext2D, piece: DemolitionPieceAppearance, view: DemolitionView): void => {
  const badge = resolveDemolitionTargetBadge(piece, view);
  if (!badge) return;
  ctx.save();
  try {
    ctx.fillStyle = INK; ctx.strokeStyle = INK; ctx.lineWidth = TARGET_BADGE_STROKE_WIDTH;
    ctx.beginPath();
    for (let n=0;n<24;n++){
      const theta=n*Math.PI/12, radius=badge.radius+(n%2?1:5);
      ctx.lineTo(badge.x+Math.cos(theta)*radius,badge.y+Math.sin(theta)*radius);
    }
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = badge.fill; ctx.strokeStyle = "#ffde71";
    ctx.beginPath(); ctx.arc(badge.x, badge.y, badge.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = badge.glyphColor; ctx.font = "bold 17px Arial";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(badge.glyph, badge.x, badge.y);
  } finally { ctx.restore(); }
};
