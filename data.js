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
SOURCES.osmHoldenville = { name: "OpenStreetMap: Lake Holdenville", url: "https://www.openstreetmap.org/relation/1887779" };
SOURCES.odwcHoldenville = { name: "ODWC: Holdenville Lake", url: "https://wildlifedepartment.com/fishing/wheretofish/southeast/holdenville-lake" };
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
    id: "holdenville-city-lake", osmIds: ["relation/1887779"],
    lat: 35.0329, lng: -96.35678, locationSource: "osmHoldenville",
    locationNote: "ODWC's stocking report lists this as \"Holdenville City\"; ODWC's lake page calls it Holdenville Lake (550 acres, Hughes County). I matched them by name and county; ask ODWC to confirm.",
    name: "Holdenville Lake",
    type: "lake",
    county: "Hughes",
    town: "Holdenville",
    access: "listed by ODWC",
    accessSource: "odwcHoldenville",
    usgsSiteId: null,
    stocking: [
      { year: 2025, species: "Florida largemouth bass", number: 52208, sizeInches: "1.5", source: "odwcStocking2025" }
    ],
    guideNotes: []
  },
  {
    id: "konawa-lake", osmIds: ["relation/1904049"],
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
    id: "illinois-river-tahlequah", osmIds: ["way/156842253"],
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
    id: "grand-lake", osmIds: ["relation/6427895"],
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
    id: "keystone-lake", osmIds: ["relation/8530059"],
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
    id: "lake-texoma", osmIds: ["relation/2735772"],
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

// ---------------------------------------------------------------
// Researched spots added 15 Dec 2026. Seasons, access and tips come
// from the ODWC pages in SOURCES. Photos are from Wikimedia Commons,
// license checked on each file page.
// ---------------------------------------------------------------
Object.assign(SOURCES, {
  odwcTroutAreas: { name: "ODWC Trout Area Information", url: "https://wildlifedepartment.com/fishing/regs/trout-area-information" },
  odwcTroutRegs: { name: "ODWC Trout Regulations", url: "https://wildlifedepartment.com/fishing/regs/trout-regulations" },
  odwcPaddlefishGuide: { name: "ODWC Paddlefish Angler Guide (Jul 2023)", url: "https://wildlifedepartment.com/outdoorok/ooj/paddlefish-angler-guide-top-tips-area-highlights" },
  odwcPaddlefish: { name: "ODWC Paddlefish page", url: "https://wildlifedepartment.com/fishing/paddlefish" },
  odwcLicenses: { name: "ODWC Fishing Regulations and licenses", url: "https://wildlifedepartment.com/fishing/regs" },
  wikiEufaula: { name: "Wikipedia: Lake Eufaula (Oklahoma)", url: "https://en.wikipedia.org/wiki/Lake_Eufaula_(Oklahoma)" },
  wikiKaw: { name: "Wikipedia: Kaw Lake", url: "https://en.wikipedia.org/wiki/Kaw_Lake" },
  wikiCarlBlackwell: { name: "Wikipedia: Lake Carl Blackwell", url: "https://en.wikipedia.org/wiki/Lake_Carl_Blackwell" },
  wikiRobbersCave: { name: "Wikipedia: Robbers Cave State Park", url: "https://en.wikipedia.org/wiki/Robbers_Cave_State_Park" },
  osmLowerMountainFork: { name: "OpenStreetMap: Lower Mountain Fork River", url: "https://www.openstreetmap.org/way/670149360" },
  osmIllinoisSequoyah: { name: "OpenStreetMap: Illinois River (Sequoyah County)", url: "https://www.openstreetmap.org/way/1046973741" },
  osmNeoshoOttawa: { name: "OpenStreetMap: Neosho River (Ottawa County)", url: "https://www.openstreetmap.org/way/136278339" },
  osmCanton: { name: "OpenStreetMap: Canton Lake", url: "https://www.openstreetmap.org/relation/1841032" }
});

// Commons photo helper: a resized copy straight from Wikimedia
const commonsImg = (file, width = 900) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${width}`;
const commonsPage = file => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, "_"))}`;

const PHOTOS = {
  eufaula: { file: "USACE Eufaula Lake and Dam Oklahoma.jpg", author: "U.S. Army Corps of Engineers", license: "Public domain", alt: "Aerial view of Lake Eufaula and Eufaula Dam on the Canadian River" },
  mountainFork: { file: "Mountain Fork River, OK IMG 8525.JPG", author: "Billy Hathorn", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", alt: "The Mountain Fork River flowing through forest in southeastern Oklahoma" },
  kaw: { file: "Kaw Lake seen from Spillway.jpg", author: "Author not listed on Commons", license: "Public domain", alt: "Kaw Lake seen from the spillway" },
  robbersCave: { file: "Fourche Maline Creek.jpg", author: "Jack Gray", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0", alt: "Fourche Maline Creek at Robbers Cave State Park" },
  tenkiller: { file: "USACE Tenkiller Lake and Dam.jpg", author: "U.S. Army Corps of Engineers", license: "Public domain", alt: "Aerial view of Tenkiller Ferry Dam, where the Lower Illinois River begins" },
  neosho: { file: "Neosho River at Miami, OK..JPG", author: "Tig Steele", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0", alt: "The Neosho River running through Miami, Oklahoma" },
  texoma: { file: "Denison Dam spillway.jpg", author: "Jpowersok at English Wikipedia", license: "CC BY 2.5", licenseUrl: "https://creativecommons.org/licenses/by/2.5", alt: "The spillway at Denison Dam on Lake Texoma" },
  keystone: { file: "Keystone Lake - panoramio.jpg", author: "console0", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", alt: "Keystone Lake, Oklahoma" },
  illinoisUpper: { file: "Illinois River Oklahoma.jpg", author: "U.S. Army Corps of Engineers", license: "Public domain", alt: "The Illinois River at the upper end of Tenkiller Ferry Lake" }
};

const NEW_SPOTS = [
  {
    id: "lower-mountain-fork-river", osmIds: ["way/670149360"], name: "Lower Mountain Fork River", type: "river", county: "McCurtain",
    town: "Broken Bow (Beavers Bend State Park)", access: "public (state park)",
    lat: 34.00131, lng: -94.60286, locationSource: "osmLowerMountainFork",
    locationNote: "Pin is a point on the mapped river, not a specific access site.",
    accessTypes: ["Shore", "Wading", "Boat ramp"],
    facilities: "Camping and cabins in Beavers Bend State Park and below the dam; boat ramps near the re-regulation dam.",
    facilitiesSource: "odwcTroutAreas",
    permits: "Oklahoma fishing license. Trout areas have special regulations.", permitsSource: "odwcTroutRegs",
    description: "A year-round trout stream below Broken Bow Dam. The whole run through Beavers Bend State Park down to the re-regulation dam is open to bank fishing, and white bass run up the river in spring.",
    highlights: [
      { species: "Trout", season: "Year-round", where: "State park down to the re-regulation dam; Presbyterian Falls", source: "odwcTroutAreas" },
      { species: "White bass", season: "Spring run", where: "Shoals and narrows; Kastmaster spoons and Super Dupers", source: "odwcWhiteBassGuide" }
    ],
    photo: PHOTOS.mountainFork, stocking: [], guideNotes: []
  },
  {
    id: "lower-illinois-river", osmIds: ["way/1046973741"], name: "Lower Illinois River (below Tenkiller)", type: "river", county: "Sequoyah",
    town: "Gore", access: "public (walk-in and public access areas)",
    lat: 35.537, lng: -95.0823, locationSource: "osmIllinoisSequoyah",
    locationNote: "Pin is a point on the mapped river in Sequoyah County.",
    accessTypes: ["Shore", "Walk-in", "Boat ramp"],
    facilities: "Walk-in access at the Simp and Helen Watts Management Unit (no overnight camping); pool below Tenkiller Ferry Dam; River Road Public Access Area; Gore Landing with camping and a boat ramp.",
    facilitiesSource: "odwcTroutAreas",
    permits: "Oklahoma fishing license. Trout areas have special regulations.", permitsSource: "odwcTroutRegs",
    description: "The tailwater below Tenkiller Ferry Dam is one of Oklahoma's two year-round trout areas. In summer, when the dam is generating, it also holds striped bass.",
    highlights: [
      { species: "Trout", season: "Year-round", where: "Below Tenkiller Ferry Dam to Gore", source: "odwcTroutAreas" },
      { species: "Striped bass", season: "Summer, during power generation", where: "Lower Illinois River", source: "odwcStriperGuide" }
    ],
    photo: PHOTOS.tenkiller, stocking: [], guideNotes: []
  },
  {
    id: "robbers-cave-state-park", name: "Robbers Cave State Park trout area", type: "creek", county: "Latimer",
    town: "Wilburton", access: "public (state park)",
    lat: 35.00278, lng: -95.34139, locationSource: "wikiRobbersCave",
    locationNote: "Pin is the state park location from Wikipedia.",
    accessTypes: ["Shore"],
    facilities: "The whole trout stream is inside the state park; camping and cabins.",
    facilitiesSource: "odwcTroutAreas",
    permits: "Oklahoma fishing license. Trout areas have special regulations.", permitsSource: "odwcTroutRegs",
    description: "A seasonal trout stream that sits entirely inside Robbers Cave State Park, so bank access is easy. It's stocked through the winter.",
    highlights: [
      { species: "Trout", season: "Stocked Nov. 1 to Mar. 15", where: "Trout stream inside the park", source: "odwcTroutAreas" }
    ],
    photo: PHOTOS.robbersCave, stocking: [], guideNotes: []
  },
  {
    id: "neosho-river-miami", osmIds: ["way/136278339"], name: "Neosho River at Miami", type: "river", county: "Ottawa",
    town: "Miami", access: "public (Miami Park)",
    lat: 36.85396, lng: -94.86479, locationSource: "osmNeoshoOttawa",
    locationNote: "Pin is a point on the mapped river in Ottawa County, not Miami Park itself.",
    accessTypes: ["Shore", "Boat ramp"],
    facilities: "Bank access on both sides of the river at Miami Park.",
    facilitiesSource: "odwcPaddlefishGuide",
    permits: "Oklahoma fishing license. Paddlefish have special rules and harvest reporting; read the ODWC paddlefish page first.", permitsSource: "odwcPaddlefish",
    description: "ODWC calls Miami Park the \"bank fishing paddlefish capital of the world.\" Paddlefish snagging peaks in spring when the river is up, and white bass run here too.",
    highlights: [
      { species: "Paddlefish (spoonbill)", season: "Late March through April", where: "Miami Park, best when the Neosho near Commerce is at 8 to 15 ft", source: "odwcPaddlefishGuide" },
      { species: "White bass", season: "March to late April", where: "Connors Bridge and Miami Park on the Neosho", source: "odwcWhiteBassGuide" }
    ],
    photo: PHOTOS.neosho, stocking: [], guideNotes: []
  },
  {
    id: "lake-eufaula", osmIds: ["relation/1923319", "relation/1539481"], name: "Lake Eufaula", type: "reservoir", county: "McIntosh, Pittsburg",
    town: "Eufaula", access: "public (Corps lake, state park)",
    lat: 35.28083, lng: -95.52972, locationSource: "wikiEufaula",
    accessTypes: ["Shore", "Boat ramp", "Enclosed fishing docks"],
    facilities: "Bank sites at Arrowhead, Crowder City Park, Crowder Point and Hickory Point; enclosed fishing docks at Lake Eufaula State Park, Belle Starr Marina and Area 51 Marina.",
    facilitiesSource: "odwcCrappieGuide",
    permits: "Oklahoma fishing license.", permitsSource: "odwcLicenses",
    description: "Oklahoma's largest lake and, in ODWC's words, \"an excellent year-round crappie fishery that is nationally recognized.\" Catfish hold near tributary mouths, and the tailwater produces big striped bass.",
    highlights: [
      { species: "Crappie", season: "Year-round; bank best mid to late April", where: "Enclosed docks and bank sites listed above", source: "odwcCrappieGuide" },
      { species: "Blue, channel and flathead catfish", season: "Late spring; after sunset in summer", where: "Near tributary mouths", source: "odwcCatfishGuide" },
      { species: "White bass", season: "Year-round", where: "Schools throughout the lake", source: "odwcWhiteBassGuide" },
      { species: "Striped bass", season: "Not specified", where: "Tailwater below Eufaula Dam", source: "odwcStriperGuide" }
    ],
    photo: PHOTOS.eufaula, stocking: [], guideNotes: []
  },
  {
    id: "kaw-lake", osmIds: ["relation/18053738"], name: "Kaw Lake", type: "reservoir", county: "Kay",
    town: "Kaw City / Ponca City", access: "public (Corps lake)",
    lat: 36.7708, lng: -96.8335, locationSource: "wikiKaw",
    accessTypes: ["Shore", "Boat ramp", "Marina", "Accessible spillway walk"],
    facilities: "Ten boat ramps, two marinas and an accessible spillway walk.",
    facilitiesSource: "odwcCrappieGuide",
    permits: "Oklahoma fishing license.", permitsSource: "odwcLicenses",
    description: "A big Arkansas River reservoir near Ponca City with strong blue catfish, crappie and white bass fishing. The tailwater below the dam is known for trophy striped bass and paddlefish.",
    highlights: [
      { species: "Crappie", season: "Season not specified by ODWC", where: "Best bank access in the Washunga Bay area", source: "odwcCrappieGuide" },
      { species: "Blue catfish", season: "June to September", where: "Coon Creek, Sarge Creek, Washunga Bay, Bear Creek", source: "odwcCatfishGuide" },
      { species: "White bass", season: "Spawning runs start around the last week of March", where: "Little Beaver Creek, Newkirk Bridge", source: "odwcWhiteBassGuide" },
      { species: "Striped bass", season: "Not specified", where: "Tailwater", source: "odwcStriperGuide" },
      { species: "Paddlefish", season: "March to late April", where: "Tailwater below the dam", source: "odwcPaddlefishGuide" }
    ],
    photo: PHOTOS.kaw, stocking: [], guideNotes: []
  },
  {
    id: "lake-carl-blackwell", osmIds: ["relation/1203569"], name: "Lake Carl Blackwell", type: "lake", county: "Payne",
    town: "Stillwater (8 miles west)", access: "public (permit required)",
    lat: 36.134, lng: -97.224, locationSource: "wikiCarlBlackwell",
    accessTypes: ["Shore", "Boat ramp (ADA)", "Fishing docks", "Heated dock (Turtle Pond)"],
    facilities: "All-weather crappie dock at Ski Point, fishing docks, ADA-compliant boat ramp; heated fishing dock near Turtle Pond.",
    facilitiesSource: "odwcCrappieGuide",
    permits: "Oklahoma fishing license plus a lake permit (daily and seasonal permits sold through the lake).", permitsSource: "odwcTroutAreas",
    description: "Oklahoma State University's lake west of Stillwater. The all-weather crappie dock at Ski Point fishes year-round, and the small Turtle Pond is stocked with trout in winter.",
    highlights: [
      { species: "Crappie", season: "March to May from the bank; dock year-round", where: "Ski Point riprap, dam, all-weather dock", source: "odwcCrappieGuide" },
      { species: "Channel catfish", season: "June to September", where: "Riprap around Ski Point and the dam", source: "odwcCatfishGuide" },
      { species: "Trout", season: "Stocked Nov. 1 to Mar. 31", where: "Turtle Pond, north of the park office", source: "odwcTroutAreas" }
    ],
    photo: null, stocking: [], guideNotes: []
  },
  {
    id: "canton-lake", osmIds: ["relation/1841032"], name: "Canton Lake", type: "reservoir", county: "Blaine",
    town: "Canton", access: "public (Corps lake, WMA)",
    lat: 36.1265, lng: -98.62695, locationSource: "osmCanton",
    accessTypes: ["Shore", "Jetties", "Boat ramp"],
    facilities: "Fishing jetties on the dam, boat ramps and campgrounds; bank access to the stilling basin.",
    facilitiesSource: "odwcCrappieGuide",
    permits: "Oklahoma fishing license.", permitsSource: "odwcLicenses",
    description: "Northwest Oklahoma's go-to lake for spring bank fishing. Crappie come shallow by mid-April, white bass run up the North Canadian River, and catfish spawn along the dam riprap in June.",
    highlights: [
      { species: "Crappie", season: "Mid-April from the bank", where: "Fishing jetties on the dam", source: "odwcCrappieGuide" },
      { species: "White bass", season: "March through May (water at 50°F)", where: "North Canadian River; stilling basin during high discharge", source: "odwcWhiteBassGuide" },
      { species: "Channel and flathead catfish", season: "June", where: "Dam riprap; jetties; Thunder Road access", source: "odwcCatfishGuide" }
    ],
    photo: null, stocking: [], guideNotes: []
  }
];
WATERS.push(...NEW_SPOTS);

// Photos for waters entered earlier
WATERS.find(w => w.id === "lake-texoma").photo = PHOTOS.texoma;
// Keystone Lake photo: console0, CC BY-SA 3.0 (license checked with the Commons API 2026-12-16)
WATERS.find(w => w.id === "keystone-lake").photo = PHOTOS.keystone;
// Each photo knows its key, so the site can use the copy in images/ (made by scripts/fetch-photos.mjs)
for (const [k, p] of Object.entries(PHOTOS)) p.key = k;
WATERS.find(w => w.id === "illinois-river-tahlequah").photo = PHOTOS.illinoisUpper;

// ---------------------------------------------------------------
// Waters listed in ODWC's "Where to Fish" directory. Being listed by
// ODWC is the best public-access evidence we have, so these show as
// "Listed by ODWC" on the map. Coordinates come from the map embedded
// on each ODWC page. Add more from https://wildlifedepartment.com/fishing/wheretofish
// ---------------------------------------------------------------
const ODWC_LISTED = [
  { id: "odwc-government-springs-park", name: "Government Springs Park", type: "pond", county: "Garfield", town: "Enid",
    lat: 36.39225, lng: -97.87201, acres: 1.6, operator: "City of Enid", program: "Close to Home",
    species: ["Channel catfish", "Largemouth bass"], stocked: "Channel catfish and hybrid sunfish (annual)",
    url: "https://wildlifedepartment.com/fishing/wheretofish/northwest/government-springs-park", checked: "2026-12-16" },
  { id: "odwc-meadowlake-park", name: "Meadowlake Park", type: "pond", county: "Garfield", town: "Enid",
    lat: 36.3761, lng: -97.8953, acres: 8.5, operator: "City of Enid", program: "Close to Home",
    species: ["Channel catfish", "Largemouth bass"], stocked: "Channel catfish and hybrid sunfish (annual)",
    url: "https://wildlifedepartment.com/fishing/wheretofish/northwest/meadowlake-park", checked: "2026-12-16" }
];

// ---------------------------------------------------------------
// Licensed fishing guides, copied from ODWC's list of "known licensed
// fishing guides" on 16 Dec 2026. Listed here only when ODWC's
// "Waters Guided" text names one of our researched waters. Not an
// endorsement; anglers should confirm the license is current.
// ---------------------------------------------------------------
SOURCES.odwcGuides = { name: "ODWC licensed fishing guides list", url: "https://www.wildlifedepartment.com/fishing/fishing-guides" };
const GUIDES_CHECKED = "2026-12-16";
// watersGuided = ODWC's text exactly as listed (kept for the record).
// waters = the same list tidied for display: spacing fixed, obvious misspellings
// corrected (Eufala -> Eufaula, Oolagah -> Oologah, "Lake Lake" -> "Lake"), and
// linked to our lake card when we have one (id).
const GUIDES = [
  { business: "Beavers Bend Fly Fishing Guide Service", phone: "(580) 583-4412", watersGuided: "Lower Mountain Fork River",
    waters: [{ name: "Lower Mountain Fork River", id: "lower-mountain-fork-river" }], waterIds: ["lower-mountain-fork-river"] },
  { business: "Captain Kinsey Guide Service", phone: "(405) 314-1882", watersGuided: "Lake Lake Thunderbird, South Canadian River, Konawa Lake, Arkansas River, Lower Mountain Fork River",
    waters: [{ name: "Lake Thunderbird" }, { name: "South Canadian River" }, { name: "Konawa Lake", id: "konawa-lake" }, { name: "Arkansas River" }, { name: "Lower Mountain Fork River", id: "lower-mountain-fork-river" }],
    waterIds: ["konawa-lake", "lower-mountain-fork-river"] },
  { business: "Flatt Out Fishing", phone: "(918) 774-2782", watersGuided: "Lower Illinois River, San Juan River, Lower Mountain Fork River, Canadian River, Upper Illinois River",
    waters: [{ name: "Lower Illinois River", id: "lower-illinois-river" }, { name: "San Juan River" }, { name: "Lower Mountain Fork River", id: "lower-mountain-fork-river" }, { name: "Canadian River" }, { name: "Upper Illinois River", id: "illinois-river-tahlequah" }],
    waterIds: ["lower-illinois-river", "lower-mountain-fork-river", "illinois-river-tahlequah"] },
  { business: "Bennett's Fishing Guide Service", phone: "(405) 395-7393", watersGuided: "Eufaula Lake, Sardis Lake, Atoka Lake, Hugo Lake",
    waters: [{ name: "Lake Eufaula", id: "lake-eufaula" }, { name: "Sardis Lake" }, { name: "Atoka Lake" }, { name: "Hugo Lake" }], waterIds: ["lake-eufaula"] },
  { business: "Big News Charters Llc", phone: "(918) 617-3519", watersGuided: "Lake Eufaula",
    waters: [{ name: "Lake Eufaula", id: "lake-eufaula" }], waterIds: ["lake-eufaula"] },
  { business: "Chase Livingston", phone: "(918) 397-1002", watersGuided: "Oolagah, Kaw, Skiatook, Grand Lake, Eufaula",
    waters: [{ name: "Oologah Lake" }, { name: "Kaw Lake", id: "kaw-lake" }, { name: "Skiatook Lake" }, { name: "Grand Lake", id: "grand-lake" }, { name: "Lake Eufaula", id: "lake-eufaula" }],
    waterIds: ["kaw-lake", "grand-lake", "lake-eufaula"] },
  { business: "Keystone Lake Paddlefish Charters", phone: "(918) 798-6425", watersGuided: "Keystone,Kaw,Grand,Ft Gibson, Skiatook, Eufala",
    waters: [{ name: "Keystone Lake", id: "keystone-lake" }, { name: "Kaw Lake", id: "kaw-lake" }, { name: "Grand Lake", id: "grand-lake" }, { name: "Fort Gibson Lake" }, { name: "Skiatook Lake" }, { name: "Lake Eufaula", id: "lake-eufaula" }],
    waterIds: ["keystone-lake", "kaw-lake", "grand-lake", "lake-eufaula"] },
  { business: "Lucky Catz Fishing", phone: "(405) 679-8646", watersGuided: "Arkansas River, Keystone, Kaw, Overholser",
    waters: [{ name: "Arkansas River" }, { name: "Keystone Lake", id: "keystone-lake" }, { name: "Kaw Lake", id: "kaw-lake" }, { name: "Lake Overholser" }],
    waterIds: ["keystone-lake", "kaw-lake"] },
  { business: "Hooked Up", phone: "(918) 314-8119", watersGuided: "Grand Lake",
    waters: [{ name: "Grand Lake", id: "grand-lake" }], waterIds: ["grand-lake"] }
];

// ---------- Boat rentals (TravelOK, the state tourism site) ----------
// Only businesses whose TravelOK listing names boat rentals. Prices and hours
// change, so we don't copy them; anglers should call ahead. Checked 2026-12-16.
const RENTALS_CHECKED = "2026-12-16";
const BOAT_RENTALS = [
  { business: "Paradise Cove Marina", lake: "Fort Gibson Lake (Sequoyah State Park)", town: "Hulbert", phone: "918-772-3270",
    rentals: ["Fishing boat", "Pontoon", "Paddleboat", "Kayak", "Canoe"], waterIds: [],
    url: "https://www.travelok.com/listings/view.profile/id.5735" },
  { business: "Burnt Cabin Marina & Resort", lake: "Lake Tenkiller", town: "Park Hill", phone: "918-457-5421",
    rentals: ["Pontoon", "Ski boat", "Jet ski"], waterIds: [],
    url: "https://www.travelok.com/listings/view.profile/id.954" },
  { business: "Cookson Bend Resort & Marina", lake: "Lake Tenkiller", town: "Cookson", phone: "918-506-8217",
    rentals: ["Pontoon", "Tritoon"], waterIds: [],
    url: "https://www.travelok.com/listings/view.profile/id.1753" },
  { business: "Sixshooter Resort & Marina", lake: "Lake Tenkiller", town: "Cookson", phone: "918-457-5152",
    rentals: ["Pontoon"], waterIds: [],
    url: "https://www.travelok.com/listings/view.profile/id.6886" },
  { business: "Pier 51 Marina", lake: "Keystone Lake", town: "Sand Springs", phone: "918-865-3177",
    rentals: ["Pontoon", "Ski boat"], waterIds: ["keystone-lake"],
    url: "https://www.travelok.com/listings/view.profile/id.4162" },
  { business: "Xtreme Cove Marina", lake: "Lake Eufaula", town: "Eufaula", phone: "918-689-7723",
    rentals: ["Pontoon", "Ski boat"], waterIds: ["lake-eufaula"],
    url: "https://www.travelok.com/listings/view.profile/id.2660" },
  { business: "Willow Springs Marina & Resort", lake: "Lake Texoma", town: "Mead", phone: "580-924-6240",
    rentals: ["Pontoon"], waterIds: ["lake-texoma"],
    url: "https://www.travelok.com/listings/view.profile/id.34213" }
];

// Header photo for Lake Texoma (license checked with the Commons API; see PHOTOS above)
WATERS.find(w => w.id === "lake-texoma").photo = PHOTOS.texoma;
// Keystone Lake photo: console0, CC BY-SA 3.0 (license checked with the Commons API 2026-12-16)
WATERS.find(w => w.id === "keystone-lake").photo = PHOTOS.keystone;
// Each photo knows its key, so the site can use the copy in images/ (made by scripts/fetch-photos.mjs)
for (const [k, p] of Object.entries(PHOTOS)) p.key = k;

// Regulation pages we link to (never copy limits onto this site)
SOURCES.odwcLimits = { name: "ODWC Statewide Daily & Size Limits", url: "https://wildlifedepartment.com/fishing/regs/statewide-daily-size-limits" };
SOURCES.odwcLicensing = { name: "ODWC Licensing", url: "https://www.wildlifedepartment.com/licensing" };
