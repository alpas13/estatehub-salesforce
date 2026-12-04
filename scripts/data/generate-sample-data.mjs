import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT_DIR = join(import.meta.dirname, "..", "..");
const TOTAL_PROPERTIES = 48;
// Fixed base date (not `new Date()`) so the generator is deterministic:
// every run must produce byte-identical output, or re-runs would
// pollute the git history with fake diffs.
const LISTING_DATE_BASE = "2026-08-01";
const TOTAL_PROPERTIES_AVAILABLE = 40;
const TOTAL_SUPERVISED_PROPERTIES = 4;
const TOTAL_FEATURED_PROPERTIES = 6;
const NON_AVAILABLE_STATUSES = [
  "Draft",
  "Reserved",
  "Sold",
  "Rented",
  "Archived"
];
const DEAL_TYPES = ["Sale", "Rent"];

// Realistic type mix per 7 properties: apartments are the most common,
// followed by houses, with townhouses and studios being rarer.
const PROPERTY_TYPE_PATTERN = [
  "Apartment",
  "Apartment",
  "Apartment",
  "House",
  "House",
  "Townhouse",
  "Studio"
];

// 6 adjectives share a common factor with the 8 cities, so the pairing
// repeats every 24 records (e.g. "Bright ... in Berlin" recurs). That's
// an accepted trade-off, not an oversight - the repeat is far apart
// enough to be invisible when browsing the catalog.
const ADJECTIVES = [
  "Bright",
  "Spacious",
  "Modern",
  "Renovated",
  "Quiet",
  "Elegant"
];

const COMMON_FEATURES = [
  "South-facing balcony",
  "Renovated kitchen",
  "Fitted wardrobes",
  "Basement storage unit",
  "Double glazing throughout",
  "Close to public transport",
  "Quiet inner courtyard",
  "Bicycle storage",
  "Recently repainted"
];

const FEATURES_BY_TYPE = {
  Studio: [
    "Compact fitted kitchenette",
    "Building-wide fibre internet",
    "Shared roof terrace"
  ],
  Apartment: [
    "Elevator in the building",
    "Separate utility room",
    "Underfloor heating"
  ],
  Townhouse: ["Private garden", "Attached garage", "Roof terrace"],
  House: ["Private fenced garden", "Double garage", "Loft conversion potential"]
};

const REFERENCE_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_]*$/;

function readJsonFile(filePath) {
  const absolutePath = join(ROOT_DIR, filePath);
  const fileContent = readFileSync(absolutePath, "utf-8");
  return JSON.parse(fileContent);
}

const photoPool = readJsonFile("data/photo-pool.json");

console.log("exterior:", photoPool.exterior.length, "photos available.");
console.log("living:", photoPool.living.length, "photos available.");
console.log("kitchen:", photoPool.kitchen.length, "photos available.");
console.log("bedroom:", photoPool.bedroom.length, "photos available.");

// Kitchen and bedroom photos share a single pool for sort_order 3, but a
// plain URL concat would lose which is which - and that's exactly what
// altText needs. Tagging each entry with its kind keeps that information
// through the lookup.
const KITCHEN_OR_BEDROOM_POOL = [
  ...photoPool.kitchen.map((photo) => ({ url: photo.url, kind: "Kitchen" })),
  ...photoPool.bedroom.map((photo) => ({ url: photo.url, kind: "Bedroom" }))
];

// Kept in one place so changing the requested crop size never requires
// touching more than a single line.
const IMAGE_URL_PARAMS = "?w=1200&fit=crop&auto=format&q=70";

const CITIES = [
  {
    name: "Berlin",
    postalCode: "10435",
    streets: ["Kastanienallee", "Schönhauser Allee", "Bergmannstraße"],
    lat: 52.52,
    lng: 13.405,
    saleRate: 6000,
    rentalRate: 16
  },
  {
    name: "Munich",
    postalCode: "80802",
    streets: ["Leopoldstraße", "Maximilianstraße", "Sendlinger Straße"],
    lat: 48.1351,
    lng: 11.582,
    saleRate: 9500,
    rentalRate: 24
  },
  {
    name: "Hamburg",
    postalCode: "20095",
    streets: ["Mönckebergstraße", "Eppendorfer Weg", "Osterstraße"],
    lat: 53.5511,
    lng: 9.9937,
    saleRate: 6500,
    rentalRate: 17
  },
  {
    name: "Cologne",
    postalCode: "50667",
    streets: ["Hohe Straße", "Aachener Straße", "Venloer Straße"],
    lat: 50.9375,
    lng: 6.9602,
    saleRate: 4800,
    rentalRate: 13
  },
  {
    name: "Frankfurt",
    postalCode: "60311",
    streets: ["Zeil", "Schweizer Straße", "Berger Straße"],
    lat: 50.1109,
    lng: 8.6821,
    saleRate: 7000,
    rentalRate: 19
  },
  {
    name: "Stuttgart",
    postalCode: "70173",
    streets: ["Königstraße", "Marienplatz", "Tübinger Straße"],
    lat: 48.7758,
    lng: 9.1829,
    saleRate: 5500,
    rentalRate: 15
  },
  {
    name: "Düsseldorf",
    postalCode: "40213",
    streets: ["Königsallee", "Nordstraße", "Birkenstraße"],
    lat: 51.2217,
    lng: 6.7763,
    saleRate: 5000,
    rentalRate: 14
  },
  {
    name: "Leipzig",
    postalCode: "04103",
    streets: ["Karl-Liebknecht-Straße", "Gohliser Straße", "Jahnallee"],
    lat: 51.3396,
    lng: 12.3713,
    saleRate: 3200,
    rentalRate: 10
  }
];

const PROPERTY_TYPES = [
  {
    name: "Studio",
    minBeds: 1,
    maxBeds: 1,
    minBaths: 1,
    maxBaths: 1,
    minArea: 30,
    maxArea: 48,
    priceFactor: 1.0
  },
  {
    name: "Apartment",
    minBeds: 1,
    maxBeds: 4,
    minBaths: 1,
    maxBaths: 2,
    minArea: 45,
    maxArea: 120,
    priceFactor: 1.05
  },
  {
    name: "Townhouse",
    minBeds: 3,
    maxBeds: 5,
    minBaths: 2,
    maxBaths: 3,
    minArea: 110,
    maxArea: 190,
    priceFactor: 0.95
  },
  {
    name: "House",
    minBeds: 3,
    maxBeds: 6,
    minBaths: 2,
    maxBaths: 4,
    minArea: 120,
    maxArea: 260,
    priceFactor: 0.9
  }
];

CITIES.forEach((element) => {
  // Calculate price per 80 sqm for Apartment type in the city and log it to the console
  const apartment = PROPERTY_TYPES.find((pt) => pt.name === "Apartment");
  if (apartment) {
    const pricePer80sqm = element.saleRate * 80 * apartment.priceFactor;
    console.log(
      `Price per 80 sqm in ${element.name}: €${Math.round(pricePer80sqm / 5000) * 5000}`
    );
  }
  if (element.name === "Leipzig") {
    console.log(`Postal Code ${element.name}: ${element.postalCode}`);
  }
});

function roundToNearest(value, step) {
  return Math.round(value / step) * step;
}

/**
 * Converts arbitrary text into a URL-safe slug.
 * German umlauts are expanded per spelling convention (ae/oe/ue/ss)
 * instead of being stripped, so "D\u00fcsseldorf" becomes "duesseldorf"
 * rather than the lossy "dsseldorf".
 */
function slugify(text) {
  return text
    .toLowerCase()
    .replaceAll("\u00e4", "ae")
    .replaceAll("\u00f6", "oe")
    .replaceAll("\u00fc", "ue")
    .replaceAll("\u00df", "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Picks a value inside [min, max] deterministically from `index`,
 * optionally shifted by a `phase` multiplier so that fields backed
 * by the same index don't all cycle in lockstep (e.g. bedrooms vs.
 * bathrooms vs. area would otherwise change together every record).
 */
function pickInRange(index, min, max, phase = 1) {
  const range = max - min + 1;
  return min + ((index * phase) % range);
}

/**
 * Builds the Rich Text description as a single-line HTML string.
 * Kept on one line (no template-string line breaks) so the value
 * doesn't balloon into escaped \n sequences once serialized to JSON.
 */
function buildDescription(record) {
  const typeLower = record.propertyType.toLowerCase();
  const sizeLine =
    record.propertyType === "Studio"
      ? `studio of ${record.areaSqm} m\u00b2`
      : `${typeLower} with ${record.bedrooms} bedrooms and ${record.areaSqm} m\u00b2`;

  const intro =
    `<p>This ${sizeLine} is located at ${record.street}, ${record.city}, ` +
    `built in ${record.yearBuilt}.</p>`;

  const commonFeatureA =
    COMMON_FEATURES[(record.index * 2) % COMMON_FEATURES.length];
  const commonFeatureB =
    COMMON_FEATURES[(record.index * 2 + 1) % COMMON_FEATURES.length];
  const typeFeatures = FEATURES_BY_TYPE[record.propertyType];
  const typeFeature = typeFeatures[record.index % typeFeatures.length];

  const featuresList =
    `<ul><li>${commonFeatureA}</li><li>${commonFeatureB}</li>` +
    `<li>${typeFeature}</li></ul>`;

  let closingText;
  if (record.status !== "Available") {
    closingText = "This listing is no longer active.";
  } else if (record.dealType === "Rent") {
    closingText = "Minimum rental period 12 months.";
  } else {
    closingText = "Available for viewing from next week.";
  }
  const closing = `<p><strong>${closingText}</strong></p>`;

  return `${intro}${featuresList}${closing}`;
}

function buildProperty(index) {
  const city = CITIES[index % CITIES.length];
  const typeName = PROPERTY_TYPE_PATTERN[index % PROPERTY_TYPE_PATTERN.length];
  const propertyType = PROPERTY_TYPES.find((pt) => pt.name === typeName);

  const street = city.streets[index % city.streets.length];
  const houseNumber = ((index * 7) % 90) + 1;

  // Small lat/lng offsets scatter same-city pins by a few hundred meters
  // so the map doesn't show overlapping markers. Different cycle lengths
  // (7 vs. 5) keep the offsets from lining up into a visible diagonal.
  const latitude = Number((city.lat + ((index % 7) - 3) * 0.004).toFixed(4));
  const longitude = Number((city.lng + ((index % 5) - 2) * 0.006).toFixed(4));

  const areaRaw = pickInRange(
    index,
    propertyType.minArea,
    propertyType.maxArea,
    7
  );
  const areaSqm = roundToNearest(areaRaw, 5);

  // Bedrooms are derived from the actual area instead of their own
  // independent range. Two fields picked separately can drift apart
  // (e.g. a 140 m² House rolling 6 bedrooms), which is unrealistic and
  // obvious to anyone looking at the listing. ~35 m² per bedroom is a
  // reasonable rule of thumb; clamping keeps it inside the type's range.
  const bedroomsFromArea = Math.round(areaSqm / 35);
  const bedrooms = Math.min(
    propertyType.maxBeds,
    Math.max(propertyType.minBeds, bedroomsFromArea)
  );

  const bathrooms = pickInRange(
    index,
    propertyType.minBaths,
    propertyType.maxBaths,
    3
  );

  const yearBuilt = 1960 + ((index * 13) % 61);

  const dealType = index % 5 === 2 ? DEAL_TYPES[1] : DEAL_TYPES[0]; // ~20% rental, 80% sale
  const status =
    index < TOTAL_PROPERTIES_AVAILABLE
      ? "Available"
      : NON_AVAILABLE_STATUSES[
          (index - TOTAL_PROPERTIES_AVAILABLE) % NON_AVAILABLE_STATUSES.length
        ];

  const ratePerSqm = dealType === "Rent" ? city.rentalRate : city.saleRate;
  const priceRoundStep = dealType === "Rent" ? 10 : 5000;
  const price = roundToNearest(
    areaSqm * ratePerSqm * propertyType.priceFactor,
    priceRoundStep
  );

  const adjective = ADJECTIVES[index % ADJECTIVES.length];
  const typeNameLower = propertyType.name.toLowerCase();
  // Studios don't advertise a bedroom count - there's only ever one room.
  const title =
    propertyType.name === "Studio"
      ? `${adjective} studio in ${city.name}`
      : `${adjective} ${bedrooms}-bed ${typeNameLower} in ${city.name}`;

  // Slug__c is an External Id used in URLs, so titles alone ("almost"
  // unique) aren't good enough - a collision would silently overwrite
  // an unrelated record on upsert. The zero-padded index guarantees
  // uniqueness instead of hoping the title never repeats.
  const slug = `${slugify(title)}-${String(index).padStart(2, "0")}`;

  // referenceId used to link Property_Image__c records back to their
  // parent Property__c in the same load plan (prop_00, prop_01, ...).
  const referenceId = `prop_${String(index).padStart(2, "0")}`;

  // Newer listings first: index 0 is the most recent, each following
  // record 3 days older. Derived from a fixed base date so the value
  // never changes between runs.
  const listingDateObj = new Date(LISTING_DATE_BASE);
  listingDateObj.setDate(listingDateObj.getDate() - index * 3);
  const listingDate = listingDateObj.toISOString().slice(0, 10);

  const record = {
    index,
    referenceId,
    city: city.name,
    postalCode: city.postalCode,
    street: `${street} ${houseNumber}`,
    latitude,
    longitude,
    propertyType: propertyType.name,
    dealType,
    status,
    bedrooms,
    bathrooms,
    areaSqm,
    yearBuilt,
    price,
    featured: index < TOTAL_FEATURED_PROPERTIES,
    title,
    slug,
    listingDate
  };

  record.description = buildDescription(record);

  return record;
}

const properties = [];
for (let i = 0; i < TOTAL_PROPERTIES; i++) {
  properties.push(buildProperty(i));
}

// --- Verification layer -----------------------------------------------

console.log("\nFirst 8 properties:");
properties.slice(0, 8).forEach((p) => {
  console.log(
    `${p.index} | ${p.city} | ${p.propertyType} | ${p.dealType} | ${p.status} | ${p.bedrooms} bd | ${p.areaSqm} m² | €${p.price}`
  );
});

const availableCount = properties.filter(
  (p) => p.status === "Available"
).length;
const rentCount = properties.filter((p) => p.dealType === "Rent").length;

console.log(`\nAvailable: ${availableCount} / ${properties.length}`);
console.log(`Rent: ${rentCount} / ${properties.length}`);

PROPERTY_TYPES.forEach((pt) => {
  const count = properties.filter((p) => p.propertyType === pt.name).length;
  console.log(`${pt.name}: ${count}`);
});

console.log("\nFirst 8 titles & slugs:");
properties.slice(0, 8).forEach((p) => {
  console.log(`${p.title} -> ${p.slug}`);
});

const duesseldorfSample = properties.find((p) => p.city === "Düsseldorf");
console.log(
  `\nDüsseldorf sample: ${duesseldorfSample.title} -> ${duesseldorfSample.slug}`
);

const slugs = properties.map((p) => p.slug);
const uniqueSlugCount = new Set(slugs).size;
if (uniqueSlugCount !== slugs.length) {
  throw new Error(
    `Duplicate slugs detected: ${slugs.length} slugs, only ${uniqueSlugCount} unique. ` +
      "Slug__c is an External Id - a collision would silently overwrite a record on upsert."
  );
}
console.log(`\n${slugs.length} slugs, ${uniqueSlugCount} unique`);

console.log("\nDescription of record 0:");
console.log(properties[0].description);

const soldSample = properties.find((p) => p.status !== "Available");
console.log(
  `\nDescription of a non-Available record (#${soldSample.index}, ${soldSample.status}):`
);
console.log(soldSample.description);

const longestLength = Math.max(...properties.map((p) => p.description.length));
console.log(`\nLongest description length: ${longestLength} characters`);

// --- Step 6: Property_Image__c records -------------------------------

/**
 * Builds the three Property_Image__c records for a single property:
 * 1. Exterior (cover), 2. Living room, 3. Kitchen or Bedroom.
 *
 * Pool lengths are 20 / 7 / 8. The pair (20, 8) shares a common factor
 * of 4, so the (exterior, third-photo) combination alone would repeat
 * every 40 records - which is exactly the size of the whole set, so it
 * never actually repeats within it. The living pool (7) is coprime with
 * both, so it never lines up with either at all.
 */
function buildImages(record) {
  const exteriorPhoto = photoPool.exterior[record.index % 20];
  const livingPhoto = photoPool.living[(record.index * 3) % 7];
  const thirdPhoto = KITCHEN_OR_BEDROOM_POOL[(record.index * 5) % 8];

  return [
    {
      propertyRef: record.referenceId,
      assetKey: `${exteriorPhoto.url}${IMAGE_URL_PARAMS}`,
      sortOrder: 1,
      isCover: true,
      altText: `Exterior view of ${record.title}`
    },
    {
      propertyRef: record.referenceId,
      assetKey: `${livingPhoto.url}${IMAGE_URL_PARAMS}`,
      sortOrder: 2,
      isCover: false,
      altText: `Living room of ${record.title}`
    },
    {
      propertyRef: record.referenceId,
      assetKey: `${thirdPhoto.url}${IMAGE_URL_PARAMS}`,
      sortOrder: 3,
      isCover: false,
      altText: `${thirdPhoto.kind} of ${record.title}`
    }
  ];
}

// flatMap (not map) is essential here: map would yield 48 arrays of 3
// elements each; flatMap flattens that one level into 144 flat records.
const images = properties.flatMap(buildImages);

console.log("\nFirst property's images:");
console.log(images.slice(0, 3));

console.log(`\nTotal image records: ${images.length}`);

const coverCount = images.filter((img) => img.isCover === true).length;
console.log(`Cover images: ${coverCount}`);

const firstTwelveCoverUrls = images
  .filter((img) => img.isCover === true)
  .slice(0, 12)
  .map((img) => img.assetKey);
const uniqueFirstTwelveCoverUrls = new Set(firstTwelveCoverUrls).size;
console.log(
  `Unique cover URLs among first 12 properties: ${uniqueFirstTwelveCoverUrls} / ${firstTwelveCoverUrls.length}`
);

// --- Step 7: Salesforce tree-format records & file output -------------

// Country isn't part of the record object - every listing in this demo
// dataset is in Germany, so it's a plain constant rather than a field
// threaded through buildProperty.
const ADDRESS_COUNTRY = "Germany";

/**
 * Maps an internal property record to the Salesforce tree-format shape
 * for Property__c: API field names, plus the `attributes` block the
 * Bulk/Tooling tree import needs to name this record `referenceId` so
 * later files can point back to it with "@prop_00".
 */
function toPropertyRecord(record) {
  return {
    attributes: { type: "Property__c", referenceId: record.referenceId },
    Title__c: record.title,
    Slug__c: record.slug,
    Property_Type__c: record.propertyType,
    Deal_Type__c: record.dealType,
    Status__c: record.status,
    Price__c: record.price,
    Bedrooms__c: record.bedrooms,
    Bathrooms__c: record.bathrooms,
    Area_sqm__c: record.areaSqm,
    Year_Built__c: record.yearBuilt,
    Address_Street__c: record.street,
    Address_Postal_Code__c: record.postalCode,
    Address_City__c: record.city,
    Address_Country__c: ADDRESS_COUNTRY,
    Location__Latitude__s: record.latitude,
    Location__Longitude__s: record.longitude,
    Description__c: record.description,
    Featured__c: record.featured,
    Listing_Date__c: record.listingDate
  };
}

/**
 * Maps an internal image record to the Salesforce tree-format shape for
 * Property_Image__c. Property__c points back to the parent via the
 * "@referenceId" convention the tree import resolves at load time.
 */
function toImageRecord(image, imageIndex) {
  return {
    attributes: {
      type: "Property_Image__c",
      referenceId: `img_${String(imageIndex).padStart(3, "0")}`
    },
    Property__c: `@${image.propertyRef}`,
    Asset_Key__c: image.assetKey,
    Sort_Order__c: image.sortOrder,
    Is_Cover__c: image.isCover,
    Alt_Text__c: image.altText
  };
}

const propertyTreeRecords = properties.map(toPropertyRecord);
const imageTreeRecords = images.map((image, imageIndex) =>
  toImageRecord(image, imageIndex)
);

// referenceId is the tree-import's own naming scheme, not a database
// field - Salesforce enforces this shape at load time, but catching it
// here means a typo fails fast in Node instead of surfacing as a cryptic
// Bulk API error after the files are already on disk.
const allReferenceIds = [
  ...propertyTreeRecords.map((record) => record.attributes.referenceId),
  ...imageTreeRecords.map((record) => record.attributes.referenceId)
];
const invalidReferenceIds = allReferenceIds.filter(
  (id) => !REFERENCE_ID_PATTERN.test(id)
);
if (invalidReferenceIds.length > 0) {
  throw new Error(
    `Invalid referenceId(s) found (must match ${REFERENCE_ID_PATTERN}): ` +
      invalidReferenceIds.slice(0, 5).join(", ")
  );
}
console.log(
  `\n${allReferenceIds.length} referenceIds, all match ${REFERENCE_ID_PATTERN}`
);

function writeJsonFile(filePath, data) {
  const absolutePath = join(ROOT_DIR, filePath);
  writeFileSync(absolutePath, `${JSON.stringify(data, null, 2)}\n`);
}

writeJsonFile("data/properties.json", { records: propertyTreeRecords });
writeJsonFile("data/property-images.json", { records: imageTreeRecords });

console.log(
  `\nWrote ${propertyTreeRecords.length} records to data/properties.json`
);
console.log(
  `Wrote ${imageTreeRecords.length} records to data/property-images.json`
);
