// Ilustrasi es krim berbentuk SVG: dipakai untuk kartu pesanan, ikon level, dan layar hasil.
// Gambar adalah petunjuk utama sehingga anak yang belum lancar membaca tetap bisa bermain.

import { FLAVORS } from '../data/flavors.js';

let uid = 0;
const SPRINKLES = ['#FF5C8A', '#FFD23F', '#4FC3F7', '#7BE06A', '#B07CFF', '#FF9248'];

function defsForFlavors(spec, id) {
  let defs = '';
  const used = new Set(spec.scoops || []);
  used.forEach((fid) => {
    const f = FLAVORS[fid];
    if (!f || !f.stripes) return;
    const stops = f.stripes
      .map((c, i) => {
        const a = (i / f.stripes.length) * 100;
        const b = ((i + 1) / f.stripes.length) * 100;
        return `<stop offset="${a}%" stop-color="${c}"/><stop offset="${b}%" stop-color="${c}"/>`;
      })
      .join('');
    defs += `<linearGradient id="${id}-rb" x1="0" y1="0" x2="1" y2="1">${stops}</linearGradient>`;
  });
  return defs;
}

function scoopColor(fid, id) {
  const f = FLAVORS[fid];
  if (!f) return '#fff';
  return f.stripes ? `url(#${id}-rb)` : f.color;
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function containerSVG(type, id) {
  if (type === 'cup') {
    return {
      rimY: 150,
      back: `<path d="M46 150 L114 150 L103 224 Q80 232 57 224 Z" fill="#fff" stroke="#EAD3DC" stroke-width="3" stroke-linejoin="round"/>
        <clipPath id="${id}-cupclip"><path d="M46 150 L114 150 L103 224 Q80 232 57 224 Z"/></clipPath>
        <g clip-path="url(#${id}-cupclip)" fill="#FFB7CE">
          <rect x="50" y="150" width="9" height="90"/><rect x="68" y="150" width="9" height="90"/>
          <rect x="86" y="150" width="9" height="90"/><rect x="104" y="150" width="9" height="90"/>
        </g>`,
      front: `<ellipse cx="80" cy="150" rx="35" ry="7" fill="none" stroke="#FF97B8" stroke-width="4"/>`,
      firstOffset: 12,
    };
  }
  if (type === 'bowl') {
    return {
      rimY: 150,
      back: `<path d="M26 146 Q28 196 80 200 Q132 196 134 146 Z" fill="#CFEBFF" fill-opacity=".75" stroke="#9CCBEB" stroke-width="3" stroke-linejoin="round"/>
        <rect x="74" y="199" width="12" height="18" rx="4" fill="#CFEBFF" stroke="#9CCBEB" stroke-width="3"/>
        <ellipse cx="80" cy="224" rx="30" ry="7" fill="#FFB7CE" stroke="#FF97B8" stroke-width="2"/>`,
      front: `<ellipse cx="80" cy="146" rx="54" ry="8" fill="none" stroke="#fff" stroke-width="4"/>`,
      firstOffset: 6,
    };
  }
  return {
    rimY: 128,
    back: `<path d="M50 128 L110 128 L80 228 Z" fill="#EDBB72" stroke="#C48A47" stroke-width="3" stroke-linejoin="round"/>
      <clipPath id="${id}-coneclip"><path d="M50 128 L110 128 L80 228 Z"/></clipPath>
      <g clip-path="url(#${id}-coneclip)" stroke="#C48A47" stroke-width="2.5" opacity=".7">
        <path d="M40 140 L120 190 M40 165 L120 215 M40 190 L110 235 M60 128 L120 165 M85 128 L125 150"/>
        <path d="M120 140 L40 190 M120 165 L40 215 M120 190 L50 235 M100 128 L40 165 M75 128 L35 150"/>
      </g>`,
    front: `<ellipse cx="80" cy="128" rx="30" ry="6" fill="#D9A55A" stroke="#C48A47" stroke-width="2"/>`,
    firstOffset: 14,
  };
}

function toppingShapes(types, cx, cy, r) {
  let out = '';
  const total = types.length;
  types.forEach((t, ti) => {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const frac = (i + 0.5) / n;
      const a = (-62 + frac * 124 + (ti % 2 ? 9 : -4) + ((i * 37) % 11) - 5) * (Math.PI / 180);
      const rr = r * (0.82 + (((i * 13 + ti * 7) % 9) / 9) * 0.25);
      const x = cx + Math.sin(a) * rr;
      const y = cy - Math.cos(a) * rr + 3;
      const rot = (i * 53 + ti * 31) % 180;
      switch (t) {
        case 'sprinkles':
          out += `<rect x="${x - 1.8}" y="${y - 5}" width="3.6" height="10" rx="1.8" fill="${SPRINKLES[(i + ti) % 6]}" transform="rotate(${rot} ${x} ${y})"/>`;
          break;
        case 'chips':
          out += `<path d="M${x - 4} ${y + 4} L${x} ${y - 5} L${x + 4} ${y + 4} Z" fill="#4A2C1D" transform="rotate(${rot} ${x} ${y})"/>`;
          break;
        case 'oreo':
          out += `<path d="M${x - 5} ${y - 1} L${x - 2} ${y - 5} L${x + 4} ${y - 3} L${x + 5} ${y + 3} L${x - 1} ${y + 5} Z" fill="${i % 4 === 0 ? '#F1ECE4' : '#2B2B33'}"/>`;
          break;
        case 'nuts':
          out += `<ellipse cx="${x}" cy="${y}" rx="5" ry="3.4" fill="${i % 2 ? '#D9A66B' : '#BE8548'}" transform="rotate(${rot} ${x} ${y})"/>`;
          break;
        case 'marshmallow':
          out += `<rect x="${x - 4.5}" y="${y - 4}" width="9" height="8" rx="3.5" fill="${i % 3 ? '#FFFFFF' : '#FFD2E3'}" stroke="#F0D8E2" stroke-width=".8" transform="rotate(${rot} ${x} ${y})"/>`;
          break;
        case 'strawberrySlice':
          out += `<ellipse cx="${x}" cy="${y}" rx="5.5" ry="4.5" fill="#FF4D6D" transform="rotate(${rot} ${x} ${y})"/><ellipse cx="${x}" cy="${y}" rx="2.4" ry="2" fill="#FFC2CE" transform="rotate(${rot} ${x} ${y})"/>`;
          break;
        default:
          break;
      }
    }
  });
  return total ? out : '';
}

function sauceShape(sauceColors, cx, cy, r) {
  let out = '';
  sauceColors.forEach((color, i) => {
    const y0 = cy - r * (0.35 - i * 0.28);
    out += `<path d="M${cx - r * 0.78} ${y0 + 4} Q${cx - r * 0.45} ${y0 - 14} ${cx - r * 0.15} ${y0 + 6} T${cx + r * 0.35} ${y0 + 4} T${cx + r * 0.8} ${y0 + 2}"
      fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round"/>
      <path d="M${cx - r * 0.4} ${y0 + 2} q1 12 -1 16" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"/>
      <path d="M${cx + r * 0.4} ${y0 + 4} q1 9 0 12" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"/>`;
  });
  return out;
}

function decorationShapes(types, cx, topY, r) {
  let out = '';
  types.forEach((t, i) => {
    switch (t) {
      case 'cherry': {
        const x = cx - (i === 0 ? 2 : 14);
        const y = topY - 9;
        out += `<path d="M${x} ${y - 6} q8 -14 16 -18" fill="none" stroke="#6C8E3A" stroke-width="2.5" stroke-linecap="round"/>
          <circle cx="${x}" cy="${y}" r="10" fill="#E0203F"/><circle cx="${x - 3}" cy="${y - 3}" r="2.6" fill="#fff" opacity=".8"/>`;
        break;
      }
      case 'strawberry': {
        const x = cx + 14;
        const y = topY - 4;
        out += `<path d="M${x - 11} ${y - 8} Q${x} ${y - 14} ${x + 11} ${y - 8} Q${x + 10} ${y + 8} ${x} ${y + 16} Q${x - 10} ${y + 8} ${x - 11} ${y - 8} Z" fill="#FF3F5B"/>
          <path d="M${x - 8} ${y - 10} l4 -6 l4 5 l4 -6 l4 6 l4 -4 l-2 6 z" fill="#5FB760"/>
          <circle cx="${x - 3}" cy="${y}" r="1" fill="#FFE9A0"/><circle cx="${x + 3}" cy="${y + 5}" r="1" fill="#FFE9A0"/><circle cx="${x + 4}" cy="${y - 2}" r="1" fill="#FFE9A0"/>`;
        break;
      }
      case 'wafer':
        out += `<g transform="rotate(24 ${cx + 12} ${topY})"><rect x="${cx + 8}" y="${topY - 44}" width="11" height="48" rx="2.5" fill="#E6C27E" stroke="#C99A55" stroke-width="1.5"/>
          <path d="M${cx + 8} ${topY - 34} h11 M${cx + 8} ${topY - 24} h11 M${cx + 8} ${topY - 14} h11" stroke="#C99A55" stroke-width="1.5"/></g>`;
        break;
      case 'chocStick':
        out += `<g transform="rotate(-22 ${cx - 12} ${topY})"><rect x="${cx - 15}" y="${topY - 50}" width="6" height="54" rx="3" fill="#5A3524"/>
          <rect x="${cx - 15}" y="${topY - 6}" width="6" height="10" rx="3" fill="#F4DDB8"/></g>`;
        break;
      case 'cookie': {
        const x = cx - r + 2;
        const y = topY + r * 0.9;
        out += `<circle cx="${x}" cy="${y}" r="12" fill="#E0A860" stroke="#B9823F" stroke-width="1.5"/>
          <circle cx="${x - 4}" cy="${y - 3}" r="2" fill="#5A3524"/><circle cx="${x + 4}" cy="${y - 1}" r="2" fill="#5A3524"/><circle cx="${x}" cy="${y + 5}" r="2" fill="#5A3524"/>`;
        break;
      }
      default:
        break;
    }
  });
  return out;
}

const SAUCE_COLORS = { chocolate: '#5A3220', strawberry: '#FF3F78', caramel: '#D98E2B' };

/**
 * @param {object} spec  { container, kind, scoops, softSize, toppings, sauces, decorations }
 * @param {{marks?:{wrongScoops?:number[], parts?:string[]}, size?:number}} opts
 */
export function iceCreamSVG(spec, opts = {}) {
  const id = `ic${(uid += 1)}`;
  const c = containerSVG(spec.container, id);
  const R = 27;
  const layers = [];
  let topY = c.rimY;
  let topR = R;
  let topCx = 80;
  let scoopsSvg = '';

  if (spec.kind === 'soft') {
    const tiers = (spec.softSize || 1) + 1;
    let y = c.rimY - 2;
    for (let i = 0; i < tiers; i++) {
      const rx = 31 - i * 6;
      y -= 16;
      scoopsSvg += `<ellipse cx="${80 + (i % 2 ? 2 : -2)}" cy="${y}" rx="${rx}" ry="12" fill="#FFF3D2" stroke="#EBD6A0" stroke-width="2.5"/>`;
    }
    scoopsSvg += `<path d="M${80 - 8} ${y - 6} Q80 ${y - 34} ${80 + 6} ${y - 6} Z" fill="#FFF3D2" stroke="#EBD6A0" stroke-width="2.5"/>`;
    topY = y - 8;
    topR = 20;
    // bintang ukuran
    scoopsSvg += Array.from({ length: spec.softSize || 1 })
      .map((_, i) => `<path transform="translate(${132} ${200 - i * 22}) scale(.9)" d="M0 -9 L2.6 -3 L9 -2.6 L4 1.6 L5.6 8 L0 4.5 L-5.6 8 L-4 1.6 L-9 -2.6 L-2.6 -3 Z" fill="#FFC93C" stroke="#E8A800" stroke-width="1.2"/>`)
      .join('');
  } else {
    const n = spec.scoops.length;
    for (let i = 0; i < n; i++) {
      const cy = c.rimY - c.firstOffset - i * 35;
      const f = FLAVORS[spec.scoops[i]];
      const fill = scoopColor(spec.scoops[i], id);
      const wrong = opts.marks && opts.marks.wrongScoops && opts.marks.wrongScoops.includes(i);
      layers.push(
        `<g>
          <ellipse cx="80" cy="${cy + R * 0.58}" rx="${R * 1.1}" ry="9" fill="${f && !f.stripes ? shade(f.color, -22) : '#C9A5E8'}"/>
          <circle cx="80" cy="${cy}" r="${R}" fill="${fill}" stroke="${f && !f.stripes ? shade(f.color, -34) : '#B58CFF'}" stroke-width="2.5"/>
          <ellipse cx="${80 - 9}" cy="${cy - 10}" rx="7" ry="4.5" fill="#fff" opacity=".45" transform="rotate(-30 ${71} ${cy - 10})"/>
          ${wrong ? `<circle cx="80" cy="${cy}" r="${R + 5}" fill="none" stroke="#FF5A7A" stroke-width="3.5" stroke-dasharray="6 5"/>` : ''}
        </g>`,
      );
      topY = cy;
      topR = R;
    }
    scoopsSvg = layers.join('');
    // sedikit koreksi: topY menunjukkan pusat scoop teratas
    topY -= 0;
  }

  const topCenterY = spec.kind === 'soft' ? topY + 10 : topY;
  const topRadius = spec.kind === 'soft' ? 22 : topR;
  const sauceColors = (spec.sauces || []).map((s) => SAUCE_COLORS[s] || '#5A3220');
  const toppingSvg = toppingShapes(spec.toppings || [], topCx, topCenterY, topRadius);
  const sauceSvg = sauceShape(sauceColors, topCx, topCenterY, topRadius);
  const decoSvg = decorationShapes(spec.decorations || [], topCx, topCenterY - topRadius + 2, topRadius);

  const badge = (opts.marks && opts.marks.parts ? opts.marks.parts : [])
    .filter((p) => p !== 'base')
    .map((p, i) => `<g transform="translate(${18 + i * 24} 24)"><circle r="11" fill="#FF5A7A"/><text y="5" text-anchor="middle" font-size="15" font-weight="700" fill="#fff" font-family="Fredoka, Nunito, sans-serif">!</text></g>`)
    .join('');

  const size = opts.size || 160;
  const h = Math.round((size * 240) / 160);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 240" width="${size}" height="${h}" role="img" aria-label="Ilustrasi pesanan es krim">
    <defs>${defsForFlavors(spec, id)}</defs>
    <ellipse cx="80" cy="233" rx="40" ry="5" fill="#000" opacity=".08"/>
    ${c.back}
    ${scoopsSvg}
    ${c.front}
    ${toppingSvg}
    ${sauceSvg}
    ${decoSvg}
    ${badge}
  </svg>`;
}

/** Ikon bulat kecil untuk level (tanpa bayangan dan dengan viewBox terpotong). */
export function levelIconSVG(spec, size = 64) {
  return iceCreamSVG(spec, { size }).replace('viewBox="0 0 160 240"', 'viewBox="14 18 132 218"');
}
