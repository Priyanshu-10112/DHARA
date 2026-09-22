// Central image registry — local copies in public/images/ (downloaded from
// Wikimedia Commons, free/CC-licensed). Hotlink fallbacks included but
// local files load instantly and never 404.
const local = (fname) => `/images/${fname}`;
const commons = (name) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(name)}?width=1400`;

export const IMAGES = {
  // Official Government of India symbols
  emblem: 'https://upload.wikimedia.org/wikipedia/commons/5/55/Emblem_of_India.svg',
  chakra: 'https://upload.wikimedia.org/wikipedia/commons/1/17/Ashoka_Chakra.svg',
  dharaLogo: local('dhara-logo.png'),

  // Land / farmland / village imagery — LOCAL (fast, reliable)
  paddy: local('Paddy_fields_in_India_sm.jpg'),
  farmlandVillage: local('hero-farmland.jpg'),  // best village shot
  farmlandTargaon: local('hero-farmland.jpg'),
  farmlandTargaon6: local('hero-farmland.jpg'),
  farmlandTargaon9: local('hero-farmland.jpg'), // hero background

  // Public infrastructure acquired for (highways, railways, dams, urban) — LOCAL
  indiaGate: local('India_Gate_in_New_Delhi_03-2016_sm.jpg'),
  parliament: local('New_Delhi_government_block_03-2016_img3_sm.jpg'),
  nirmanBhawan: local('nirman-bhawan.webp'),
  rashtrapatiBhavan: commons('Rashtrapati_Bhavan_(Delhi).jpg'),
  railway: commons('Chennai_Central_Railway_Station.jpg'),
  tehriDam: local('Tehri_Dam_sm.jpg'),
  metturDam: commons('Mettur_Dam.jpg'),
  mahatmaGandhiSetu: commons('Mahatma_Gandhi_Setu.jpg'),
  solarPanels: commons('Solar_panels_in_India.jpg'),

  // Hotlink fallbacks (used if local missing)
  _fallback: {
    paddy: 'https://upload.wikimedia.org/wikipedia/commons/e/e0/Paddy_fields_in_India.jpg',
    farmlandVillage: 'https://upload.wikimedia.org/wikipedia/commons/1/1f/A_farmland_in_a_village%2C_India_%282017%29.jpg',
    indiaGate: commons('India_Gate_in_New_Delhi_03-2016.jpg'),
    parliament: commons('New_Delhi_government_block_03-2016_img3.jpg'),
    tehriDam: commons('Tehri_Dam.jpg'),
  }
};
