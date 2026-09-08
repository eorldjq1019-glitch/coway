export interface Slot { x: number; y: number; rot: number; w: number; h: number; }
export interface BoardSlot { x: number; y: number; w: number; h: number; }
export interface Rect { left: number; top: number; right: number; bottom: number; }

export function getEstimatedHeadlineRect(vw: number, vh: number): Rect {
  const [sx, sy, w0, h0] = vw < 640 ? [vw / 375, vh / 812, 190, 340] : vw < 1024 ? [vw / 768, vh / 1024, 400, 384] : [vw / 1280, vh / 800, 620, 380];
  const w = w0 * sx, h = h0 * sy, cx = vw / 2, cy = vh / 2;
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

  return [0, 1].flatMap((r) =>
    [0, 1, 2].map((c) => ({ x: Math.round(colCenters[c] ?? 0), y: Math.round(rowCenters[r] ?? 0), w, h }))
  );
}

export interface HeroSlotCardLayout {
  cardW: number;
  cardH: number;
  walletW: number;
  walletH: number;
  boardBottom: number;
  slotY: number;
  finalTop: number;
  startTop: number;
}

export function getHeroSlotCardLayout(vw: number, vh: number): HeroSlotCardLayout {
  const isMobile = vw < 640;
  const isTablet = vw >= 640 && vw < 1024;
  const pad = isMobile ? 12 : 20;
  const gap = isMobile ? 8 : 12;
  const w = isMobile
    ? Math.min(Math.round(vw * 0.24), 96)
    : isTablet
    ? Math.min(Math.round(vw * 0.18), 140)
    : Math.min(Math.round(vw * 0.14), 180);
  const boardH = 2 * Math.round(w * (4 / 3)) + gap + pad * 2;
  const boardBottom = Math.round(vh / 2 + boardH / 2);
  const walletW = Math.min(vw - 32, 420);
  const walletH = Math.round(walletW * (1077 / 1280));
  const cardW = Math.round(walletW * 0.62);
  const cardH = Math.round(cardW * (840 / 1280));
  const walletTop = Math.round((vh - walletH) / 2) - (isMobile ? 34 : 32);
  const slotY = Math.round(walletTop + 0.28 * walletH);
  return {
    cardW,
    cardH,
    walletW,
    walletH,
    boardBottom,
    slotY,
    finalTop: Math.round(slotY - 0.22 * cardH),
    startTop: Math.round(boardBottom - 0.08 * cardH),
  };
}

export function boardBottomAt(p: number, layout: HeroSlotCardLayout, vh: number): number {
  const c = Math.max(0, Math.min(1, (p - 0.45) / 0.17));
  return layout.boardBottom - 0.75 * vh * c;
}

export function slotCardTopAt(p: number, layout: HeroSlotCardLayout, vh: number): number {
  const attachTop = (prog: number) => boardBottomAt(prog, layout, vh) - 0.08 * layout.cardH;
  const attach045 = attachTop(0.45);
  const pDetach = Math.max(
    0.46,
    Math.min(0.60, 0.45 + (0.17 * (attach045 - (layout.finalTop - 0.5 * layout.cardH))) / (0.75 * vh))
  );
  if (p <= pDetach) return Math.round(attachTop(p));
  if (p >= 0.78) return layout.finalTop;
  const attachDetach = attachTop(pDetach);
  return Math.round(attachDetach + ((p - pDetach) / (0.78 - pDetach)) * (layout.finalTop - attachDetach));
}

export function computeScrollProgress(
  scrollY: number,
  trackTop: number,
  trackHeight: number,
  viewportH: number
): number {
  const maxScroll = trackHeight - viewportH;
  if (maxScroll <= 0) return 0;
  return Math.max(0, Math.min(1, (scrollY - trackTop) / maxScroll));
}
