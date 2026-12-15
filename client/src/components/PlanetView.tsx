import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Canvas,
  Circle,
  LinearGradient,
  vec,
  Blur,
  Paint,
  Oval,
  Group,
  Skia,
} from '@shopify/react-native-skia';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import type { SkinLoadout } from '../types';

const PLANET_COLORS: string[][] = [
  ['#7c4dff', '#b388ff', '#4a148c'],
  ['#ff6b6b', '#ffa07a', '#8b0000'],
  ['#4fc3f7', '#81d4fa', '#01579b'],
  ['#81c784', '#a5d6a7', '#1b5e20'],
  ['#ffb74d', '#ffcc80', '#e65100'],
  ['#f06292', '#f48fb1', '#880e4f'],
];

interface SurfaceBand {
  x_pct: number;
  y_pct: number;
  w_pct: number;
  h_pct: number;
  opacity: number;
  color_index: number;
}

const DEFAULT_BANDS: SurfaceBand[] = [
  { x_pct: 0.2, y_pct: 0.35, w_pct: 1.6, h_pct: 0.16, opacity: 0.25, color_index: 0 },
  { x_pct: 0.45, y_pct: 0.9, w_pct: 1.0, h_pct: 0.14, opacity: 0.35, color_index: 2 },
  { x_pct: 0.3, y_pct: 1.45, w_pct: 1.3, h_pct: 0.14, opacity: 0.5, color_index: 2 },
];

interface AtmosphereLayer {
  radius_offset: number;
  opacity: number;
  blur: number;
  color: string;
}

function getColors(partnershipId: number, loadout: SkinLoadout): string[] {
  if (loadout.base_color?.visual_config?.gradient_colors) {
    return loadout.base_color.visual_config.gradient_colors;
  }
  return PLANET_COLORS[partnershipId % PLANET_COLORS.length];
}

function getBands(loadout: SkinLoadout): SurfaceBand[] {
  if (loadout.surface_texture?.visual_config?.bands) {
    return loadout.surface_texture.visual_config.bands;
  }
  return DEFAULT_BANDS;
}

function getAtmosphereLayers(loadout: SkinLoadout, fallbackColor: string): AtmosphereLayer[] {
  if (loadout.atmosphere?.visual_config?.layers) {
    return loadout.atmosphere.visual_config.layers;
  }
  return [
    { radius_offset: 18, opacity: 0.12, blur: 14, color: fallbackColor },
    { radius_offset: 8, opacity: 0.16, blur: 6, color: fallbackColor },
  ];
}

interface BeadDef {
  angle_deg: number;
  size_scale: number;
  color: string;
}

interface RingDef {
  w_scale: number;
  h_scale: number;
  y_offset: number;
  opacity: number;
  color: string;
  tilt_deg?: number;
  stroke_scale?: number;
  beads?: BeadDef[];
}

const DEFAULT_RINGS: RingDef[] = [
  { w_scale: 3.42, h_scale: 0.3, y_offset: -0.15, opacity: 0.5, color: 'rgba(255, 255, 255, 0.6)' },
  { w_scale: 3.15, h_scale: 0.22, y_offset: 0.05, opacity: 0.4, color: 'rgba(255, 255, 255, 0.5)' },
];

function getRings(loadout: SkinLoadout): RingDef[] {
  const config = loadout.celestial_accessory?.visual_config;
  if (config?.rings) {
    return config.rings;
  }
  return DEFAULT_RINGS;
}

// --- Skia elements (render inside a parent <Canvas>) ---

interface PlanetSkiaElementsProps {
  cx: number;
  cy: number;
  radius: number;
  partnershipId: number;
  loadout: SkinLoadout;
}

function getAccessoryType(loadout: SkinLoadout): string | null {
  return loadout.celestial_accessory?.visual_config?.type ?? null;
}

function generateAsteroidPositions(count: number, orbitScale: number, seed: number) {
  const positions: { angle: number; dist: number; size: number }[] = [];
  for (let i = 0; i < count; i++) {
    const base = (i / count) * Math.PI * 2;
    const jitter = (Math.sin(seed + i * 137.5) * 0.3);
    positions.push({
      angle: base + jitter,
      dist: orbitScale + Math.cos(seed + i * 97.3) * 0.15,
      size: 2 + Math.abs(Math.sin(seed + i * 53.7)) * 3,
    });
  }
  return positions;
}

function generateParticlePositions(
  count: number,
  maxOffset: number,
  minSize: number,
  maxSize: number,
  radius: number,
  seed: number,
) {
  const particles: { angle: number; dist: number; size: number }[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.sin(seed + i * 73.1) * 0.4;
    const dist = radius + 5 + Math.abs(Math.sin(seed + i * 137.5)) * maxOffset;
    const size = minSize + Math.abs(Math.cos(seed + i * 53.7)) * (maxSize - minSize);
    particles.push({ angle, dist, size });
  }
  return particles;
}

export function PlanetSkiaElements({ cx, cy, radius, partnershipId, loadout }: PlanetSkiaElementsProps) {
  const planetColors = getColors(partnershipId, loadout);
  const atmosphereLayers = getAtmosphereLayers(loadout, planetColors[1]);
  const rings = getRings(loadout);
  const accessoryType = getAccessoryType(loadout);

  // Atmosphere particles (e.g. Stardust Haze)
  const particleConfig = loadout.atmosphere?.visual_config?.particles as
    | { count: number; max_offset: number; min_size: number; max_size: number; opacity: number; color: string }
    | undefined;

  // Clip atmosphere to only render outside the planet edge
  const atmosphereClip = Skia.Path.Make();
  atmosphereClip.addCircle(cx, cy, radius);

  return (
    <>
      <Group clip={atmosphereClip} invertClip>
        {atmosphereLayers.map((layer, i) => (
          <Circle
            key={`atmo-${i}`}
            cx={cx}
            cy={cy}
            r={radius + layer.radius_offset}
            opacity={layer.opacity}
          >
            <Paint color={layer.color}>
              <Blur blur={layer.blur} />
            </Paint>
          </Circle>
        ))}
      </Group>

      {(accessoryType === null || accessoryType === 'double_rings') && rings.filter((r) => !r.tilt_deg).map((ring, i) => (
        <Oval
          key={`ring-back-${i}`}
          x={cx - radius * (ring.w_scale / 2)}
          y={cy + radius * ring.y_offset - radius * (ring.h_scale / 2)}
          width={radius * ring.w_scale}
          height={radius * ring.h_scale}
          opacity={ring.opacity}
          color={ring.color}
        />
      ))}

      {/* Back tilted rings (Atom Orbits — behind planet) */}
      {accessoryType === 'double_rings' && rings.filter((r) => !!r.tilt_deg).map((ring, i) => {
        const tiltRad = ((ring.tilt_deg ?? 0) * Math.PI) / 180;
        const rw = radius * ring.w_scale;
        const rh = radius * ring.h_scale;
        const rx = cx - rw / 2;
        const ry = cy + radius * ring.y_offset - rh / 2;
        const strokeWidth = radius * (ring.stroke_scale ?? 0.02);
        return (
          <Group key={`ring-tilt-back-${i}`} transform={[{ rotate: tiltRad }]} origin={vec(cx, cy)}>
            <Oval
              x={rx}
              y={ry}
              width={rw}
              height={rh}
              opacity={ring.opacity}
              color={ring.color}
              style="stroke"
              strokeWidth={strokeWidth}
            />
            {ring.beads?.map((bead, j) => {
              const beadRad = (bead.angle_deg * Math.PI) / 180;
              const bx = cx + (rw / 2) * Math.cos(beadRad);
              const by = cy + radius * ring.y_offset + (rh / 2) * Math.sin(beadRad);
              return (
                <Circle
                  key={`bead-back-${i}-${j}`}
                  cx={bx}
                  cy={by}
                  r={radius * bead.size_scale}
                  color={bead.color}
                  opacity={ring.opacity}
                />
              );
            })}
          </Group>
        );
      })}

      {/* Back asteroid belt (behind planet) */}
      {accessoryType === 'asteroid_belt' && generateAsteroidPositions(24, 1.35, partnershipId).map((a, i) => (
        <Circle
          key={`ast-back-${i}`}
          cx={cx + Math.cos(a.angle) * radius * 1.35}
          cy={cy + Math.sin(a.angle) * radius * 1.35 * 0.3}
          r={radius * (0.03 + Math.abs(Math.sin(i * 53.7)) * 0.04)}
          color={'#d4d4d4'}
          opacity={0.45}
        />
      ))}

      <Circle cx={cx} cy={cy} r={radius}>
        <LinearGradient
          start={vec(cx - radius, cy - radius)}
          end={vec(cx + radius, cy + radius)}
          colors={planetColors}
        />
      </Circle>

      {(accessoryType === null || accessoryType === 'double_rings') && rings.filter((r) => !r.tilt_deg).map((ring, i) => (
        <Oval
          key={`ring-front-${i}`}
          x={cx - radius * (ring.w_scale / 2)}
          y={cy + radius * ring.y_offset - radius * (ring.h_scale / 2)}
          width={radius * ring.w_scale}
          height={radius * ring.h_scale}
          opacity={ring.opacity * 0.3}
          color={ring.color}
        />
      ))}

    </>
  );
}

// --- Accessory elements (rendered on a separate layer above spin overlay) ---

export function PlanetAccessoryElements({ cx, cy, radius, partnershipId, loadout }: PlanetSkiaElementsProps) {
  const accessoryType = getAccessoryType(loadout);
  const rings = getRings(loadout);

  const asteroids = accessoryType === 'asteroid_belt'
    ? generateAsteroidPositions(24, 1.35, partnershipId)
    : [];

  return (
    <>
      {/* Double rings (filled) */}
      {accessoryType === 'double_rings' && rings.filter((r) => !r.tilt_deg).map((ring, i) => (
        <Oval
          key={`ring-acc-${i}`}
          x={cx - radius * (ring.w_scale / 2)}
          y={cy + radius * ring.y_offset - radius * (ring.h_scale / 2)}
          width={radius * ring.w_scale}
          height={radius * ring.h_scale}
          opacity={ring.opacity}
          color={ring.color}
        />
      ))}

      {/* Tilted stroke rings with beads (Atom Orbits) */}
      {accessoryType === 'double_rings' && rings.filter((r) => !!r.tilt_deg).map((ring, i) => {
        const tiltRad = ((ring.tilt_deg ?? 0) * Math.PI) / 180;
        const rw = radius * ring.w_scale;
        const rh = radius * ring.h_scale;
        const rx = cx - rw / 2;
        const ry = cy + radius * ring.y_offset - rh / 2;
        const strokeWidth = radius * (ring.stroke_scale ?? 0.02);
        return (
          <Group key={`ring-tilt-${i}`} transform={[{ rotate: tiltRad }]} origin={vec(cx, cy)}>
            <Oval
              x={rx}
              y={ry}
              width={rw}
              height={rh}
              opacity={ring.opacity * 0.4}
              color={ring.color}
              style="stroke"
              strokeWidth={strokeWidth}
            />
            {ring.beads?.map((bead, j) => {
              const beadRad = (bead.angle_deg * Math.PI) / 180;
              const bx = cx + (rw / 2) * Math.cos(beadRad);
              const by = cy + radius * ring.y_offset + (rh / 2) * Math.sin(beadRad);
              return (
                <Circle
                  key={`bead-${i}-${j}`}
                  cx={bx}
                  cy={by}
                  r={radius * bead.size_scale}
                  color={bead.color}
                  opacity={ring.opacity * 0.4}
                />
              );
            })}
          </Group>
        );
      })}

      {accessoryType === 'asteroid_belt' && asteroids.map((a, i) => (
        <Circle
          key={`ast-${i}`}
          cx={cx + Math.cos(a.angle) * radius * 1.35}
          cy={cy + Math.sin(a.angle) * radius * 1.35 * 0.3}
          r={radius * (0.03 + Math.abs(Math.sin(i * 53.7)) * 0.04)}
          color={'#d4d4d4'}
          opacity={0.24}
        />
      ))}

      {accessoryType === 'orbiting_moon' && (
        <Circle
          cx={cx + radius * 1.2}
          cy={cy - radius * 0.4}
          r={radius * 0.22}
          color={'#d4d4d4'}
        />
      )}

      {accessoryType === 'comet_trail' && (
        <>
          {[...Array(8)].map((_, i) => (
            <Circle
              key={`trail-${i}`}
              cx={cx + radius * 1.1 - i * radius * 0.12}
              cy={cy - radius * 0.45 + i * radius * 0.08}
              r={radius * 0.08 * (1 - i * 0.1)}
              color={'#d4d4d4'}
              opacity={0.9 - i * 0.1}
            />
          ))}
          <Circle
            cx={cx + radius * 1.1}
            cy={cy - radius * 0.45}
            r={radius * 0.12}
            color={'#d4d4d4'}
          />
        </>
      )}
    </>
  );
}

// --- Spinning surface texture overlay (View-based) ---

interface PlanetSpinOverlayProps {
  cx: number;
  cy: number;
  radius: number;
  partnershipId: number;
  loadout: SkinLoadout;
}

export function PlanetSpinOverlay({ cx, cy, radius, partnershipId, loadout }: PlanetSpinOverlayProps) {
  const spinRadius = radius * 0.92;
  const planetColors = getColors(partnershipId, loadout);
  const bands = getBands(loadout);

  const rotation = useSharedValue(0);
  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, { duration: 20000, easing: Easing.linear }),
      -1,
      false,
    );
  }, [rotation]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -(rotation.value / 360) * spinRadius * 2 }],
  }));

  return (
    <View
      style={[
        styles.spinMask,
        {
          width: spinRadius * 2,
          height: spinRadius * 2,
          left: cx - spinRadius,
          top: cy - spinRadius,
          borderRadius: spinRadius,
        },
      ]}
    >
      <Animated.View
        style={[
          { width: spinRadius * 4, height: spinRadius * 2 },
          spinStyle,
        ]}
      >
        <Canvas style={{ width: spinRadius * 4, height: spinRadius * 2 }}>
          {bands.map((band, i) => (
            <React.Fragment key={`band-${i}`}>
              <Oval
                x={spinRadius * band.x_pct}
                y={spinRadius * band.y_pct}
                width={spinRadius * band.w_pct}
                height={spinRadius * band.h_pct}
                opacity={band.opacity}
                color={planetColors[band.color_index] ?? planetColors[0]}
              />
              <Oval
                x={spinRadius * 2 + spinRadius * band.x_pct}
                y={spinRadius * band.y_pct}
                width={spinRadius * band.w_pct}
                height={spinRadius * band.h_pct}
                opacity={band.opacity}
                color={planetColors[band.color_index] ?? planetColors[0]}
              />
            </React.Fragment>
          ))}
        </Canvas>
      </Animated.View>
    </View>
  );
}

// --- Full component with its own Canvas (for SkinShopOverlay) ---

interface PlanetViewProps {
  partnershipId: number;
  loadout: SkinLoadout;
  radius: number;
}

export default function PlanetView({ partnershipId, loadout, radius }: PlanetViewProps) {
  const rings = getRings(loadout);
  const planetColors = getColors(partnershipId, loadout);
  const atmosphereLayers = getAtmosphereLayers(loadout, planetColors[1]);

  const maxRingExtent = rings.reduce(
    (max, r) => Math.max(max, r.w_scale / 2, Math.abs(r.y_offset) + r.h_scale / 2),
    0,
  );
  const maxAtmoOffset = atmosphereLayers.reduce(
    (max, l) => Math.max(max, l.radius_offset + l.blur),
    0,
  );
  const padding = Math.ceil(
    Math.max(radius * (maxRingExtent - 1), maxAtmoOffset, radius * 0.65),
  );
  const size = (radius + padding) * 2;
  const cx = size / 2;
  const cy = size / 2;

  const hasAccessory = !!loadout.celestial_accessory;

  const particleConfig = loadout.atmosphere?.visual_config?.particles as
    | { count: number; max_offset: number; min_size: number; max_size: number; opacity: number; color: string }
    | undefined;

  return (
    <View style={{ width: size, height: size }}>
      <Canvas style={{ width: size, height: size }}>
        <PlanetSkiaElements
          cx={cx}
          cy={cy}
          radius={radius}
          partnershipId={partnershipId}
          loadout={loadout}
        />
      </Canvas>
      <PlanetSpinOverlay
        cx={cx}
        cy={cy}
        radius={radius}
        partnershipId={partnershipId}
        loadout={loadout}
      />
      {/* Accessory layer on top of spin overlay */}
      {hasAccessory && (
        <Canvas style={{ position: 'absolute', width: size, height: size }}>
          <PlanetAccessoryElements
            cx={cx}
            cy={cy}
            radius={radius}
            partnershipId={partnershipId}
            loadout={loadout}
          />
        </Canvas>
      )}
      {/* Atmosphere particle layer (separate Canvas so blur doesn't wash them out) */}
      {particleConfig && (
        <Canvas style={{ position: 'absolute', width: size, height: size }}>
          {generateParticlePositions(
            particleConfig.count,
            particleConfig.max_offset,
            particleConfig.min_size,
            particleConfig.max_size,
            radius,
            partnershipId,
          ).map((p, i) => (
            <Circle
              key={`particle-${i}`}
              cx={cx + Math.cos(p.angle) * p.dist}
              cy={cy + Math.sin(p.angle) * p.dist}
              r={p.size}
              color={particleConfig.color}
              opacity={particleConfig.opacity}
            />
          ))}
        </Canvas>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  spinMask: {
    position: 'absolute',
    overflow: 'hidden',
  },
});
