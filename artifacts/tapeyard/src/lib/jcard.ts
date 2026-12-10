/**
 * J-card renderer. Draws a folded cassette insert (front panel, spine, flap)
 * onto a canvas in a handwritten style. Same function drives the on-screen
 * preview and the PNG download, so what you see is what you save.
 */
export interface JCardData {
  title: string;
  presetName: string;
  era: string;
  notes: string;
  tape: string;
  nr: string;
  seed: number;
}

export const JCARD_W = 1000;
export const JCARD_H = 1100;

function hashColor(s: string): string {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
  const palette = ['#d9542a', '#3f8f86', '#d9a23a', '#a2402f', '#5a6fa3'];
  return palette[Math.abs(h) % palette.length];
}

export async function drawJCard(canvas: HTMLCanvasElement, d: JCardData) {
  try {
    await Promise.all([document.fonts.load('400 64px "Nothing You Could Do"'), document.fonts.load('400 20px "Space Mono"')]);
  } catch {
    /* fall back silently */
  }
  canvas.width = JCARD_W;
  canvas.height = JCARD_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const accent = hashColor(d.presetName + d.era);
  const frontH = 680;
  const spineH = 130;

  // Paper
  ctx.fillStyle = '#efe3c8';
  ctx.fillRect(0, 0, JCARD_W, JCARD_H);
  // Foxing / age spots, deterministic from seed
  let r = d.seed || 1;
  const rand = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(150,105,50,${0.02 + rand() * 0.05})`;
    ctx.beginPath();
    ctx.arc(rand() * JCARD_W, rand() * JCARD_H, 4 + rand() * 30, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ruled lines on front
  ctx.strokeStyle = 'rgba(80,120,160,0.28)';
  ctx.lineWidth = 2;
  for (let y = 250; y < frontH - 30; y += 52) {
    ctx.beginPath();
    ctx.moveTo(60, y);
    ctx.lineTo(JCARD_W - 60, y);
    ctx.stroke();
  }
  // Color band
  ctx.fillStyle = accent;
  ctx.fillRect(0, 130, JCARD_W, 22);
  ctx.fillStyle = '#2a1d15';
  ctx.fillRect(0, 160, JCARD_W, 6);

  // Header type
  ctx.fillStyle = '#2a1d15';
  ctx.font = '700 26px "Space Mono", monospace';
  ctx.fillText('C-60   ' + d.tape.toUpperCase(), 60, 80);
  ctx.textAlign = 'right';
  ctx.fillText(d.nr.toUpperCase(), JCARD_W - 60, 80);
  ctx.textAlign = 'left';

  // Handwritten title
  const ink = '#26335a';
  ctx.fillStyle = ink;
  ctx.save();
  ctx.translate(70, 240);
  ctx.rotate(-0.025);
  ctx.font = '400 76px "Nothing You Could Do", cursive';
  let title = d.title || 'untitled';
  while (ctx.measureText(title).width > JCARD_W - 160 && title.length > 4) title = title.slice(0, -2);
  ctx.fillText(title, 0, 0);
  ctx.restore();

  ctx.font = '400 44px "Nothing You Could Do", cursive';
  ctx.fillText(d.presetName, 80, 352);
  ctx.fillStyle = accent;
  ctx.fillText(d.era, 80, 404);

  ctx.fillStyle = ink;
  ctx.font = '400 34px "Nothing You Could Do", cursive';
  const lines = (d.notes || '').split('\n').slice(0, 4);
  lines.forEach((ln, i) => ctx.fillText(ln.slice(0, 48), 80, 456 + i * 52));

  // Spine
  ctx.strokeStyle = 'rgba(42,29,21,0.35)';
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(0, frontH);
  ctx.lineTo(JCARD_W, frontH);
  ctx.moveTo(0, frontH + spineH);
  ctx.lineTo(JCARD_W, frontH + spineH);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = ink;
  ctx.font = '400 54px "Nothing You Could Do", cursive';
  ctx.fillText(title.slice(0, 26), 60, frontH + 88);
  ctx.textAlign = 'right';
  ctx.fillStyle = accent;
  ctx.fillText(d.era || '', JCARD_W - 60, frontH + 88);
  ctx.textAlign = 'left';

  // Flap
  const fy = frontH + spineH;
  ctx.fillStyle = '#2a1d15';
  ctx.font = '400 22px "Space Mono", monospace';
  ctx.fillText('SIDE A', 60, fy + 70);
  ctx.fillText('SIDE B', 60, fy + 140);
  ctx.fillText(`SEED ${d.seed}`, 60, fy + 210);
  ctx.textAlign = 'right';
  ctx.fillText('TAPEYARD / MAKE NEW SOUND FOUND', JCARD_W - 60, fy + 210);
  ctx.textAlign = 'left';
  ctx.fillStyle = ink;
  ctx.font = '400 34px "Nothing You Could Do", cursive';
  ctx.fillText(title.slice(0, 34), 200, fy + 76);
  ctx.fillText('(blank, mostly hiss)', 200, fy + 146);

  // Crease shading
  const g = ctx.createLinearGradient(0, frontH - 20, 0, frontH + 20);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.5, 'rgba(60,40,20,0.12)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, frontH - 20, JCARD_W, 40);
}
