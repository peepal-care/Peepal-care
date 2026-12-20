import React from 'react';
import { DoorType, DoorWidth, formatNumberIN } from '../types';
import { ShaftCalculationResult, buildPlanGeometry } from '../lib/calculator';

interface ShaftPlanSvgProps {
  result: ShaftCalculationResult;
  doorType: DoorType;
  doorWidth: DoorWidth;
  svgRef?: React.RefObject<SVGSVGElement | null>;
}

export const ShaftPlanSvg: React.FC<ShaftPlanSvgProps> = ({
  result,
  doorType,
  doorWidth,
  svgRef,
}) => {
  const g = buildPlanGeometry(result, doorType, doorWidth);
  const wallT = 14;

  const doorCenterX = g.doorX + g.doorVisW / 2;
  const landingY = g.sy + g.sd;
  const widthDimY = g.sy - 34;
  const depthDimX = g.sx - 44;

  const swingRadius = Math.min(g.doorVisW * 0.92, 62);

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${g.vbWidth} ${g.vbHeight}`}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={`Top-view shaft plan: ${result.shaftWidth} mm wide by ${result.shaftDepth} mm deep`}
      className="w-full h-auto block select-none"
      style={{ fontFamily: 'Jost, system-ui, sans-serif' }}
    >
      <defs>
        <pattern
          id="peepal-wall-hatch"
          width="8"
          height="8"
          patternTransform="rotate(45 0 0)"
          patternUnits="userSpaceOnUse"
        >
          <line x1="0" y1="0" x2="0" y2="8" stroke="#F2C36E" strokeWidth="1.2" strokeOpacity="0.45" />
        </pattern>
        <marker
          id="peepal-arrow-start"
          viewBox="0 0 10 10"
          refX="1"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto"
        >
          <path d="M9 1L1 5L9 9" fill="none" stroke="#F2C36E" strokeWidth="1.6" />
        </marker>
        <marker
          id="peepal-arrow-end"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto"
        >
          <path d="M1 1L9 5L1 9" fill="none" stroke="#F2C36E" strokeWidth="1.6" />
        </marker>
      </defs>

      {/* Background */}
      <rect x="0" y="0" width={g.vbWidth} height={g.vbHeight} rx="12" fill="#000B3F" />

      {/* Hatched shaft outer wall frame (leaving door opening on landing side) */}
      {/* Top (rear) wall */}
      <rect
        x={g.sx - wallT}
        y={g.sy - wallT}
        width={g.sw + wallT * 2}
        height={wallT}
        fill="url(#peepal-wall-hatch)"
        stroke="#F2C36E"
        strokeWidth="1.5"
      />
      {/* Left wall */}
      <rect
        x={g.sx - wallT}
        y={g.sy}
        width={wallT}
        height={g.sd}
        fill="url(#peepal-wall-hatch)"
        stroke="#F2C36E"
        strokeWidth="1.5"
      />
      {/* Right wall */}
      <rect
        x={g.sx + g.sw}
        y={g.sy}
        width={wallT}
        height={g.sd}
        fill="url(#peepal-wall-hatch)"
        stroke="#F2C36E"
        strokeWidth="1.5"
      />
      {/* Bottom (landing) wall left of door */}
      <rect
        x={g.sx - wallT}
        y={landingY}
        width={Math.max(4, g.doorX - (g.sx - wallT))}
        height={wallT}
        fill="url(#peepal-wall-hatch)"
        stroke="#F2C36E"
        strokeWidth="1.5"
      />
      {/* Bottom (landing) wall right of door */}
      <rect
        x={g.doorX + g.doorVisW}
        y={landingY}
        width={Math.max(4, g.sx + g.sw + wallT - (g.doorX + g.doorVisW))}
        height={wallT}
        fill="url(#peepal-wall-hatch)"
        stroke="#F2C36E"
        strokeWidth="1.5"
      />

      {/* Inside shaft clear outline */}
      <rect
        x={g.sx}
        y={g.sy}
        width={g.sw}
        height={g.sd}
        fill="#001670"
        fillOpacity="0.45"
        stroke="#F2C36E"
        strokeWidth="1.6"
      />

      {/* Counterweight block */}
      {g.cwRect && (
        <g>
          <rect
            x={g.cwRect.x}
            y={g.cwRect.y}
            width={g.cwRect.w}
            height={g.cwRect.h}
            rx="3"
            fill="#8DB4FF"
            fillOpacity="0.22"
            stroke="#8DB4FF"
            strokeWidth="1.6"
          />
          <line
            x1={g.cwRect.x}
            y1={g.cwRect.y}
            x2={g.cwRect.x + g.cwRect.w}
            y2={g.cwRect.y + g.cwRect.h}
            stroke="#8DB4FF"
            strokeWidth="1"
            strokeOpacity="0.6"
          />
          <line
            x1={g.cwRect.x + g.cwRect.w}
            y1={g.cwRect.y}
            x2={g.cwRect.x}
            y2={g.cwRect.y + g.cwRect.h}
            stroke="#8DB4FF"
            strokeWidth="1"
            strokeOpacity="0.6"
          />
          <text
            x={g.cwRect.x + g.cwRect.w / 2}
            y={g.cwRect.y + g.cwRect.h / 2 + 4}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="#8DB4FF"
          >
            CW
          </text>
        </g>
      )}

      {/* Guide rails */}
      {g.rails.map((r, i) => (
        <g key={i}>
          <rect
            x={r.x}
            y={r.y}
            width={r.w}
            height={r.h}
            rx="2"
            fill="#FFC266"
            fillOpacity="0.25"
            stroke="#FFC266"
            strokeWidth="1.4"
          />
          <line
            x1={r.x + r.w / 2}
            y1={r.y + 3}
            x2={r.x + r.w / 2}
            y2={r.y + r.h - 3}
            stroke="#FFC266"
            strokeWidth="1.6"
          />
        </g>
      ))}

      {/* Elevator Car */}
      <rect
        x={g.carX}
        y={g.carY}
        width={g.carW}
        height={g.carD}
        rx="4"
        fill="#001A80"
        stroke="#F4EEDF"
        strokeWidth="2"
      />
      {/* Inner car outline */}
      <rect
        x={g.carX + 6}
        y={g.carY + 6}
        width={Math.max(4, g.carW - 12)}
        height={Math.max(4, g.carD - 12)}
        rx="2"
        fill="none"
        stroke="#F4EEDF"
        strokeWidth="0.9"
        strokeOpacity="0.4"
      />

      {/* Car size label */}
      <text
        x={g.carX + g.carW / 2}
        y={g.carY + g.carD / 2 - 6}
        textAnchor="middle"
        fontSize="13"
        fontWeight="600"
        fill="#F4EEDF"
      >
        CAR
      </text>
      <text
        x={g.carX + g.carW / 2}
        y={g.carY + g.carD / 2 + 13}
        textAnchor="middle"
        fontSize="12.5"
        fill="#F2C36E"
      >
        {formatNumberIN(result.carWidth)} × {formatNumberIN(result.carDepth)} mm
      </text>

      {/* Landing door representation */}
      {doorType === 'Automatic centre opening' && (
        <g>
          {/* Car door sill line */}
          <line
            x1={g.doorX}
            y1={g.doorY}
            x2={g.doorX + g.doorVisW}
            y2={g.doorY}
            stroke="#6FD9A0"
            strokeWidth="3.5"
          />
          {/* Sliding panels */}
          <rect
            x={g.doorX}
            y={landingY + 2}
            width={g.doorVisW / 2 - 2}
            height="6"
            fill="#6FD9A0"
            fillOpacity="0.35"
            stroke="#6FD9A0"
            strokeWidth="1.4"
          />
          <rect
            x={doorCenterX + 2}
            y={landingY + 2}
            width={g.doorVisW / 2 - 2}
            height="6"
            fill="#6FD9A0"
            fillOpacity="0.35"
            stroke="#6FD9A0"
            strokeWidth="1.4"
          />
          {/* Opening arrows */}
          <line
            x1={doorCenterX - 6}
            y1={landingY + 14}
            x2={g.doorX + 8}
            y2={landingY + 14}
            stroke="#6FD9A0"
            strokeWidth="1.2"
          />
          <line
            x1={doorCenterX + 6}
            y1={landingY + 14}
            x2={g.doorX + g.doorVisW - 8}
            y2={landingY + 14}
            stroke="#6FD9A0"
            strokeWidth="1.2"
          />
        </g>
      )}

      {doorType === 'Automatic telescopic' && (
        <g>
          <line
            x1={g.doorX}
            y1={g.doorY}
            x2={g.doorX + g.doorVisW}
            y2={g.doorY}
            stroke="#6FD9A0"
            strokeWidth="3.5"
          />
          {/* Stacked telescopic panels */}
          <rect
            x={g.doorX}
            y={landingY + 1}
            width={g.doorVisW * 0.54}
            height="5"
            fill="#6FD9A0"
            fillOpacity="0.4"
            stroke="#6FD9A0"
            strokeWidth="1.3"
          />
          <rect
            x={g.doorX + g.doorVisW * 0.42}
            y={landingY + 8}
            width={g.doorVisW * 0.58}
            height="5"
            fill="#6FD9A0"
            fillOpacity="0.25"
            stroke="#6FD9A0"
            strokeWidth="1.3"
          />
        </g>
      )}

      {doorType === 'Manual swing' && (
        <g>
          {/* Closed leaf line */}
          <line
            x1={g.doorX}
            y1={landingY + 4}
            x2={g.doorX + g.doorVisW}
            y2={landingY + 4}
            stroke="#6FD9A0"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
          {/* Open swing leaf */}
          <line
            x1={g.doorX}
            y1={landingY + 4}
            x2={g.doorX}
            y2={landingY + 4 + swingRadius}
            stroke="#6FD9A0"
            strokeWidth="2.5"
          />
          {/* Swing arc */}
          <path
            d={`M ${g.doorX + swingRadius} ${landingY + 4} A ${swingRadius} ${swingRadius} 0 0 1 ${g.doorX} ${landingY + 4 + swingRadius}`}
            fill="none"
            stroke="#6FD9A0"
            strokeWidth="1.2"
            strokeDasharray="4 3"
          />
        </g>
      )}

      {/* Door label on landing side */}
      <text
        x={doorCenterX}
        y={doorType === 'Manual swing' ? landingY + swingRadius + 24 : landingY + 42}
        textAnchor="middle"
        fontSize="12.5"
        fontWeight="600"
        fill="#6FD9A0"
      >
        Door {doorWidth} mm · landing side
      </text>

      {/* Shaft width dimension arrow (top) */}
      <g>
        <line
          x1={g.sx}
          y1={widthDimY + 8}
          x2={g.sx}
          y2={g.sy - wallT - 4}
          stroke="#F2C36E"
          strokeWidth="1"
          strokeOpacity="0.45"
        />
        <line
          x1={g.sx + g.sw}
          y1={widthDimY + 8}
          x2={g.sx + g.sw}
          y2={g.sy - wallT - 4}
          stroke="#F2C36E"
          strokeWidth="1"
          strokeOpacity="0.45"
        />
        <line
          x1={g.sx + 2}
          y1={widthDimY}
          x2={g.sx + g.sw - 2}
          y2={widthDimY}
          stroke="#F2C36E"
          strokeWidth="1.5"
          markerStart="url(#peepal-arrow-start)"
          markerEnd="url(#peepal-arrow-end)"
        />
        <text
          x={g.sx + g.sw / 2}
          y={widthDimY - 10}
          textAnchor="middle"
          fontSize="13.5"
          fontWeight="600"
          fill="#F2C36E"
        >
          Shaft width: {formatNumberIN(result.shaftWidth)} mm
        </text>
      </g>

      {/* Shaft depth dimension arrow (left) */}
      <g>
        <line
          x1={depthDimX + 8}
          y1={g.sy}
          x2={g.sx - wallT - 4}
          y2={g.sy}
          stroke="#F2C36E"
          strokeWidth="1"
          strokeOpacity="0.45"
        />
        <line
          x1={depthDimX + 8}
          y1={landingY}
          x2={g.sx - wallT - 4}
          y2={landingY}
          stroke="#F2C36E"
          strokeWidth="1"
          strokeOpacity="0.45"
        />
        <line
          x1={depthDimX}
          y1={g.sy + 2}
          x2={depthDimX}
          y2={landingY - 2}
          stroke="#F2C36E"
          strokeWidth="1.5"
          markerStart="url(#peepal-arrow-start)"
          markerEnd="url(#peepal-arrow-end)"
        />
        <text
          x={depthDimX - 16}
          y={g.sy + g.sd / 2}
          textAnchor="middle"
          fontSize="13.5"
          fontWeight="600"
          fill="#F2C36E"
          transform={`rotate(-90 ${depthDimX - 16} ${g.sy + g.sd / 2})`}
        >
          Shaft depth: {formatNumberIN(result.shaftDepth)} mm
        </text>
      </g>

      {/* Legend strip at bottom-right / bottom */}
      <text
        x={g.vbWidth - 20}
        y={g.vbHeight - 14}
        textAnchor="end"
        fontSize="11"
        fill="#B9C1DC"
      >
        {result.isCantilever
          ? 'Cantilever rails (one side)'
          : 'Guide rails (both sides)'}
        {result.cwPositionActive ? ` · CW at ${result.cwPositionActive.toLowerCase()}` : ' · No counterweight'}
      </text>
      <text x="20" y={g.vbHeight - 14} fontSize="11" fill="#B9C1DC">
        Peepal Elevators · Not for construction without survey
      </text>
    </svg>
  );
};
