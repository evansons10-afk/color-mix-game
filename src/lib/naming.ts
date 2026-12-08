import { hexToRgb, oklabDistance, rgbToHsl } from './colorMath';
import type { Rgb } from '../types';

/** Compact built-in named-colour list (CSS colour names, subset). */
const NAMED: [string, string][] = [
  ['Black', '#000000'], ['White', '#FFFFFF'], ['Silver', '#C0C0C0'], ['Gray', '#808080'],
  ['Red', '#FF0000'], ['Maroon', '#800000'], ['Crimson', '#DC143C'], ['Firebrick', '#B22222'],
  ['IndianRed', '#CD5C5C'], ['Salmon', '#FA8072'], ['LightSalmon', '#FFA07A'], ['Coral', '#FF7F50'],
  ['Tomato', '#FF6347'], ['OrangeRed', '#FF4500'], ['DarkOrange', '#FF8C00'], ['Orange', '#FFA500'],
  ['Gold', '#FFD700'], ['Yellow', '#FFFF00'], ['Khaki', '#F0E68C'], ['LemonChiffon', '#FFFACD'],
  ['Olive', '#808000'], ['OliveDrab', '#6B8E23'], ['YellowGreen', '#9ACD32'], ['LimeGreen', '#32CD32'],
  ['Lime', '#00FF00'], ['Green', '#008000'], ['DarkGreen', '#006400'], ['ForestGreen', '#228B22'],
  ['SeaGreen', '#2E8B57'], ['MediumSeaGreen', '#3CB371'], ['SpringGreen', '#00FF7F'], ['Aquamarine', '#7FFFD4'],
  ['Turquoise', '#40E0D0'], ['MediumTurquoise', '#48D1CC'], ['Teal', '#008080'], ['DarkCyan', '#008B8B'],
  ['Cyan', '#00FFFF'], ['LightCyan', '#E0FFFF'], ['PowderBlue', '#B0E0E6'], ['SkyBlue', '#87CEEB'],
  ['LightSkyBlue', '#87CEFA'], ['DeepSkyBlue', '#00BFFF'], ['DodgerBlue', '#1E90FF'], ['CornflowerBlue', '#6495ED'],
  ['RoyalBlue', '#4169E1'], ['SteelBlue', '#4682B4'], ['Blue', '#0000FF'], ['MediumBlue', '#0000CD'],
  ['DarkBlue', '#00008B'], ['Navy', '#000080'], ['MidnightBlue', '#191970'], ['Lavender', '#E6E6FA'],
  ['Thistle', '#D8BFD8'], ['Plum', '#DDA0DD'], ['Violet', '#EE82EE'], ['Orchid', '#DA70D6'],
  ['MediumOrchid', '#BA55D3'], ['DarkOrchid', '#9932CC'], ['DarkViolet', '#9400D3'], ['BlueViolet', '#8A2BE2'],
  ['Purple', '#800080'], ['MediumPurple', '#9370DB'], ['SlateBlue', '#6A5ACD'], ['DarkSlateBlue', '#483D8B'],
  ['Magenta', '#FF00FF'], ['Fuchsia', '#FF00FF'], ['DeepPink', '#FF1493'], ['HotPink', '#FF69B4'],
  ['Pink', '#FFC0CB'], ['LightPink', '#FFB6C1'], ['PaleVioletRed', '#DB7093'], ['MediumVioletRed', '#C71585'],
  ['Brown', '#A52A2A'], ['Sienna', '#A0522D'], ['Chocolate', '#D2691E'], ['Peru', '#CD853F'],
  ['Tan', '#D2B48C'], ['Wheat', '#F5DEB3'], ['Beige', '#F5F5DC'], ['Ivory', '#FFFFF0'],
  ['AntiqueWhite', '#FAEBD7'], ['Linen', '#FAF0E6'], ['Bisque', '#FFE4C4'], ['PeachPuff', '#FFDAB9'],
  ['BlanchedAlmond', '#FFEBCD'], ['Moccasin', '#FFE4B5'], ['NavajoWhite', '#FFDEAD'], ['Cornsilk', '#FFF8DC'],
  ['GreenYellow', '#ADFF2F'], ['Chartreuse', '#7FFF00'], ['PaleGreen', '#98FB98'], ['LightGreen', '#90EE90'],
  ['DarkSeaGreen', '#8FBC8F'], ['LightSeaGreen', '#20B2AA'], ['CadetBlue', '#5F9EA0'], ['DarkTurquoise', '#00CED1'],
  ['Aquamarine2', '#7FFFD4'], ['LightSteelBlue', '#B0C4DE'], ['SlateGray', '#708090'], ['LightSlateGray', '#778899'],
  ['DimGray', '#696969'], ['DarkGray', '#A9A9A9'], ['LightGray', '#D3D3D3'], ['Gainsboro', '#DCDCDC'],
  ['RosyBrown', '#BC8F8F'], ['SandyBrown', '#F4A460'], ['Goldenrod', '#DAA520'], ['DarkGoldenrod', '#B8860B'],
  ['PaleGoldenrod', '#EEE8AA'], ['DarkKhaki', '#BDB76B'], ['Lavender2', '#E6E6FA'], ['MediumSlateBlue', '#7B68EE'],
  ['RebeccaPurple', '#663399'], ['Crimson2', '#DC143C'],
];
const NAMED_RGB: [string, Rgb][] = Array.from(new Map(NAMED.map(([n, h]) => [n.replace(/[0-9]$/, ''), h])).entries())
  .map(([n, h]) => [n, hexToRgb(h)] as [string, Rgb]);

function title(name: string): string {
  return name.replace(/([a-z])([A-Z])/g, '$1 $2');
}

function descriptor(rgb: Rgb): string {
  const { h, s, l } = rgbToHsl(rgb);
  if (s < 0.1) {
    if (l < 0.25) return 'Smoky';
    if (l > 0.8) return 'Pale';
    return 'Dusty';
  }
  if (l < 0.22) return 'Midnight';
  if (l < 0.38 && s < 0.55) return 'Dusky';
  if (l > 0.78) return 'Pastel';
  if (s > 0.8 && l > 0.35 && l < 0.68) return 'Electric';
  if (s > 0.55) return 'Vivid';
  if (h >= 10 && h < 45) return 'Fiery';
  if (h >= 45 && h < 75) return 'Sunny';
  if (h >= 75 && h < 160) return 'Verdant';
  if (h >= 160 && h < 205) return 'Lagoon';
  if (h >= 205 && h < 260) return 'Serene';
  if (h >= 260 && h < 320) return 'Royal';
  return 'Velvet';
}

/** Nearest named colour; exact-ish matches keep the name, others get a generated descriptor. */
export function nameColor(rgb: Rgb): string {
  let bestName = 'Mystery';
  let bestDist = Infinity;
  for (const [name, named] of NAMED_RGB) {
    const d = oklabDistance(rgb, named);
    if (d < bestDist) { bestDist = d; bestName = name; }
  }
  const base = title(bestName);
  if (bestDist < 0.025) return base; // effectively an exact match
  return `${descriptor(rgb)} ${base}`;
}
