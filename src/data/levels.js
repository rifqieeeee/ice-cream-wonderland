// Definisi delapan level. Pesanan L1-L7 ditulis tangan (data-driven) agar tiap level
// punya mekanik berbeda; L8 dihasilkan acak oleh OrderSystem dari mekanik yang sudah dipelajari.

import { FLAVOR_IDS } from './flavors.js';
import { TOPPING_IDS, SAUCE_IDS, DECORATION_IDS } from './ingredients.js';

/** Pesanan scoop. */
const scoopOrder = (container, scoops, x = {}) => ({
  container,
  kind: 'scoop',
  scoops,
  softSize: 0,
  toppings: x.t || [],
  sauces: x.s || [],
  decorations: x.d || [],
});

/** Pesanan soft serve (ukuran 1 = kecil, 2 = sedang, 3 = besar). */
const softOrder = (container, size, x = {}) => ({
  container,
  kind: 'soft',
  scoops: [],
  softSize: size,
  toppings: x.t || [],
  sauces: x.s || [],
  decorations: x.d || [],
});

export const LEVELS = [
  {
    id: 1,
    name: 'Es Krim Pertamaku',
    mechanic: 'Ambil scoop',
    containers: ['cone'],
    flavors: ['vanilla'],
    toppings: [],
    sauces: [],
    decorations: [],
    soft: false,
    maxScoops: 1,
    tutorial: 'scoop',
    icon: scoopOrder('cone', ['vanilla']),
    orders: [
      scoopOrder('cone', ['vanilla']),
      scoopOrder('cone', ['vanilla']),
      scoopOrder('cone', ['vanilla']),
    ],
  },
  {
    id: 2,
    name: 'Rasa Pelangi',
    mechanic: 'Pilih rasa',
    containers: ['cone'],
    flavors: ['vanilla', 'chocolate', 'strawberry', 'mango'],
    toppings: [],
    sauces: [],
    decorations: [],
    soft: false,
    maxScoops: 1,
    tutorial: 'flavor',
    icon: scoopOrder('cone', ['strawberry']),
    orders: [
      scoopOrder('cone', ['strawberry']),
      scoopOrder('cone', ['chocolate']),
      scoopOrder('cone', ['mango']),
      scoopOrder('cone', ['vanilla']),
    ],
  },
  {
    id: 3,
    name: 'Dua Scoop',
    mechanic: 'Susun scoop',
    containers: ['cone'],
    flavors: ['vanilla', 'chocolate', 'strawberry', 'mango', 'matcha'],
    toppings: [],
    sauces: [],
    decorations: [],
    soft: false,
    maxScoops: 3,
    tutorial: 'stack',
    icon: scoopOrder('cone', ['chocolate', 'strawberry']),
    orders: [
      scoopOrder('cone', ['strawberry', 'vanilla']),
      scoopOrder('cone', ['vanilla', 'strawberry']),
      scoopOrder('cone', ['chocolate', 'mango', 'vanilla']),
      scoopOrder('cone', ['matcha', 'strawberry', 'chocolate']),
    ],
  },
  {
    id: 4,
    name: 'Pesta Topping',
    mechanic: 'Taburan topping',
    containers: ['cone'],
    flavors: ['vanilla', 'chocolate', 'strawberry', 'mango'],
    toppings: ['sprinkles', 'chips', 'oreo'],
    sauces: [],
    decorations: [],
    soft: false,
    maxScoops: 2,
    tutorial: 'topping',
    icon: scoopOrder('cone', ['vanilla', 'strawberry'], { t: ['sprinkles'] }),
    orders: [
      scoopOrder('cone', ['vanilla'], { t: ['sprinkles'] }),
      scoopOrder('cone', ['strawberry', 'vanilla'], { t: ['chips'] }),
      scoopOrder('cone', ['chocolate'], { t: ['oreo'] }),
      scoopOrder('cone', ['mango', 'strawberry'], { t: ['sprinkles', 'chips'] }),
      scoopOrder('cone', ['vanilla', 'chocolate'], { t: ['oreo', 'sprinkles'] }),
    ],
  },
  {
    id: 5,
    name: 'Waktu Sundae',
    mechanic: 'Tuang saus',
    containers: ['cup', 'bowl'],
    flavors: ['vanilla', 'chocolate', 'strawberry', 'mango', 'mint'],
    toppings: ['sprinkles', 'chips', 'oreo', 'nuts', 'marshmallow'],
    sauces: ['chocolate', 'strawberry', 'caramel'],
    decorations: [],
    soft: false,
    maxScoops: 3,
    tutorial: 'sauce',
    icon: scoopOrder('bowl', ['strawberry', 'vanilla'], { s: ['chocolate'] }),
    orders: [
      scoopOrder('cup', ['vanilla', 'chocolate'], { s: ['chocolate'] }),
      scoopOrder('bowl', ['mint', 'vanilla', 'strawberry'], { s: ['strawberry'], t: ['sprinkles'] }),
      scoopOrder('cup', ['mango'], { s: ['caramel'], t: ['nuts'] }),
      scoopOrder('bowl', ['chocolate', 'strawberry'], { s: ['chocolate'], t: ['marshmallow'] }),
      scoopOrder('bowl', ['vanilla', 'mango', 'mint'], { s: ['caramel'], t: ['oreo', 'sprinkles'] }),
    ],
  },
  {
    id: 6,
    name: 'Pabrik Soft Serve',
    mechanic: 'Mesin soft serve',
    containers: ['cone', 'cup'],
    flavors: [],
    toppings: [],
    sauces: [],
    decorations: [],
    soft: true,
    maxScoops: 0,
    tutorial: 'soft',
    icon: softOrder('cone', 3),
    orders: [
      softOrder('cone', 1),
      softOrder('cone', 2),
      softOrder('cup', 2),
      softOrder('cone', 3),
      softOrder('cup', 3),
    ],
  },
  {
    id: 7,
    name: 'Es Krim Kreatif',
    mechanic: 'Hias es krim',
    containers: ['cone', 'cup', 'bowl'],
    flavors: ['vanilla', 'chocolate', 'strawberry', 'mango', 'matcha', 'blueberry', 'mint', 'rainbow'],
    toppings: TOPPING_IDS.slice(),
    sauces: SAUCE_IDS.slice(),
    decorations: DECORATION_IDS.slice(),
    soft: false,
    maxScoops: 3,
    tutorial: 'decoration',
    icon: scoopOrder('cup', ['blueberry', 'mint'], { s: ['strawberry'], d: ['cherry'] }),
    orders: [
      scoopOrder('cone', ['strawberry', 'vanilla'], { d: ['cherry'] }),
      scoopOrder('cup', ['mint', 'chocolate'], { s: ['chocolate'], d: ['wafer'] }),
      scoopOrder('bowl', ['blueberry', 'vanilla', 'strawberry'], { s: ['strawberry'], t: ['sprinkles'], d: ['cherry'] }),
      scoopOrder('cone', ['rainbow', 'mango'], { t: ['marshmallow'], d: ['chocStick'] }),
      scoopOrder('cup', ['matcha', 'vanilla'], { s: ['caramel'], t: ['nuts'], d: ['cookie'] }),
      scoopOrder('bowl', ['chocolate', 'mint', 'strawberry'], {
        s: ['chocolate'],
        t: ['chips', 'strawberrySlice'],
        d: ['strawberry', 'wafer'],
      }),
    ],
  },
  {
    id: 8,
    name: 'Master Es Krim',
    mechanic: 'Pesanan acak',
    containers: ['cone', 'cup', 'bowl'],
    flavors: FLAVOR_IDS.slice(),
    toppings: TOPPING_IDS.slice(),
    sauces: SAUCE_IDS.slice(),
    decorations: DECORATION_IDS.slice(),
    soft: true,
    maxScoops: 3,
    tutorial: null,
    icon: scoopOrder('cone', ['rainbow', 'strawberry', 'mint'], { d: ['cherry'] }),
    customers: 8,
    random: true,
    orders: [],
  },
];

export function getLevel(id) {
  return LEVELS.find((l) => l.id === id) || LEVELS[0];
}

export function levelCustomerCount(level) {
  return level.random ? level.customers : level.orders.length;
}

export const TOTAL_LEVELS = LEVELS.length;
