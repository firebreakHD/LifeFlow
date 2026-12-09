export const poiLabels = Object.freeze({
  school: 'Schule / Bildung',
  supermarket: 'Lebensmittel / Supermarkt',
  doctor: 'Arzt / Gesundheit',
  pharmacy: 'Apotheke',
  sport: 'Sport / Sportanlage',
  food: 'Essen / Café / Bäckerei',
  coffee: 'Café / Bäckerei',
  shop: 'Geschäfte',
  hair: 'Friseur / Beauty',
  fun: 'Unterhaltung',
  fuel: 'Tankstelle',
  transport: 'Verkehr / Parken',
  bank: 'Bank / Geldautomat',
  park: 'Park / Natur',
});

export const categoryLabels = Object.freeze({
  ...poiLabels, health: 'Apotheke / Arzt', home: 'Zuhause', heart: 'Date',
  gift: 'Geschenk', other: 'Sonstiges',
});

const osmCategories = {
  amenity: {
    school: 'school', college: 'school', university: 'school', kindergarten: 'school',
    pharmacy: 'pharmacy', doctors: 'doctor', dentist: 'doctor', hospital: 'doctor',
    clinic: 'doctor', veterinary: 'doctor',
    fuel: 'fuel', charging_station: 'fuel',
    restaurant: 'food', fast_food: 'food', food_court: 'food', bar: 'food',
    pub: 'food', ice_cream: 'food', cafe: 'coffee',
    cinema: 'fun', theatre: 'fun', nightclub: 'fun', arts_centre: 'fun', community_centre: 'fun',
    parking: 'transport', bus_station: 'transport', bicycle_parking: 'transport',
    bank: 'bank', atm: 'bank',
  },
  shop: {
    supermarket: 'supermarket', convenience: 'supermarket', greengrocer: 'supermarket',
    grocery: 'supermarket', discount: 'supermarket', bakery: 'coffee', pastry: 'coffee',
    hairdresser: 'hair', barber: 'hair', beauty: 'hair', cosmetics: 'hair',
  },
  leisure: {
    sports_centre: 'sport', fitness_centre: 'sport', swimming_pool: 'sport',
    pitch: 'sport', stadium: 'sport', recreation_ground: 'sport', sports_hall: 'sport',
    amusement_arcade: 'fun', escape_game: 'fun', bowling_alley: 'fun',
    park: 'park', garden: 'park', playground: 'park',
  },
  healthcare: {
    pharmacy: 'pharmacy', doctor: 'doctor', doctors: 'doctor', dentist: 'doctor',
    hospital: 'doctor', clinic: 'doctor', physiotherapist: 'doctor',
  },
  railway: {station: 'transport', halt: 'transport'},
  tourism: {museum: 'fun'},
  landuse: {education: 'school', recreation_ground: 'sport'},
};

const tileAliases = {
  education: 'school', medical: 'doctor', fitness: 'sport', sport: 'sport',
  railway: 'transport', bus: 'transport', station: 'transport', entertainment: 'fun',
  attraction: 'fun', food: 'food', clothing: 'shop', shop: 'shop',
};

const names = [
  ['school', /\b(?:poly(?:schule|technisch\w*|technik\w*|tehnisch\w*|tehnscih\w*)?|(?:volks|mittel|berufs|pflicht|ober|unter|hoch|fach|sonder|grund|real)?schul(?:e|en|zentrum|campus)|gymnasium|kindergarten|pts|htl|hak|hasch|universitat)\b/],
  ['pharmacy', /\b(?:\w*apothek(?:e|en)|\w*aptokeg[e]?|\w*apoteke)\b/],
  ['doctor', /\b(?:dr|dokt(?:or|orin)|roktor|(?:zahn|haus|fach|kinder|tier)?arzt(?:in|termin|praxis)?|ordination|arztpraxis|gesundheitszentrum|krankenhaus|klinik|zahnarztpraxis)\b/],
  ['supermarket', /\b(?:[a-z]*spar(?=\s+(?:express|gourmet)\b)|spar|eurospar|interspar|billa(?:plus)?|hofer|lidl|penny|unimarkt|adeg|mpreis|nah\s+(?:und\s+)?frisch|supermarkt|lebensmittel(?:markt|einkauf)?|wochen(?:einkauf|markt))\b/],
  ['sport', /\b(?:\w*sport(?:platz|halle|anlage|zentrum|park)|freizeitzentrum|fu(?:ss|s|sb)ball(?:platz|stadion)?|fusbla(?:\s+platz)?|fussbla(?:\s+platz)?|fitness(?:studio|center|zentrum)|turnhalle|tennis(?:platz|halle)|stadion|hallenbad|freibad|schwimmbad|sport)\b/],
  ['coffee', /\b(?:cafe|kaffee|backerei|konditorei)\b/],
  ['food', /\b(?:restaurant|gasthaus|pizzeria|imbiss|sushi|burger)\b/],
  ['hair', /\b(?:friseur|frisor|barber(?:shop)?|nagelstudio|kosmetikstudio)\b/],
  ['fun', /\b(?:kino|theater|museum|bowling)\b/],
  ['fuel', /\b(?:tankstelle|ladestation)\b/],
  ['transport', /\b(?:bahnhof|parkplatz|parkhaus|parkgarage|bushaltestelle)\b/],
  ['bank', /\b(?:bankomat|geldautomat|sparkasse|raiffeisenbank)\b/],
  ['park', /\b(?:stadtpark|spielplatz|naturpark)\b/],
];

export function categoryFromName(name = '') {
  const cleaned = String(name).toLowerCase().replaceAll('ß', 'ss')
    .normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
  return names.find(([, pattern]) => pattern.test(cleaned))?.[0] ?? 'other';
}

export function categoryForPlace(tags = {}) {
  const name = tags['name:de'] || tags.name;
  for (const [key, values] of Object.entries(osmCategories)) {
    if (Object.hasOwn(values, tags[key])) return values[tags[key]];
  }
  for (const value of [tags.subclass, tags.class]) {
    for (const values of Object.values(osmCategories)) {
      if (Object.hasOwn(values, value)) return values[value];
    }
    if (Object.hasOwn(tileAliases, value) && tileAliases[value] !== 'shop') return tileAliases[value];
  }
  const inferred = categoryFromName(name);
  if (inferred !== 'other') return inferred;
  if (tags.healthcare && tags.healthcare !== 'no') return 'doctor';
  if ((tags.shop && !['no', 'vacant'].includes(tags.shop)) ||
      tags.class === 'shop' || tags.class === 'clothing') return 'shop';
  return 'other';
}

export function missionCategory(placeCategory, title) {
  if (placeCategory && placeCategory !== 'other' && Object.hasOwn(categoryLabels, placeCategory)) {
    return placeCategory;
  }
  return categoryFromName(title);
}

export function displayCategory(category) {
  if (category === 'pharmacy' || category === 'health') return 'doctor';
  if (category === 'coffee') return 'food';
  return category;
}
