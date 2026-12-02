var VENUES_DB = [
  {
    id: 'venue_rooftop',
    name: 'Rooftop Indie Lounge',
    type: 'outdoor',
    capacity: 250,
    rentalCost: 3500000,
    minReputation: 1.0,
    dimensions: { w: 18, d: 24 },
    desc: 'Venue intim untuk gigs akustik dan showcase band lokal.'
  },
  {
    id: 'venue_hall',
    name: 'Balai Sarbini Concert Hall',
    type: 'indoor',
    capacity: 1200,
    rentalCost: 15000000,
    minReputation: 1.6,
    dimensions: { w: 26, d: 36 },
    desc: 'Gedung indoor ber-AC dengan akustik prima, bebas gangguan hujan.'
  },
  {
    id: 'venue_park',
    name: 'Senayan Festival Park',
    type: 'outdoor',
    capacity: 5000,
    rentalCost: 48000000,
    minReputation: 2.5,
    dimensions: { w: 42, d: 56 },
    desc: 'Lapangan terbuka luas untuk festival musik multi-genre.'
  },
  {
    id: 'venue_stadium',
    name: 'Gelora Mega Stadium',
    type: 'stadium',
    capacity: 25000,
    rentalCost: 185000000,
    minReputation: 3.8,
    dimensions: { w: 68, d: 88 },
    desc: 'Stadion utama berkapasitas puluhan ribu penonton untuk tur dunia.'
  }
];

export { VENUES_DB };
