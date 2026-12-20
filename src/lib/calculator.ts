import {
  ClearancesConfig,
  CounterweightPosition,
  DoorType,
  DoorWidth,
  LiftTypeConfig,
  formatCapacityLabel,
  formatNumberIN,
} from '../types';

export interface ShaftCalculationInput {
  liftType: LiftTypeConfig;
  capacityLabel: string;
  doorType: DoorType;
  doorWidth: DoorWidth;
  cwPosition: CounterweightPosition;
  stops: number;
  floorHeight: number;
  availWidth?: number | null;
  availDepth?: number | null;
  availPit?: number | null;
  availOverhead?: number | null;
  clearances: ClearancesConfig;
}

export interface ShaftCalculationResult {
  carWidth: number;
  carDepth: number;
  baseCarWidth: number;
  baseCarDepth: number;
  shaftWidth: number;
  shaftDepth: number;
  pit: number;
  overhead: number;
  machineRoom: boolean;
  travel: number;
  totalHeight: number;
  stops: number;
  floorsLabel: string;
  doorZone: number;
  cwPositionActive: CounterweightPosition | null;
  isCantilever: boolean;
  cwZone: number;
  sideClearance: number;
  railZone: number;
  cantileverRailZone: number;
  rearClearance: number;
}

export function getDoorZone(doorType: DoorType, clearances: ClearancesConfig): number {
  switch (doorType) {
    case 'Manual swing':
      return clearances.doorManual;
    case 'Automatic centre opening':
      return clearances.doorCentre;
    case 'Automatic telescopic':
      return clearances.doorTelescopic;
  }
}

export function calculateShaftDimensions(
  input: ShaftCalculationInput
): ShaftCalculationResult {
  const { liftType, capacityLabel, doorType, doorWidth, cwPosition, stops, floorHeight, clearances } =
    input;

  const capacity =
    liftType.capacities.find((c) => c.label === capacityLabel) || liftType.capacities[0];

  const baseCarWidth = capacity?.width ?? 900;
  const baseCarDepth = capacity?.depth ?? 1100;

  // Formula: Car width = max(car W, door width + 150); car depth = car D
  const carWidth = Math.max(baseCarWidth, doorWidth + 150);
  const carDepth = baseCarDepth;

  const doorZone = getDoorZone(doorType, clearances);
  const isCantilever =
    Boolean(liftType.isCantilever) || liftType.name.toLowerCase().includes('cantilever');
  const cwActive = liftType.hasCounterweight ? cwPosition : null;

  const shaftWidth =
    carWidth +
    2 * clearances.side +
    (isCantilever ? clearances.cantileverRailZone : 2 * clearances.rail) +
    (cwActive === 'Side' ? clearances.cwZone : 0);

  const shaftDepth =
    carDepth + doorZone + clearances.rear + (cwActive === 'Rear' ? clearances.cwZone : 0);

  const clampedStops = Math.max(2, Math.min(30, Math.round(stops)));
  const safeFloorHeight = Math.max(1000, Math.round(floorHeight));
  const travel = (clampedStops - 1) * safeFloorHeight;
  const totalHeight = liftType.pit + travel + liftType.overhead;

  return {
    carWidth,
    carDepth,
    baseCarWidth,
    baseCarDepth,
    shaftWidth,
    shaftDepth,
    pit: liftType.pit,
    overhead: liftType.overhead,
    machineRoom: liftType.machineRoom,
    travel,
    totalHeight,
    stops: clampedStops,
    floorsLabel: `G+${clampedStops - 1}`,
    doorZone,
    cwPositionActive: cwActive,
    isCantilever,
    cwZone: clearances.cwZone,
    sideClearance: clearances.side,
    railZone: clearances.rail,
    cantileverRailZone: clearances.cantileverRailZone,
    rearClearance: clearances.rear,
  };
}

export interface FitStatus {
  fits: boolean;
  label: string;
}

export function getFitStatus(
  required: number,
  available: number | null | undefined
): FitStatus | null {
  if (available === null || available === undefined || !Number.isFinite(available) || available <= 0) {
    return null;
  }
  const diff = Math.round(available - required);
  if (diff >= 0) {
    return { fits: true, label: 'Fits' };
  }
  return { fits: false, label: `Short by ${formatNumberIN(Math.abs(diff))} mm` };
}

export function buildCalculationSummaryText(
  input: ShaftCalculationInput,
  result: ShaftCalculationResult,
  isSample: boolean
): string {
  const lines: string[] = [
    'PEEPAL ELEVATORS — SHAFT DIMENSION ESTIMATE',
    `Lift type: ${input.liftType.name}`,
    `Capacity: ${formatCapacityLabel(input.capacityLabel)}`,
    `Door: ${input.doorType} (${input.doorWidth} mm clear width)`,
  ];

  if (result.cwPositionActive) {
    lines.push(`Counterweight position: ${result.cwPositionActive}`);
  }

  lines.push(
    `Stops: ${result.stops} (${result.floorsLabel}), floor-to-floor ${formatNumberIN(input.floorHeight)} mm`,
    '',
    'ESTIMATED DIMENSIONS',
    `• Shaft width: ${formatNumberIN(result.shaftWidth)} mm`,
    `• Shaft depth: ${formatNumberIN(result.shaftDepth)} mm`,
    `• Car inside: ${formatNumberIN(result.carWidth)} × ${formatNumberIN(result.carDepth)} mm`,
    `• Pit depth: ${formatNumberIN(result.pit)} mm`,
    `• Overhead: ${formatNumberIN(result.overhead)} mm`,
    `• Machine room: ${result.machineRoom ? 'Required' : 'Not required'}`,
    `• Travel: ${formatNumberIN(result.travel)} mm`,
    `• Total shaft height: ${formatNumberIN(result.totalHeight)} mm`
  );

  const wFit = getFitStatus(result.shaftWidth, input.availWidth);
  const dFit = getFitStatus(result.shaftDepth, input.availDepth);
  const pFit = getFitStatus(result.pit, input.availPit);
  const oFit = getFitStatus(result.overhead, input.availOverhead);

  if (wFit || dFit || pFit || oFit) {
    lines.push('', 'SITE SPACE CHECK');
    if (wFit) lines.push(`• Available width ${formatNumberIN(input.availWidth!)} mm — ${wFit.label}`);
    if (dFit) lines.push(`• Available depth ${formatNumberIN(input.availDepth!)} mm — ${dFit.label}`);
    if (pFit) lines.push(`• Available pit ${formatNumberIN(input.availPit!)} mm — ${pFit.label}`);
    if (oFit) lines.push(`• Available overhead ${formatNumberIN(input.availOverhead!)} mm — ${oFit.label}`);
  }

  lines.push(
    '',
    `Settings source: ${isSample ? 'Sample default values' : 'Saved Peepal settings'}`,
    'Note: Estimate only — final dimensions are confirmed by a Peepal Elevators engineer after a site survey.'
  );

  return lines.join('\n');
}

export function buildPlanGeometry(
  result: ShaftCalculationResult,
  doorType: DoorType,
  doorWidth: DoorWidth
) {
  const vbWidth = 640;
  const vbHeight = 520;
  const padLeft = 104;
  const padRight = 96;
  const padTop = 76;
  const padBottom = 108;

  const drawW = vbWidth - padLeft - padRight;
  const drawH = vbHeight - padTop - padBottom;

  const scale = Math.min(drawW / result.shaftWidth, drawH / result.shaftDepth);
  const sw = result.shaftWidth * scale;
  const sd = result.shaftDepth * scale;

  const sx = padLeft + (drawW - sw) / 2;
  const sy = padTop + (drawH - sd) / 2;

  // Position car inside shaft
  const sidePx = result.sideClearance * scale;
  const rearPx = result.rearClearance * scale;
  const doorZonePx = result.doorZone * scale;
  const cwPx = result.cwZone * scale;

  const railLeftPx = result.isCantilever
    ? result.cantileverRailZone * scale
    : result.railZone * scale;
  const railRightPx = result.isCantilever ? 0 : result.railZone * scale;

  const cwOnRear = result.cwPositionActive === 'Rear';
  const cwOnSide = result.cwPositionActive === 'Side';

  const carW = result.carWidth * scale;
  const carD = result.carDepth * scale;

  // Place car with clearance from walls; rear wall at top (sy), landing/door at bottom (sy+sd)
  const carX = sx + sidePx + railLeftPx;
  const carY = sy + rearPx + (cwOnRear ? cwPx : 0);

  // Door width clamped visually so it never exceeds car width
  const doorVisW = Math.min(carW - 6, doorWidth * scale);
  const doorX = carX + (carW - doorVisW) / 2;
  const doorY = carY + carD;

  // Guide rails
  const rails: { x: number; y: number; w: number; h: number }[] = [];
  const railBarW = Math.max(8, Math.min(18, 70 * scale));
  const railBarH = Math.max(18, carD * 0.24);
  if (result.isCantilever) {
    // Two bracket rails on the left side (cantilever)
    rails.push({
      x: sx + sidePx + (railLeftPx - railBarW) / 2 - railBarW * 0.15,
      y: carY + carD * 0.22 - railBarH / 2,
      w: railBarW,
      h: railBarH,
    });
    rails.push({
      x: sx + sidePx + (railLeftPx - railBarW) / 2 - railBarW * 0.15,
      y: carY + carD * 0.78 - railBarH / 2,
      w: railBarW,
      h: railBarH,
    });
  } else {
    // Left and right opposing guide rails
    rails.push({
      x: sx + sidePx + (railLeftPx - railBarW) / 2,
      y: carY + carD / 2 - railBarH / 2,
      w: railBarW,
      h: railBarH,
    });
    rails.push({
      x: carX + carW + (railRightPx - railBarW) / 2,
      y: carY + carD / 2 - railBarH / 2,
      w: railBarW,
      h: railBarH,
    });
  }

  // Counterweight block
  let cwRect: { x: number; y: number; w: number; h: number } | null = null;
  if (cwOnRear) {
    const bw = carW * 0.56;
    const bh = Math.max(14, cwPx * 0.58);
    cwRect = {
      x: carX + (carW - bw) / 2,
      y: sy + rearPx * 0.5 + (cwPx - bh) / 2,
      w: bw,
      h: bh,
    };
  } else if (cwOnSide) {
    const bw = Math.max(14, cwPx * 0.58);
    const bh = carD * 0.56;
    cwRect = {
      x: carX + carW + railRightPx + (cwPx - bw) / 2,
      y: carY + (carD - bh) / 2,
      w: bw,
      h: bh,
    };
  }

  return {
    vbWidth,
    vbHeight,
    sx,
    sy,
    sw,
    sd,
    carX,
    carY,
    carW,
    carD,
    doorX,
    doorY,
    doorVisW,
    doorZonePx,
    rails,
    cwRect,
    doorType,
    doorWidth,
  };
}
