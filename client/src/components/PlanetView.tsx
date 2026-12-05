import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Canvas,
  Circle,
  LinearGradient,
  RadialGradient,
  vec,
  Blur,
  Paint,
  Oval,
  Rect,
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
    { radius_offset: 30, opacity: 0.15, blur: 25, color: fallbackColor },
    { radius_offset: 15, opacity: 0.2, blur: 12, color: fallbackColor },
  ];
}

interface RingDef {
  w_scale: number;
  h_scale: number;
  y_offset: number;
  opacity: number;
  color: string;
}

const DEFAULT_RINGS: RingDef[] = [
  { w_scale: 3.1, h_scale: 0.3, y_offset: -0.15, opacity: 0.5, color: 'rgba(255, 255, 255, 0.6)' },
  { w_scale: 2.9, h_scale: 0.22, y_offset: 0.05, opacity: 0.4, color: 'rgba(255, 255, 255, 0.5)' },
];

function getRings(loadout: SkinLoadout): RingDef[] {
  const config = loadout.celestial_accessory?.visual_config;
  if (config?.rings) {
    return config.rings;
  }
  return DEFAULT_RINGS;
}

interface PlanetViewProps {
  partnershipId: number;
  loadout: SkinLoadout;
  radius: number;
  bgColor?: string;
}

export default function PlanetView({ partnershipId, loadout, radius, bgColor = '#0a0a1a' }: PlanetViewProps) {
  const padding = 40;
  const size = (radius + padding) * 2;
  const cx = size / 2;
  const cy = size / 2;
  const spinRadius = radius * 0.92;

  const planetColors = getColors(partnershipId, loadout);
  const bands = getBands(loadout);
  const atmosphereLayers = getAtmosphereLayers(loadout, planetColors[1]);
  const rings = getRings(loadout);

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
    <View style={{ width: size, height: size }}>
      <Canvas style={{ width: size, height: size }}>
        {/* Atmospheric glow */}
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

        {/* Rings — back half */}
        {rings.map((ring, i) => (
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

        {/* Planet body */}
        <Circle cx={cx} cy={cy} r={radius}>
          <LinearGradient
            start={vec(cx - radius, cy - radius)}
            end={vec(cx + radius, cy + radius)}
            colors={planetColors}
          />
        </Circle>

        {/* Rings — front half (overlay) */}
        {rings.map((ring, i) => (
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

        {/* Vignette — fades edges into background */}
        <Rect x={0} y={0} width={size} height={size}>
          <RadialGradient
            c={vec(cx, cy)}
            r={size / 2}
            colors={['transparent', 'transparent', bgColor]}
            positions={[0, 0.65, 1]}
          />
        </Rect>
      </Canvas>

      {/* Spinning surface texture */}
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
                {/* Tile 1 */}
                <Oval
                  x={spinRadius * band.x_pct}
                  y={spinRadius * band.y_pct}
                  width={spinRadius * band.w_pct}
                  height={spinRadius * band.h_pct}
                  opacity={band.opacity}
                  color={planetColors[band.color_index] ?? planetColors[0]}
                />
                {/* Tile 2 (seamless loop) */}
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
    </View>
  );
}

const styles = StyleSheet.create({
  spinMask: {
    position: 'absolute',
    overflow: 'hidden',
  },
});
