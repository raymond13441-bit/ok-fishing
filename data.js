// ---------------------------------------------------------------
// data.js : your fishing database (for now, just a plain list).
//
// RULE: every "verified" fact must have a source link.
//       Your own tips go in guideNotes, never mixed with verified data.
// ---------------------------------------------------------------

const SOURCES = {
  odwcStocking2025: {
    name: "ODWC 2025 Annual Stocking Report (PDF)",
    url: "https://wildlifedepartment.com/sites/default/files/2026-02/2025%20Annual%20Stocking%20Report.pdf"
  },
  usgs07196500: {
    name: "USGS 07196500 Illinois River near Tahlequah, OK",
    url: "https://waterdata.usgs.gov/ok/nwis/uv?07196500"
  },
  usgs07190000: {
    name: "USGS 07190000 Lake O' the Cherokees at Langley, OK",
    url: "https://waterdata.usgs.gov/nwis/uv?site_no=07190000"
  }
};

// ---------------------------------------------------------------
// BAIT DATA comes in two cited kinds, plus your own notes:
//  1. reports  = ODWC weekly fishing reports for one lake on one date
//                (what staff saw working; a snapshot, not a guarantee)
//  2. SPECIES_BAIT = ODWC "Angler Guide" articles, statewide by species
//  3. guideNotes = your own / general advice, no source
// ---------------------------------------------------------------
SOURCES.odwcReports = {
  name: "ODWC Fishing Reports",
  url: "https://wildlifedepartment.com/fishing/fishingreport"
};
SOURCES.odwcCrappieGuide = {
  name: "ODWC Crappie Angler Guide (Mar 2023)",
  url: "https://wildlifedepartment.com/outdoorok/ooj/crappie-angler-guide-top-tips-area-highlights"
};
SOURCES.odwcCatfishGuide = {
  name: "ODWC Catfish Angler Guide (May 2023)",
  url: "https://wildlifedepartment.com/outdoorok/ooj/catfish-angler-guide-top-tips-area-highlights"
};
SOURCES.odwcStriperGuide = {
  name: "ODWC Striped & Hybrid Striped Bass Angler Guide (Jun 2024)",
  url: "https://wildlifedepartment.com/outdoorok/ooj/striped-hybrid-striped-bass-angler-guide-top-tips-area-highlights"
};
SOURCES.odwcWhiteBassGuide = {
  name: "ODWC White Bass Angler Guide (Apr 2024)",
  url: "https://wildlifedepartment.com/outdoorok/ooj/white-bass-angler-guide-top-tips-area-highlights"
};
SOURCES.odwcSunfishGuide = {
  name: "ODWC Sunfish Angler Guide (May 2024)",
  url: "https://wildlifedepartment.com/outdoorok/ooj/sunfish-angler-guide-top-tips-area-highlights"
};

// Map pin locations (approximate center of each water)
SOURCES.wikiHoldenville = { name: "Wikipedia: Holdenville Lake", url: "https://en.wikipedia.org/wiki/Holdenville_Lake" };
SOURCES.wikiKonawa = { name: "Wikipedia: Konawa Reservoir", url: "https://en.wikipedia.org/wiki/Konawa_Reservoir" };
SOURCES.wikiKeystone = { name: "Wikipedia: Keystone Lake", url: "https://en.wikipedia.org/wiki/Keystone_Lake" };
SOURCES.wikiTexoma = { name: "Wikipedia: Lake Texoma", url: "https://en.wikipedia.org/wiki/Lake_Texoma" };
SOURCES.wikiGrand = { name: "Wikipedia: Grand Lake o' the Cherokees", url: "https://en.wikipedia.org/wiki/Grand_Lake_o%27_the_Cherokees" };
SOURCES.usgsLoc07196500 = { name: "USGS monitoring location 07196500", url: "https://waterdata.usgs.gov/monitoring-location/USGS-07196500/" };

const SPECIES_BAIT = [
  { species: "Crappie", source: "odwcCrappieGuide",
    baits: ["Live minnows or shad, 2-4 in", "Tubes, curly tail grubs, small swimbaits, 1.5-3 in on 1/16-1/8 oz jig heads", "Hair and marabou jigs", "Inline spinners", "Crankbaits or jerkbaits after the spawn"] },
  { species: "Blue catfish", source: "odwcCatfishGuide",
    baits: ["Cut shad on a circle hook, on bottom or under a float", "Other live or dead natural bait"] },
  { species: "Channel catfish", source: "odwcCatfishGuide",
    baits: ["Worm and bobber", "Punch bait and stink bait", "Cut bait", "Chicken liver, hot dogs (lake tips)"] },
  { species: "Flathead catfish", source: "odwcCatfishGuide",
    baits: ["Live shad, bluegill or other sunfish"] },
  { species: "Striped and hybrid striped bass", source: "odwcStriperGuide",
    baits: ["Lipless and lipped crankbaits", "Jerkbaits and swimbaits", "Curly tail grubs on jig heads", "Spoons, slabs, blade baits", "Topwater when fish are breaking the surface", "Live threadfin shad or fathead minnows, 2-4 in"] },
  { species: "White bass", source: "odwcWhiteBassGuide",
    baits: ["Grubs, swimbaits, baby shad in white, chartreuse or silver", "Hair/marabou jigs and Road Runners", "Crankbaits and jerkbaits", "Inline spinners, spoons, slabs", "Live minnows or shad, 2-4 in"] },
  { species: "Sunfish (bluegill etc.)", source: "odwcSunfishGuide",
    baits: ["Red worms, nightcrawlers, crickets", "Small tubes and grubs on 1/32-1/16 oz jig heads", "Small inline spinners", "Small hair or marabou jigs"] }
  // No ODWC angler guide found for largemouth bass yet. Use lake reports below.
];

const WATERS = [
  {
    id: "holdenville-city-lake",
    lat: 35.031, lng: -96.361, locationSource: "wikiHoldenville",
    locationNote: "Pin from Wikipedia page for the city-owned Holdenville Lake. Confirm it is the same lake as the ODWC stocking entry.",
    name: "Holdenville City Lake",
    type: "lake",            // lake, river, creek, pond, tailwater...
    county: "Hughes",
    access: "unknown",       // public, permission-required, private, unknown
    usgsSiteId: null,        // no gage linked yet
    stocking: [
      { year: 2025, species: "Florida largemouth bass", number: 52208, sizeInches: "1.5", source: "odwcStocking2025" }
    ],
    guideNotes: []
  },
  {
    id: "konawa-lake",
    lat: 34.9597, lng: -96.7073, locationSource: "wikiKonawa",
    name: "Konawa Lake",
    type: "lake",
    county: "Seminole",
    access: "unknown",
    usgsSiteId: null,
    stocking: [
      { year: 2025, species: "Hybrid striped bass", number: 7035, sizeInches: "1.5", source: "odwcStocking2025" }
    ],
    reports: [
      { date: "2026-12-13", source: "odwcReports", conditions: "Normal level, stable, clear, 58°F",
        catches: [
          { species: "Largemouth bass", rating: "Fair", baits: "crankbaits, jerk baits, plastic baits" },
          { species: "Hybrid striped bass and white bass", rating: "Fair", baits: "Alabama rigs, crankbaits, live shad" },
          { species: "Channel catfish", rating: "Fair", baits: "chicken liver, cut bait" }
        ] }
    ],
    guideNotes: []
  },
  {
    id: "illinois-river-tahlequah",
    lat: 35.9255, lng: -94.9217, locationSource: "usgsLoc07196500",
    locationNote: "Pin is the USGS gage location.",
    name: "Illinois River (near Tahlequah)",
    type: "river",
    county: "Cherokee",
    access: "unknown",
    usgsSiteId: "USGS-07196500",   // live levels get wired up in Step 3
    gageSource: "usgs07196500",
    stocking: [],
    guideNotes: [
      "General guidance: on rivers, check flow before you go. High, fast or rising water is a safety risk; don't wade or launch if in doubt."
    ]
  },
  {
    id: "grand-lake",
    lat: 36.6119, lng: -94.8415, locationSource: "wikiGrand",
    name: "Grand Lake (Lake O' the Cherokees)",
    type: "lake",
    county: "Delaware, Ottawa, Mayes, Craig",
    access: "unknown",
    usgsSiteId: "USGS-07190000",
    gageSource: "usgs07190000",
    stocking: [],
    reports: [
      { date: "2026-12-14", source: "odwcReports", conditions: "Normal level, stable, murky, 49°F",
        catches: [
          { species: "Largemouth bass", rating: "Fair", baits: "crankbaits, plastic baits, spinnerbaits around brush, docks, shorelines" },
          { species: "Blue catfish", rating: "Fair", baits: "cut bait, shad" },
          { species: "White crappie", rating: "Fair", baits: "hair jigs, jigs" }
        ] }
    ],
    guideNotes: []
  },
  {
    id: "keystone-lake",
    lat: 36.2306, lng: -96.305, locationSource: "wikiKeystone",
    name: "Keystone Lake",
    type: "lake",
    county: "Pawnee, Osage, Creek, Tulsa",
    access: "unknown",
    usgsSiteId: null,
    stocking: [],
    reports: [
      { date: "2026-12-13", source: "odwcReports", conditions: "1 ft above normal, falling, clear, 48°F",
        catches: [
          { species: "Black and white crappie", rating: "Good", baits: "jigs, minnows" },
          { species: "Blue catfish", rating: "Good", baits: "cut bait, hot dogs, live bait, live shad" },
          { species: "Largemouth bass", rating: "Fair", baits: "crankbaits, jerk baits, spinnerbaits" }
        ] }
    ],
    guideNotes: []
  },
  {
    id: "lake-texoma",
    lat: 33.83194, lng: -96.57111, locationSource: "wikiTexoma",
    name: "Lake Texoma",
    type: "lake",
    county: "Bryan, Marshall, Johnston, Love (OK side)",
    access: "unknown",
    usgsSiteId: null,
    stocking: [],
    reports: [
      { date: "2026-12-13", source: "odwcReports", conditions: "2 ft below normal, stable, clear, 54°F",
        catches: [
          { species: "Striped bass", rating: "Good", baits: "flukes, live shad" },
          { species: "Blue, channel and flathead catfish", rating: "Good", baits: "cut bait, dough bait, live shad, punch bait, stinkbait" },
          { species: "Black and white crappie", rating: "Fair", baits: "caddis flies, hair jigs, jigs, minnows, nymphs" }
        ] }
    ],
    guideNotes: []
  }
];
