export interface Slot {
  x: number;
  y: number;
  rot: number;
  w: number;
  h: number;
}

export interface BoardSlot {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function getEstimatedHeadlineRect(vw: number, vh: number): Rect {
  if (vw < 640) {
    const scaleX = vw / 375;
    const scaleY = vh / 812;
    const w = 190 * scaleX;
    const h = 340 * scaleY;
    const cx = vw / 2;
    const cy = vh / 2;
    return { left: Math.round(cx - w / 2), top: Math.round(cy - h / 2), right: Math.round(cx + w / 2), bottom: Math.round(cy + h / 2) };
  }
  if (vw < 1024) {
    const scaleX = vw / 768;
    const scaleY = vh / 1024;
    const w = 400 * scaleX;
    const h = 384 * scaleY;
    const cx = vw / 2;
    const cy = vh / 2;
    return { left: Math.round(cx - w / 2), top: Math.round(cy - h / 2), right: Math.round(cx + w / 2), bottom: Math.round(cy + h / 2) };
  }
  const scaleX = vw / 1280;
  const scaleY = vh / 800;
  const w = 620 * scaleX;
  const h = 380 * scaleY;
  const cx = vw / 2;
  const cy = vh / 2;
  return { left: Math.round(cx - w / 2), top: Math.round(cy - h / 2), right: Math.round(cx + w / 2), bottom: Math.round(cy + h / 2) };
}

export function getCardRect(slot: Slot, vw: number, vh: number): Rect {
  const cx = vw / 2 + slot.x;
  const cy = vh / 2 + slot.y;
  return {
    left: Math.round(cx - slot.w / 2),
    top: Math.round(cy - slot.h / 2),
    right: Math.round(cx + slot.w / 2),
    bottom: Math.round(cy + slot.h / 2),
  };
}

export function isIntersecting(r1: Rect, r2: Rect): boolean {
  return !(r1.right <= r2.left || r1.left >= r2.right || r1.bottom <= r2.top || r1.top >= r2.bottom);
}

export function expandRect(r: Rect, padding: number): Rect {
  return {
    left: r.left - padding,
    top: r.top - padding,
    right: r.right + padding,
    bottom: r.bottom + padding,
  };
}

export function getHeroCardSlots(vw: number, vh: number): Slot[] {
  const isMobile = vw < 640;
  const isTablet = vw >= 640 && vw < 1024;
  const w = isMobile
    ? Math.min(Math.round(vw * 0.24), 96)
    : isTablet
    ? Math.min(Math.round(vw * 0.18), 140)
    : Math.min(Math.round(vw * 0.14), 180);
  const h = Math.round(w * (4 / 3));

  if (isMobile) {
    const sx = vw / 375;
    const sy = vh / 812;
    const base: Array<[number, number, number]> = [
      [-105, -300, -6],
      [110, -310, 6],
      [-170, -20, -5],
      [170, 10, 5],
      [-100, 300, -4],
      [112, 290, 5],
    ];
    return base.map(([bx, by, rot]) => ({
      x: Math.round(bx * sx),
      y: Math.round(by * sy),
      rot,
      w,
      h,
    }));
  }

  if (isTablet) {
    const sx = vw / 768;
    const sy = vh / 1024;
    const base: Array<[number, number, number]> = [
      [-190, -380, -6],
      [190, -390, 6],
      [-287, -20, -5],
      [287, 10, 5],
      [-180, 380, -4],
      [190, 370, 5],
    ];
    return base.map(([bx, by, rot]) => ({
      x: Math.round(bx * sx),
      y: Math.round(by * sy),
      rot,
      w,
      h,
    }));
  }

  const sx = vw / 1280;
  const sy = vh / 800;
  const base: Array<[number, number, number]> = [
    [-470, -230, -5],
    [-520, 20, -3],
    [-450, 260, -6],
    [470, -240, 5],
    [520, 10, 4],
    [455, 265, 6],
  ];
  return base.map(([bx, by, rot]) => ({
    x: Math.round(bx * sx),
    y: Math.round(by * sy),
    rot,
    w,
    h,
  }));
}

export function getBoardCardSlots(vw: number, vh: number): BoardSlot[] {
  const isMobile = vw < 640;
  const boardMaxW = isMobile ? Math.min(vw * 0.92, 640) : Math.min(vw * 0.92, 640);
  const pad = isMobile ? 12 : 20;
  const gap = isMobile ? 8 : 12;
  const availableW = boardMaxW - pad * 2;
  const colW = (availableW - gap * 2) / 3;

  const w = isMobile
    ? Math.min(Math.round(vw * 0.24), 96)
    : vw >= 1024
    ? Math.min(Math.round(vw * 0.14), 180)
    : Math.min(Math.round(vw * 0.18), 140);
  const h = Math.round(w * (4 / 3));

  const colCenters = [-(colW + gap), 0, colW + gap];
  const rowCenters = [-(h + gap) / 2, (h + gap) / 2];

  const slots: BoardSlot[] = [];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      slots.push({
        x: Math.round(colCenters[c] ?? 0),
        y: Math.round(rowCenters[r] ?? 0),
        w,
        h,
      });
    }
  }
  return slots;
}
