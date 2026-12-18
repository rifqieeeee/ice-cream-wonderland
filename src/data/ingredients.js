// Data wadah, topping, saus, dan dekorasi. Nama dalam Bahasa Indonesia.

export const PALETTE = {
  cream: '#FFF4DE',
  pink: '#FFB7CE',
  mint: '#B8E8D0',
  lavender: '#DCC8FF',
  sky: '#BCE4FA',
  brown: '#795548',
};

export const CONTAINERS = {
  cone: { id: 'cone', name: 'Cone Wafel', color: '#EDBB72' },
  cup: { id: 'cup', name: 'Cup', color: '#FFFFFF' },
  bowl: { id: 'bowl', name: 'Mangkuk Sundae', color: '#DDF2FF' },
};

export const TOPPINGS = {
  chips: { id: 'chips', name: 'Choco Chips', color: '#4A2C1D' },
  sprinkles: { id: 'sprinkles', name: 'Meses Warna-warni', color: '#FF6B9D' },
  oreo: { id: 'oreo', name: 'Remah Oreo', color: '#2B2B33' },
  nuts: { id: 'nuts', name: 'Kacang Cincang', color: '#D7A86E' },
  marshmallow: { id: 'marshmallow', name: 'Marshmallow Mini', color: '#FFF6FA' },
  strawberrySlice: { id: 'strawberrySlice', name: 'Irisan Stroberi', color: '#FF4D6D' },
};

export const SAUCES = {
  chocolate: { id: 'chocolate', name: 'Saus Cokelat', color: '#5A3220' },
  strawberry: { id: 'strawberry', name: 'Saus Stroberi', color: '#FF3F78' },
  caramel: { id: 'caramel', name: 'Saus Karamel', color: '#D98E2B' },
};

export const DECORATIONS = {
  wafer: { id: 'wafer', name: 'Stik Wafer', color: '#E6C27E' },
  cherry: { id: 'cherry', name: 'Ceri', color: '#E0203F' },
  strawberry: { id: 'strawberry', name: 'Stroberi', color: '#FF4D5E' },
  chocStick: { id: 'chocStick', name: 'Stik Cokelat', color: '#5A3524' },
  cookie: { id: 'cookie', name: 'Kue Mini', color: '#E0A860' },
};

export const TOPPING_IDS = Object.keys(TOPPINGS);
export const SAUCE_IDS = Object.keys(SAUCES);
export const DECORATION_IDS = Object.keys(DECORATIONS);
export const CONTAINER_IDS = Object.keys(CONTAINERS);

/** Ambil nama item dari kategori manapun. */
export function itemName(category, id) {
  const table = { containers: CONTAINERS, toppings: TOPPINGS, sauces: SAUCES, decorations: DECORATIONS }[category];
  return table && table[id] ? table[id].name : id;
}

export const SOFT_SIZES = {
  1: 'kecil',
  2: 'sedang',
  3: 'besar',
};
