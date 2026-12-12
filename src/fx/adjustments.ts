import { FX } from '../engine/glsl';
import { LIB_B } from './libB';
import { col, f, sel, type FxModule, type ShaderDef } from './params';

/** 단일 패스 조정. 각 모듈은 입력 base와 결과 c 사이의 계산만 정의한다. */
export function adjustment(def: ShaderDef, body: string, helpers = '', history = false): FxModule {
  return {
    def,
    source: {
      history,
      main: `${FX}${LIB_B}
${def.params.map((p) => `uniform float u_${p.key};`).join('\n')}
${def.colors.map((p) => `uniform vec3 u_${p.key};`).join('\n')}
${helpers}
void main() {
  vec3 base = texture(u_tex, v_uv).rgb;
  vec3 c = base;
  ${body}
  o = vec4(mix(base, clamp(c, 0.0, 1.0), u_mix), 1.0);
}`,
    },
  };
}

export const exposure = adjustment({
  kind: 'exposure', cat: 'color', label: 'Exposure / Contrast',
  blurb: 'Adjust exposure in stops and shape the tonal range',
  params: [
    f('ev', 'Exposure EV', -5, 5, 0.25), f('contrast', 'Contrast', -1, 1, 0.1),
    f('highlights', 'Highlights', -1, 1, 0), f('shadows', 'Shadows', -1, 1, 0),
    f('blacks', 'Blacks', -1, 1, 0), f('whites', 'Whites', -1, 1, 0),
  ], colors: [],
}, `
  float y = luma(c);
  // 약식 sRGB 전송함수로 선형 광량에 EV를 적용한다.
  c *= exp2(u_ev / 2.2);
  c = (c - 0.5) * (1.0 + u_contrast) + 0.5;
  c += 0.4 * (u_shadows * (1.0 - smoothstep(0.08, 0.55, y)) + u_highlights * smoothstep(0.45, 0.92, y));
  c += 0.3 * (u_blacks * (1.0 - smoothstep(0.0, 0.25, y)) + u_whites * smoothstep(0.75, 1.0, y));
`);

export const levels = adjustment({
  kind: 'levels', cat: 'color', label: 'Curves / Levels',
  blurb: 'Set the black and white points and adjust midtones per channel',
  params: [
    sel('channel', 'Channel', ['RGB', 'Luma', 'Red', 'Green', 'Blue']),
    f('inBlack', 'Input Black', 0, 1, 0.03), f('inWhite', 'Input White', 0, 1, 0.97),
    f('lift', 'Lift', -1, 1, 0), f('gamma', 'Gamma', 0.1, 4, 1), f('gain', 'Gain', 0, 4, 1),
    f('curve', 'S-Curve', -1, 1, 0), f('outBlack', 'Output Black', 0, 1, 0), f('outWhite', 'Output White', 0, 1, 1),
  ], colors: [],
}, `
  int channel = int(u_channel);
  float y = luma(c);
  vec3 x = channel == 1 ? vec3(y) : c;
  x = clamp((x - u_inBlack) / max(u_inWhite - u_inBlack, 0.001), 0.0, 1.0);
  x = pow(max(vec3(0.0), x + u_lift * (1.0 - x)), vec3(1.0 / max(0.01, u_gamma)));
  x = mix(x, smoothstep(vec3(0.0), vec3(1.0), x), u_curve);
  x = mix(vec3(u_outBlack), vec3(u_outWhite), clamp(x * u_gain, 0.0, 1.0));
  if (channel == 0) c = x;
  else if (channel == 1) c = setLumB(c, x.r);
  else { int i = clamp(channel - 2, 0, 2); c[i] = x[i]; }
`);

const saturation = [f('saturation', 'Saturation', 0, 2, 1), f('vibrance', 'Vibrance', -1, 1, 0.25)];
const SAT = `
  float v = 1.0 + u_vibrance * (1.0 - clamp(satB(c), 0.0, 1.0));
  c = mix(vec3(luma(c)), c, u_saturation * v);
`;
export const HUE = `
vec3 hueRotate(vec3 c, float degrees) {
  vec3 axis = vec3(0.577350269);
  float a = radians(degrees);
  return c * cos(a) + cross(axis, c) * sin(a) + axis * dot(axis, c) * (1.0 - cos(a));
}`;

export const hueSat = adjustment({
  kind: 'hueSat', cat: 'color', label: 'Hue / Saturation / Vibrance',
  blurb: 'Rotate hue and selectively boost muted colors',
  params: [f('hue', 'Hue', -180, 180, 15, 1, '°'), ...saturation], colors: [],
}, `c = hueRotate(c, u_hue);${SAT}`, HUE);

export const grade = adjustment({
  kind: 'grade', cat: 'color', label: 'Color Grade',
  blurb: 'Balance white and tint shadows and highlights independently',
  params: [
    f('temperature', 'Temperature', -1, 1, 0), f('tint', 'Tint', -1, 1, 0),
    f('split', 'Split Toning', 0, 1, 0.35), f('balance', 'Tone Balance', -1, 1, 0),
    ...saturation,
  ], colors: [col('low', 'Shadow Tone', '#2575a3'), col('high', 'Highlight Tone', '#ffbc69')],
}, `
  c *= vec3(1.0) + vec3(0.32, 0.0, -0.32) * u_temperature + vec3(0.12, -0.2, 0.12) * u_tint;
  float y = luma(c);
  vec3 tone = mix(u_low, u_high, smoothstep(0.1, 0.9, y + 0.45 * u_balance));
  c += (tone - luma(tone)) * u_split * 4.0 * y * (1.0 - y);
  ${SAT}
`);
