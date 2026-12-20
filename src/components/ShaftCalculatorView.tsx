import React, { useMemo, useRef, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  Copy,
  Download,
  RotateCcw,
  Settings,
  ClipboardCheck,
  Check,
  X,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  buildCalculationSummaryText,
  calculateShaftDimensions,
  getFitStatus,
} from '../lib/calculator';
import {
  ClearancesConfig,
  CounterweightPosition,
  DOOR_TYPES,
  DOOR_WIDTHS,
  DoorType,
  DoorWidth,
  LIMITS,
  LiftTypeConfig,
  SAMPLE_CLEARANCES,
  SAMPLE_LIFT_TYPES,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_PHONE_TEL,
  ShaftCalculatorSettings,
  formatCapacityLabel,
  formatNumberIN,
} from '../types';
import { ShaftPlanSvg } from './ShaftPlanSvg';

interface ShaftCalculatorViewProps {
  settings: ShaftCalculatorSettings;
  isAdmin: boolean;
  currentUser: { uid: string; name: string };
  onRequestSurvey: (summary: string) => void;
}

export const ShaftCalculatorView: React.FC<ShaftCalculatorViewProps> = ({
  settings,
  isAdmin,
  currentUser,
  onRequestSurvey,
}) => {
  const [liftTypeId, setLiftTypeId] = useState(settings.liftTypes[0]?.id || 'home-mrl-gearless');
  const selectedLiftType = useMemo(
    () => settings.liftTypes.find((lt) => lt.id === liftTypeId) || settings.liftTypes[0],
    [settings.liftTypes, liftTypeId]
  );

  const [capacityLabel, setCapacityLabel] = useState(
    selectedLiftType?.capacities[2]?.label || selectedLiftType?.capacities[0]?.label || '4p'
  );
  const effectiveCapacityLabel = useMemo(() => {
    const exists = selectedLiftType.capacities.some((c) => c.label === capacityLabel);
    return exists ? capacityLabel : selectedLiftType.capacities[0]?.label || '';
  }, [selectedLiftType, capacityLabel]);

  const [doorType, setDoorType] = useState<DoorType>('Automatic centre opening');
  const [doorWidth, setDoorWidth] = useState<DoorWidth>(800);
  const [cwPosition, setCwPosition] = useState<CounterweightPosition>('Rear');
  const [stops, setStops] = useState(4);
  const [floorHeight, setFloorHeight] = useState(3000);

  const [availWidthRaw, setAvailWidthRaw] = useState('');
  const [availDepthRaw, setAvailDepthRaw] = useState('');
  const [availPitRaw, setAvailPitRaw] = useState('');
  const [availOverheadRaw, setAvailOverheadRaw] = useState('');

  const [copied, setCopied] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const parseOpt = (raw: string): number | null => {
    const n = Number(raw.replace(/[^\d.]/g, ''));
    return raw.trim() && Number.isFinite(n) && n > 0 ? n : null;
  };

  const calcInput = useMemo(
    () => ({
      liftType: selectedLiftType,
      capacityLabel: effectiveCapacityLabel,
      doorType,
      doorWidth,
      cwPosition,
      stops,
      floorHeight,
      availWidth: parseOpt(availWidthRaw),
      availDepth: parseOpt(availDepthRaw),
      availPit: parseOpt(availPitRaw),
      availOverhead: parseOpt(availOverheadRaw),
      clearances: settings.clearances,
    }),
    [
      selectedLiftType,
      effectiveCapacityLabel,
      doorType,
      doorWidth,
      cwPosition,
      stops,
      floorHeight,
      availWidthRaw,
      availDepthRaw,
      availPitRaw,
      availOverheadRaw,
      settings.clearances,
    ]
  );

  const result = useMemo(() => calculateShaftDimensions(calcInput), [calcInput]);
  const summaryText = useMemo(
    () => buildCalculationSummaryText(calcInput, result, settings.isSample),
    [calcInput, result, settings.isSample]
  );

  const widthFit = getFitStatus(result.shaftWidth, calcInput.availWidth);
  const depthFit = getFitStatus(result.shaftDepth, calcInput.availDepth);
  const pitFit = getFitStatus(result.pit, calcInput.availPit);
  const overheadFit = getFitStatus(result.overhead, calcInput.availOverhead);

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = summaryText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadSvg = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgRef.current);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const slug = selectedLiftType.id.replace(/[^a-z0-9-]/gi, '');
    link.download = `peepal-shaft-plan-${slug}-${result.shaftWidth}x${result.shaftDepth}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F4EEDF]">
            Shaft dimension calculator
          </h1>
          <p className="text-sm text-[#B9C1DC] mt-1">
            {settings.isSample
              ? 'Using sample default settings'
              : `Using saved team settings${settings.updatedByName ? ` (updated by ${settings.updatedByName})` : ''}`}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="min-h-[44px] px-4 py-2.5 rounded-[12px] bg-[#001A80] text-[#F4EEDF] border border-[rgba(242,195,110,0.3)] hover:border-[#F2C36E] text-sm font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <Settings className="w-4 h-4 text-[#F2C36E]" />
            <span>Calculator settings</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Inputs panel */}
        <section className="lg:col-span-5 rounded-[16px] bg-[#001670] border border-[rgba(242,195,110,0.25)] p-5 space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#F4EEDF]">Lift specifications</h2>

          <div>
            <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
              Lift type
            </label>
            <select
              value={selectedLiftType.id}
              onChange={(e) => {
                const next = settings.liftTypes.find((lt) => lt.id === e.target.value);
                setLiftTypeId(e.target.value);
                if (next && next.capacities.length > 0) {
                  setCapacityLabel(next.capacities[0].label);
                }
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm"
            >
              {settings.liftTypes.map((lt) => (
                <option key={lt.id} value={lt.id}>
                  {lt.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Capacity
              </label>
              <select
                value={effectiveCapacityLabel}
                onChange={(e) => setCapacityLabel(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm"
              >
                {selectedLiftType.capacities.map((c) => (
                  <option key={c.label} value={c.label}>
                    {formatCapacityLabel(c.label)} ({c.width}×{c.depth} mm)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Door clear width
              </label>
              <select
                value={doorWidth}
                onChange={(e) => setDoorWidth(Number(e.target.value) as DoorWidth)}
                className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm tabular-nums"
              >
                {DOOR_WIDTHS.map((w) => (
                  <option key={w} value={w}>
                    {w} mm
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
              Door type
            </label>
            <select
              value={doorType}
              onChange={(e) => setDoorType(e.target.value as DoorType)}
              className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm"
            >
              {DOOR_TYPES.map((dt) => (
                <option key={dt} value={dt}>
                  {dt}
                </option>
              ))}
            </select>
          </div>

          {selectedLiftType.hasCounterweight && (
            <div>
              <div className="text-xs font-medium text-[#B9C1DC] mb-1.5">
                Counterweight position
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['Rear', 'Side'] as CounterweightPosition[]).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setCwPosition(pos)}
                    className={`min-h-[44px] rounded-[10px] text-sm font-medium border transition-colors cursor-pointer ${
                      cwPosition === pos
                        ? 'bg-[#F2C36E] text-[#000B3F] border-[#F2C36E]'
                        : 'bg-[#000B3F] text-[#F4EEDF] border-[rgba(242,195,110,0.25)] hover:border-[#F2C36E]'
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Stops (2–30)
              </label>
              <input
                type="number"
                min={2}
                max={30}
                value={stops}
                onChange={(e) => setStops(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Floor-to-floor (mm)
              </label>
              <input
                type="number"
                min={2000}
                max={6000}
                step={50}
                value={floorHeight}
                onChange={(e) => setFloorHeight(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[rgba(242,195,110,0.18)] space-y-3">
            <div className="text-xs font-medium text-[#F2C36E]">
              Optional: compare against available site space (mm)
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#B9C1DC] mb-1">Shaft width</label>
                <input
                  type="number"
                  min={0}
                  value={availWidthRaw}
                  onChange={(e) => setAvailWidthRaw(e.target.value)}
                  placeholder="Optional"
                  className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/55 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[#B9C1DC] mb-1">Shaft depth</label>
                <input
                  type="number"
                  min={0}
                  value={availDepthRaw}
                  onChange={(e) => setAvailDepthRaw(e.target.value)}
                  placeholder="Optional"
                  className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/55 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[#B9C1DC] mb-1">Pit depth</label>
                <input
                  type="number"
                  min={0}
                  value={availPitRaw}
                  onChange={(e) => setAvailPitRaw(e.target.value)}
                  placeholder="Optional"
                  className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/55 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[#B9C1DC] mb-1">Overhead height</label>
                <input
                  type="number"
                  min={0}
                  value={availOverheadRaw}
                  onChange={(e) => setAvailOverheadRaw(e.target.value)}
                  placeholder="Optional"
                  className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/55 text-sm tabular-nums"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Results + Live SVG Plan */}
        <section className="lg:col-span-7 space-y-5">
          {/* 9 result tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <ResultTile
              label="Shaft width"
              value={`${formatNumberIN(result.shaftWidth)} mm`}
              highlight
              fit={widthFit}
            />
            <ResultTile
              label="Shaft depth"
              value={`${formatNumberIN(result.shaftDepth)} mm`}
              highlight
              fit={depthFit}
            />
            <ResultTile
              label="Car inside"
              value={`${formatNumberIN(result.carWidth)} × ${formatNumberIN(result.carDepth)}`}
              sub="mm (W × D)"
            />
            <ResultTile
              label="Pit depth"
              value={`${formatNumberIN(result.pit)} mm`}
              fit={pitFit}
            />
            <ResultTile
              label="Overhead"
              value={`${formatNumberIN(result.overhead)} mm`}
              fit={overheadFit}
            />
            <ResultTile
              label="Machine room"
              value={result.machineRoom ? 'Needed' : 'Not needed'}
            />
            <ResultTile
              label="Travel"
              value={`${formatNumberIN(result.travel)} mm`}
            />
            <ResultTile
              label="Total height"
              value={`${formatNumberIN(result.totalHeight)} mm`}
            />
            <ResultTile
              label="Stops / floors"
              value={`${result.stops} (${result.floorsLabel})`}
            />
          </div>

          {/* Live to-scale SVG top view */}
          <div className="rounded-[16px] bg-[#001670] border border-[rgba(242,195,110,0.25)] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold text-[#F4EEDF]">
                Top-view shaft plan
              </h2>
              <span className="text-xs text-[#B9C1DC]">Live to-scale SVG</span>
            </div>

            <div className="rounded-[12px] overflow-hidden border border-[rgba(242,195,110,0.2)]">
              <ShaftPlanSvg
                result={result}
                doorType={doorType}
                doorWidth={doorWidth}
                svgRef={svgRef}
              />
            </div>

            <p className="text-xs text-[#B9C1DC] leading-relaxed">
              Estimate only: final dimensions are confirmed by a Peepal Elevators engineer after a site survey. Currently using{' '}
              <span className="text-[#F4EEDF] font-medium">
                {settings.isSample ? 'sample default settings' : 'saved Peepal settings'}
              </span>
              .
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onRequestSurvey(summaryText)}
                className="min-h-[44px] px-5 py-2.5 rounded-[12px] bg-[#F2C36E] text-[#000B3F] font-semibold text-sm hover:bg-[#f6cf88] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>Request a site survey</span>
              </button>
              <button
                type="button"
                onClick={handleCopySummary}
                className="min-h-[44px] px-4 py-2.5 rounded-[12px] bg-[#001A80] text-[#F4EEDF] border border-[rgba(242,195,110,0.3)] hover:border-[#F2C36E] text-sm font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-[#6FD9A0]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#F2C36E]" />
                    <span>Copy summary</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadSvg}
                className="min-h-[44px] px-4 py-2.5 rounded-[12px] bg-[#001A80] text-[#F4EEDF] border border-[rgba(242,195,110,0.3)] hover:border-[#F2C36E] text-sm font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4 text-[#F2C36E]" />
                <span>Download plan</span>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Peepal Elevators — Home Lift Series & Experience Centre (from peepalelevators.com) */}
      <section
        aria-label="About Peepal Elevators"
        className="rounded-[16px] bg-[#001670] border border-[rgba(242,195,110,0.25)] p-5 sm:p-6 space-y-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[rgba(242,195,110,0.18)] pb-4">
          <div>
            <p className="text-xs font-medium text-[#F2C36E]">Peepal Elevators · A venture of Peepal Group</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4EEDF] mt-0.5">
              Home lift series &amp; specifications
            </h2>
            <p className="text-sm text-[#B9C1DC] mt-1 max-w-2xl">
              Bespoke residential lifts for villas, duplexes, and bungalows — built for quiet rides, shallow pits, and single-phase 230 V home power.
            </p>
          </div>
          <a
            href="https://peepalelevators.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-4 py-2 rounded-[10px] bg-[#001A80] border border-[rgba(242,195,110,0.3)] hover:border-[#F2C36E] text-sm font-medium text-[#F2C36E] inline-flex items-center gap-2 whitespace-nowrap self-start sm:self-auto"
          >
            <span>peepalelevators.com</span>
            <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
          </a>
        </div>

        {/* 3 core residential series */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-[14px] bg-[#000B3F]/65 border border-[rgba(242,195,110,0.22)] p-4 space-y-2.5">
            <div>
              <div className="text-xs text-[#F2C36E] font-medium">Panoramic flagship</div>
              <h3 className="font-display text-xl font-bold text-[#F4EEDF] mt-0.5">QT Series</h3>
              <p className="text-xs text-[#B9C1DC]">Gearless direct-drive · Full-glass cabin</p>
            </div>
            <ul className="text-xs text-[#F4EEDF]/90 space-y-1.5 pt-2 border-t border-[rgba(242,195,110,0.14)]">
              <li className="flex justify-between gap-2">
                <span className="text-[#B9C1DC]">Capacity</span>
                <span className="tabular-nums font-medium">320 kg (4 persons)</span>
              </li>
              <li className="flex justify-between gap-2">
                <span className="text-[#B9C1DC]">Speed / Noise</span>
                <span className="tabular-nums font-medium">0.30 m/s · &lt;50 dB</span>
              </li>
              <li className="flex justify-between gap-2">
                <span className="text-[#B9C1DC]">Travel / Stops</span>
                <span className="tabular-nums font-medium">Up to 18 m · 6 stops</span>
              </li>
              <li className="flex justify-between gap-2">
                <span className="text-[#B9C1DC]">Pit / Headroom</span>
                <span className="tabular-nums font-medium">From 50 mm / 2,400 mm</span>
              </li>
              <li className="flex justify-between gap-2">
                <span className="text-[#B9C1DC]">Doors</span>
                <span className="font-medium text-right">Auto centre-opening glass</span>
              </li>
            </ul>
          </div>

          <div className="rounded-[14px] bg-[#000B3F]/65 border border-[rgba(242,195,110,0.22)] p-4 space-y-2.5">
            <div>
              <div className="text-xs text-[#F2C36E] font-medium">Home MRL</div>
              <h3 className="font-display text-xl font-bold text-[#F4EEDF] mt-0.5">R408 Series</h3>
              <p className="text-xs text-[#B9C1DC]">Rope-drive residential lift</p>
            </div>
            <ul className="text-xs text-[#F4EEDF]/90 space-y-1.5 pt-2 border-t border-[rgba(242,195,110,0.14)]">
              <li className="flex justify-between gap-2">
                <span className="text-[#B9C1DC]">Drive</span>
                <span className="font-medium">Gearless rope-drive</span>
              </li>
              <li className="flex justify-between gap-2">
                <span className="text-[#B9C1DC]">Speed</span>
                <span className="tabular-nums font-medium">0.40 m/s</span>
              </li>
              <li className="flex justify-between gap-2">
                <span className="text-[#B9C1DC]">Max travel</span>
                <span className="tabular-nums font-medium">Up to 21 m</span>
              </li>
              <li className="flex justify-between gap-2">
                <span className="text-[#B9C1DC]">Stops</span>
                <span className="tabular-nums font-medium">Up to 7 stops</span>
              </li>
              <li className="flex justify-between gap-2">
                <span className="text-[#B9C1DC]">Power</span>
                <span className="tabular-nums font-medium">Single-phase 230 V, 50 Hz</span>
              </li>
            </ul>
          </div>

          <div className="rounded-[14px] bg-[#000B3F]/65 border border-[rgba(242,195,110,0.22)] p-4 space-y-2.5">
            <div>
              <div className="text-xs text-[#F2C36E] font-medium">Home MRL</div>
              <h3 className="font-display text-xl font-bold text-[#F4EEDF] mt-0.5">B408 Series</h3>
              <p className="text-xs text-[#B9C1DC]">Belt-drive residential lift</p>
            </div>
            <ul className="text-xs text-[#F4EEDF]/90 space-y-1.5 pt-2 border-t border-[rgba(242,195,110,0.14)]">
              <li className="flex justify-between gap-2">
                <span className="text-[#B9C1DC]">Capacity</span>
                <span className="tabular-nums font-medium">400 kg (5 persons)</span>
              </li>
              <li className="flex justify-between gap-2">
                <span className="text-[#B9C1DC]">Speed</span>
                <span className="tabular-nums font-medium">0.40 m/s</span>
              </li>
              <li className="flex justify-between gap-2">
                <span className="text-[#B9C1DC]">Max travel</span>
                <span className="tabular-nums font-medium">Up to 24 m</span>
              </li>
              <li className="flex justify-between gap-2">
                <span className="text-[#B9C1DC]">Stops</span>
                <span className="tabular-nums font-medium">Up to 8 stops</span>
              </li>
              <li className="flex justify-between gap-2">
                <span className="text-[#B9C1DC]">Power</span>
                <span className="tabular-nums font-medium">Single-phase 230 V, 50 Hz</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Safety & warranty + Experience Centre */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2">
          <div className="lg:col-span-6 rounded-[12px] bg-[#001A80]/70 border border-[rgba(242,195,110,0.18)] p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#6FD9A0] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1 text-xs leading-relaxed">
              <div className="text-sm font-medium text-[#F4EEDF]">Safety, power &amp; warranty</div>
              <p className="text-[#B9C1DC]">
                Single-phase 230 V residential power, automatic emergency lowering with battery backup, door sensors, overload protection, two-way communication &amp; IoT diagnostics, and up to 5 years warranty under an extended plan.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-[12px] bg-[#001A80]/70 border border-[rgba(242,195,110,0.18)] p-4 space-y-2.5 text-xs">
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#F2C36E] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="text-sm font-medium text-[#F4EEDF]">Experience Centre · Bengaluru</div>
                <p className="text-[#B9C1DC] mt-0.5 leading-relaxed">
                  11th Floor, Prestige Tech Park, Platina 2, Outer Ring Rd, Kadubeesanahalli, Bengaluru, Karnataka 560103 · Mon–Sat, 10:00 AM – 6:00 PM
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
              <a
                href={SUPPORT_PHONE_TEL}
                className="inline-flex items-center gap-1.5 text-[#F2C36E] hover:underline font-medium min-h-[36px] tabular-nums"
              >
                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{SUPPORT_PHONE_DISPLAY}</span>
              </a>
              <a
                href="mailto:info@peepalelevators.com"
                className="inline-flex items-center gap-1.5 text-[#F4EEDF] hover:text-[#F2C36E] hover:underline min-h-[36px]"
              >
                <Mail className="w-3.5 h-3.5 text-[#F2C36E]" aria-hidden="true" />
                <span>info@peepalelevators.com</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Admin-only Calculator settings modal */}
      {isAdmin && settingsOpen && (
        <CalculatorSettingsModal
          settings={settings}
          currentUser={currentUser}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
};

interface ResultTileProps {
  label: string;
  value: string;
  sub?: string;
  highlight?: boolean;
  fit?: { fits: boolean; label: string } | null;
}

const ResultTile: React.FC<ResultTileProps> = ({ label, value, sub, highlight, fit }) => (
  <div
    className={`rounded-[14px] p-4 border ${
      highlight
        ? 'bg-[#001A80] border-[rgba(242,195,110,0.4)]'
        : 'bg-[#001670] border-[rgba(242,195,110,0.22)]'
    }`}
  >
    <div className="text-xs text-[#B9C1DC]">{label}</div>
    <div
      className={`text-xl font-semibold tabular-nums mt-1 ${
        highlight ? 'text-[#F2C36E]' : 'text-[#F4EEDF]'
      }`}
    >
      {value}
    </div>
    {sub && <div className="text-[11px] text-[#B9C1DC] mt-0.5">{sub}</div>}
    {fit && (
      <div
        className={`text-xs font-semibold mt-1.5 tabular-nums ${
          fit.fits ? 'text-[#6FD9A0]' : 'text-[#FF7A6B]'
        }`}
      >
        {fit.label}
      </div>
    )}
  </div>
);

interface CalculatorSettingsModalProps {
  settings: ShaftCalculatorSettings;
  currentUser: { uid: string; name: string };
  onClose: () => void;
}

const CalculatorSettingsModal: React.FC<CalculatorSettingsModalProps> = ({
  settings,
  currentUser,
  onClose,
}) => {
  const [liftTypes, setLiftTypes] = useState<LiftTypeConfig[]>(() =>
    JSON.parse(JSON.stringify(settings.liftTypes))
  );
  const [clearances, setClearances] = useState<ClearancesConfig>({ ...settings.clearances });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const updateLiftField = (
    idx: number,
    field: 'pit' | 'overhead',
    value: string
  ) => {
    const n = Number(value);
    setLiftTypes((prev) =>
      prev.map((lt, i) => (i === idx ? { ...lt, [field]: Number.isFinite(n) ? n : 0 } : lt))
    );
  };

  const updateCarSize = (
    ltIdx: number,
    capIdx: number,
    field: 'width' | 'depth',
    value: string
  ) => {
    const n = Number(value);
    setLiftTypes((prev) =>
      prev.map((lt, i) => {
        if (i !== ltIdx) return lt;
        return {
          ...lt,
          capacities: lt.capacities.map((c, j) =>
            j === capIdx ? { ...c, [field]: Number.isFinite(n) ? n : 0 } : c
          ),
        };
      })
    );
  };

  const updateClearance = (field: keyof ClearancesConfig, value: string) => {
    const n = Number(value);
    setClearances((prev) => ({ ...prev, [field]: Number.isFinite(n) ? n : 0 }));
  };

  const handleRestoreSamples = () => {
    setLiftTypes(JSON.parse(JSON.stringify(SAMPLE_LIFT_TYPES)));
    setClearances({ ...SAMPLE_CLEARANCES });
    setError('');
  };

  const validateAllPositive = (): boolean => {
    for (const [k, v] of Object.entries(clearances)) {
      if (!Number.isFinite(v) || v <= 0) {
        setError(`Clearance "${k}" must be a positive number.`);
        return false;
      }
    }
    for (const lt of liftTypes) {
      if (!Number.isFinite(lt.pit) || lt.pit <= 0 || !Number.isFinite(lt.overhead) || lt.overhead <= 0) {
        setError(`Pit and overhead for "${lt.name}" must be positive numbers.`);
        return false;
      }
      for (const c of lt.capacities) {
        if (!Number.isFinite(c.width) || c.width <= 0 || !Number.isFinite(c.depth) || c.depth <= 0) {
          setError(`Car size for "${lt.name} (${c.label})" must be positive numbers.`);
          return false;
        }
      }
    }
    return true;
  };

  const handleSave = async () => {
    if (!validateAllPositive()) return;
    setSaving(true);
    setError('');
    try {
      await setDoc(doc(db, 'settings', 'shaftCalculator'), {
        isSample: false,
        liftTypes,
        clearances,
        updatedAt: serverTimestamp(),
        updatedByUid: currentUser.uid,
        updatedByName: currentUser.name.slice(0, LIMITS.displayName),
      });
      onClose();
    } catch (err) {
      setError("Couldn't save calculator settings. Check your connection and try again.");
      try {
        handleFirestoreError(err, OperationType.WRITE, 'settings/shaftCalculator');
      } catch {
        // already logged
      }
    } finally {
      setSaving(false);
    }
  };

  const clearanceLabels: { key: keyof ClearancesConfig; label: string }[] = [
    { key: 'side', label: 'Side clearance (each side)' },
    { key: 'rail', label: 'Guide rail zone (each side)' },
    { key: 'rear', label: 'Rear clearance' },
    { key: 'cwZone', label: 'Counterweight zone' },
    { key: 'cantileverRailZone', label: 'Cantilever rail zone (one side)' },
    { key: 'doorManual', label: 'Door zone — manual swing' },
    { key: 'doorCentre', label: 'Door zone — centre opening' },
    { key: 'doorTelescopic', label: 'Door zone — telescopic' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#00051F]/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="calc-settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-[16px] bg-[#001670] border border-[rgba(242,195,110,0.3)] overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[rgba(242,195,110,0.2)]">
          <div>
            <h2 id="calc-settings-title" className="font-display text-2xl sm:text-3xl font-bold text-[#F4EEDF]">
              Calculator settings
            </h2>
            <p className="text-xs text-[#B9C1DC]">
              Admin only · Saved values apply live for the entire team (all dimensions in mm).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close calculator settings"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] text-[#B9C1DC] hover:text-[#F4EEDF] hover:bg-[#001A80] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-[10px] bg-[#FF7A6B]/12 border border-[#FF7A6B]/40 text-[#FF7A6B] text-sm"
            >
              {error}
            </div>
          )}

          {/* Clearances */}
          <div className="space-y-3">
            <h3 className="font-display text-xl font-bold text-[#F4EEDF]">Clearances (mm)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {clearanceLabels.map(({ key, label }) => (
                <div key={key}>
                  <label className="block text-xs text-[#B9C1DC] mb-1">{label}</label>
                  <input
                    type="number"
                    min={1}
                    value={clearances[key]}
                    onChange={(e) => updateClearance(key, e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm tabular-nums"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Lift types */}
          <div className="space-y-4">
            <h3 className="font-display text-xl font-bold text-[#F4EEDF]">
              Lift types & car inside sizes (mm)
            </h3>
            <div className="space-y-4">
              {liftTypes.map((lt, ltIdx) => (
                <div
                  key={lt.id}
                  className="p-4 rounded-[12px] bg-[#001A80] border border-[rgba(242,195,110,0.2)] space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-sm font-semibold text-[#F2C36E]">{lt.name}</div>
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <label className="flex items-center gap-1.5 text-[#B9C1DC]">
                        Pit
                        <input
                          type="number"
                          min={1}
                          value={lt.pit}
                          onChange={(e) => updateLiftField(ltIdx, 'pit', e.target.value)}
                          className="w-24 min-h-[40px] px-2.5 py-1 rounded-[8px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] tabular-nums"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-[#B9C1DC]">
                        Overhead
                        <input
                          type="number"
                          min={1}
                          value={lt.overhead}
                          onChange={(e) => updateLiftField(ltIdx, 'overhead', e.target.value)}
                          className="w-24 min-h-[40px] px-2.5 py-1 rounded-[8px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] tabular-nums"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {lt.capacities.map((cap, capIdx) => (
                      <div
                        key={cap.label}
                        className="p-2.5 rounded-[10px] bg-[#000B3F]/70 border border-[rgba(242,195,110,0.16)] space-y-1.5"
                      >
                        <div className="text-xs font-medium text-[#F4EEDF]">
                          {formatCapacityLabel(cap.label)}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <input
                            type="number"
                            min={1}
                            aria-label={`${lt.name} ${cap.label} width`}
                            value={cap.width}
                            onChange={(e) =>
                              updateCarSize(ltIdx, capIdx, 'width', e.target.value)
                            }
                            placeholder="W"
                            className="min-h-[38px] px-2 py-1 rounded-[6px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-xs tabular-nums"
                          />
                          <input
                            type="number"
                            min={1}
                            aria-label={`${lt.name} ${cap.label} depth`}
                            value={cap.depth}
                            onChange={(e) =>
                              updateCarSize(ltIdx, capIdx, 'depth', e.target.value)
                            }
                            placeholder="D"
                            className="min-h-[38px] px-2 py-1 rounded-[6px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-xs tabular-nums"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-4 border-t border-[rgba(242,195,110,0.2)] bg-[#001670]">
          <button
            type="button"
            onClick={handleRestoreSamples}
            disabled={saving}
            className="min-h-[44px] px-4 py-2 rounded-[10px] bg-[#001A80] text-[#F4EEDF] border border-[rgba(242,195,110,0.3)] hover:border-[#F2C36E] text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-[#F2C36E]" />
            <span>Restore samples</span>
          </button>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-[44px] px-4 py-2 rounded-[10px] bg-[#001A80] text-[#F4EEDF] border border-[rgba(242,195,110,0.25)] text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="min-h-[44px] px-6 py-2 rounded-[10px] bg-[#F2C36E] text-[#000B3F] font-semibold text-sm hover:bg-[#f6cf88] cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save settings'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
