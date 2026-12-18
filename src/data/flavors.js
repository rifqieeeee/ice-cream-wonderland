// Data rasa es krim. Setiap rasa punya warna yang mudah dibedakan.

export const FLAVORS = {
  vanilla: { id: 'vanilla', name: 'Vanila', color: '#FFF1C8', accent: '#F3DA94', speck: '#E8C878' },
  chocolate: { id: 'chocolate', name: 'Cokelat', color: '#8A5535', accent: '#6B3E25', speck: '#4E2B18' },
  strawberry: { id: 'strawberry', name: 'Stroberi', color: '#FF86AE', accent: '#FF5F93', speck: '#FFD0E0' },
  matcha: { id: 'matcha', name: 'Matcha', color: '#A6D060', accent: '#86B440', speck: '#D4EDA4' },
  blueberry: { id: 'blueberry', name: 'Blueberry', color: '#8794FF', accent: '#6676F0', speck: '#C9D0FF' },
  mango: { id: 'mango', name: 'Mangga', color: '#FFA82E', accent: '#F58B0A', speck: '#FFD688' },
  mint: { id: 'mint', name: 'Mint', color: '#7FE6D2', accent: '#55CDB8', speck: '#C9F7EE' },
  rainbow: {
    id: 'rainbow',
    name: 'Pelangi',
    color: '#FF9BD0',
    accent: '#B58CFF',
    speck: '#FFFFFF',
    stripes: ['#FF6B6B', '#FFB347', '#FFE066', '#7BE0A0', '#6CC4FF', '#B58CFF'],
  },
};

export const FLAVOR_IDS = Object.keys(FLAVORS);

export function flavorName(id) {
  return FLAVORS[id] ? FLAVORS[id].name : id;
}
