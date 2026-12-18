// Koordinat dunia 3D yang dipakai bersama oleh seluruh objek dan sistem.
// Sumbu: x = kanan, y = atas, z = menuju kamera (pemain berada di sisi z positif).

export const LAYOUT = {
  counterY: 1.0, // tinggi permukaan meja
  counterBackZ: -3.3,
  counterFrontZ: 4.9,
  spot: { x: 0, z: 0.1 }, // area pembuatan es krim
  tray: { x: 0, z: -2.35 }, // area pelayanan (nampan)
  machine: { x: 0, z: -2.1 }, // badan mesin soft serve
  shelfZ: 3.1, // baris rak depan (freezer, wadah, topping, saus, dekorasi)
  customerStand: { x: 0, z: -5.0 },
  customerStandSoftX: -4.4, // pelanggan bergeser ke kiri agar mesin soft serve terlihat
  customerEnterX: -11,
  customerExitX: 11,
};

/** Gaya scoop: radius bola dan jarak antar-scoop. */
export const SCOOP = {
  R: 0.6,
  spacing: 0.88,
};
