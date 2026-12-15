// ============================================================================
// PART 1: AIA ARCHITECTURAL DATUM SYSTEM, CATALOG & SECTION-CUT PBR SHADERS
// ============================================================================
// Site Benchmark Datum (BM 0'-0"):
//   Compound Reference Grade at House STR-01 = EL. 0'-0" (= 1,134.4' NAVD88 per USGS 3DEP 1m LiDAR; S M-66 = 1,130.5' NAVD88)
//   Horizontal Geodetic Grid: Datum (W=0'-0", N=0'-0") at SE Parcel Corner on S M-66 33-ft West ROW
//     (lonW0 = -85.0510127°, S M-66 Centerline @ W = -33'-0"; Wetzel Lake Rd Centerline @ N = 1,650'-0", lat = 44.9314435°)
//   Standard AIA Elevation Abbreviations Used Across All Structures:
//     B.O.F. = Bottom of Footing       T.O.S. = Top of Concrete Slab
//     FIN.GR.= Finished Site Grade     F.F.E. = Finished Floor Elevation
//     T.O.W. = Top of Stem Wall        A.F.F. = Above Finished Floor
//     T.O.P. = Top of Wall Plate       B.O.T. = Bottom of Roof Truss (Attic Floor/Liner)
//     T.O.R. = Top of Roof Ridge
// ============================================================================

const GROUND_JPG_B64 = "__GROUND_B64__";

const HW = w => w - 30.0;
const HN = n => n + 52.5;

// Exact Pure Rigid-Body Euclidean Geodetic Calibration for STR-01 House (Zero Scale Distortion: scale = 1.000000!)
// Calibrated directly against USGS/ESRI 1ft/px Orthophoto + Listing Drone Aerials:
//   Local House Pivot (wRaw=200.0, nRaw=565.0 -> x0=-170.0, y0=617.5) -> True Geodetic (X1=-158.6, Y1=609.6, deg=-3.8° CCW)
const HOUSE_XFORM = Object.freeze({
  x0: -170.0, y0: 617.5,
  x1: -158.6, y1: 609.6,
  deg: -3.8,
  rad: -3.8 * Math.PI / 180.0,
  co: Math.cos(-3.8 * Math.PI / 180.0),
  si: Math.sin(-3.8 * Math.PI / 180.0)
});
function houseXY(x, y) {
  const dx = x - HOUSE_XFORM.x0, dy = y - HOUSE_XFORM.y0;
  return [
    HOUSE_XFORM.x1 + dx * HOUSE_XFORM.co - dy * HOUSE_XFORM.si,
    HOUSE_XFORM.y1 + dx * HOUSE_XFORM.si + dy * HOUSE_XFORM.co
  ];
}
function houseWN(wRaw, nRaw) {
  const [wx, wy] = houseXY(-HW(wRaw), HN(nRaw));
  return [-wx, wy];
}
function HTarget(wRaw, nRaw, z) {
  const [w, n] = houseWN(wRaw, nRaw);
  return { w, n, z };
}
function HFocus(wRaw, nRaw, z, dist) {
  const [w, n] = houseWN(wRaw, nRaw);
  return { w, n, z, dist };
}
// Rigidly transform interior/porch/garage STR-01 PHOTO_LENSES into calibrated geodetic (W, N, yaw)
if (typeof PHOTO_LENSES !== "undefined" && Array.isArray(PHOTO_LENSES)) {
  const houseLensIds = new Set(["LENS-PORCH", "LENS-KITCH", "LENS-DINING", "LENS-LIVING", "LENS-OFFICE", "LENS-BATH", "LENS-GARAGE-INT"]);
  PHOTO_LENSES.forEach(pl => {
    if (houseLensIds.has(pl.id)) {
      const [wx, wy] = houseXY(-pl.w, pl.n);
      pl.w = Number((-wx).toFixed(2));
      pl.n = Number(wy.toFixed(2));
      pl.yaw = Number((pl.yaw + HOUSE_XFORM.rad).toFixed(4));
    }
  });
}

// Format decimal feet into true Architectural Feet-Inches ("+8'-10\"", "-8'-0\"", "0'-0\"")
function fmtArchFtIn(ft, showPlus = true) {
  if (Math.abs(ft) < 0.02) return "0'-0\"";
  const sign = ft < 0 ? "-" : (showPlus ? "+" : "");
  const totalIn = Math.round(Math.abs(ft) * 12);
  const f = Math.floor(totalIn / 12);
  const inch = totalIn % 12;
  return `${sign}${f}'-${inch}"`;
}

// Canonical Multi-Building Architectural Datum Levels (AIA Storey Schedule)
const ARCH_LEVELS = [
  { id: "FULL",  code: "FULL",  short: "Full Roof",     zCut: 32.0, stripSheathing: false, elevRef: 21.0,  aia: "T.O.R. Full Envelope", desc: "Uncut exterior roofs & ridges across all structures" },
  { id: "ATTIC", code: "ATTIC", short: "Attic / Truss", zCut: 32.0, stripSheathing: true,  elevRef: 12.0,  aia: "B.O.T. Attic & Truss Space", desc: "Strips roof sheathing to expose House attic joists/rafters & Barn Fink trusses" },
  { id: "TOP",   code: "T.O.P.",short: "Top of Plate",  zCut: 8.75, stripSheathing: true,  elevRef: 8.83,  aia: "EL. +8'-10\" T.O.P. Cut", desc: "High dollhouse cut just below House ceiling plate (keeps upper cabinets & pendants)" },
  { id: "L1",    code: "L1",    short: "L1 Plan (4' AFF)",zCut: 4.67, stripSheathing: true, elevRef: 4.67,  aia: "EL. +4'-8\" (4'-0\" A.F.F. Plan)", desc: "Standard AIA 4'-0\" A.F.F. architectural floor-plan section cut through all doors & windows" },
  { id: "GRADE", code: "GR",    short: "Grade / Slab",  zCut: 0.35, stripSheathing: true,  elevRef: 0.0,   aia: "EL. 0'-0\" Finished Grade", desc: "Slices at site grade to expose Basement, frost walls & slab footprints" },
  { id: "B1",    code: "B1",    short: "B1 / Subgrade", zCut: 0.15, stripSheathing: true,  elevRef: -8.0,  aia: "EL. -8'-0\" B1 T.O.S. & Subgrade", desc: "Exposes House Lower Level (-8'-0\"), footings (-8'-8\") & buried utilities" }
];

// Per-Structure Vertical Datum Markers for the Interactive Storey Pole & Orthographic Elevations!
const STRUCT_DATUMS = {
  "DEFAULT": [
    { z: 21.0,  tag: "T.O.R. Shop",     sub: "+21'-0\"" },
    { z: 15.83, tag: "T.O.R. House",    sub: "+15'-10\"" },
    { z: 12.0,  tag: "B.O.T. Barns",    sub: "+12'-0\" Attic" },
    { z: 8.83,  tag: "T.O.P. House",    sub: "+8'-10\" Attic" },
    { z: 4.67,  tag: "L1 Plan Cut",     sub: "+4'-8\" (4' AFF)" },
    { z: 0.67,  tag: "L1 F.F.E.",       sub: "+0'-8\"" },
    { z: 0.0,   tag: "FIN. GR.",        sub: "0'-0\" BM" },
    { z: -4.5,  tag: "Water Mains",     sub: "-4'-6\" Frost" },
    { z: -8.0,  tag: "B1 T.O.S.",       sub: "-8'-0\" Bsmt" }
  ],
  "HOUSE": [
    { z: 19.5,  tag: "T.O. Flue",       sub: "+19'-6\"" },
    { z: 15.83, tag: "T.O.R. Main",     sub: "+15'-10\"" },
    { z: 8.83,  tag: "T.O.P. / Attic",  sub: "+8'-10\"" },
    { z: 4.67,  tag: "4'-0\" A.F.F.",   sub: "+4'-8\" Plan" },
    { z: 0.67,  tag: "L1 F.F.E.",       sub: "+0'-8\"" },
    { z: 0.0,   tag: "FIN. GR.",        sub: "0'-0\"" },
    { z: -8.0,  tag: "B1 T.O.S.",       sub: "-8'-0\"" },
    { z: -8.67, tag: "B.O.F.",          sub: "-8'-8\"" }
  ],
  "STR-02": [
    { z: 18.5,  tag: "T.O.R. Ridge",    sub: "+18'-6\"" },
    { z: 12.0,  tag: "B.O.T. / Attic",  sub: "+12'-0\" Liner" },
    { z: 8.33,  tag: "O.H.D. Head",     sub: "+8'-4\"" },
    { z: 4.33,  tag: "4'-0\" A.F.F.",   sub: "+4'-4\" Plan" },
    { z: 0.33,  tag: "T.O.S. Slab",     sub: "+0'-4\"" },
    { z: 0.0,   tag: "FIN. GR.",        sub: "0'-0\"" },
    { z: -4.0,  tag: "B.O.F. Frost",    sub: "-4'-0\"" }
  ],
  "STR-03": [
    { z: 20.5,  tag: "T.O.R. Ridge",    sub: "+20'-6\"" },
    { z: 12.0,  tag: "B.O.T. Truss",    sub: "+12'-0\" Attic" },
    { z: 6.83,  tag: "Vent Sill",       sub: "+6'-10\"" },
    { z: 2.0,   tag: "T.O.W. Stem",     sub: "+2'-0\" CMU" },
    { z: 0.0,   tag: "FIN. GR.",        sub: "0'-0\"" },
    { z: -4.0,  tag: "B.O.F. Post",     sub: "-4'-0\"" }
  ],
  "STR-07": [
    { z: 21.0,  tag: "T.O.R. Ridge",    sub: "+21'-0\"" },
    { z: 13.0,  tag: "B.O.T. Truss",    sub: "+13'-0\" Attic" },
    { z: 11.6,  tag: "Shop Door Hd",    sub: "+11'-7\"" },
    { z: 4.33,  tag: "4'-0\" A.F.F.",   sub: "+4'-4\" Plan" },
    { z: 0.33,  tag: "T.O.S. Shop",     sub: "+0'-4\" Slab" },
    { z: 0.0,   tag: "FIN. GR.",        sub: "0'-0\"" },
    { z: -4.0,  tag: "B.O.F. Frost",    sub: "-4'-0\"" }
  ],
  "STR-11": [
    { z: 12.5,  tag: "T.O.R. Cabin",    sub: "+12'-6\"" },
    { z: 10.17, tag: "T.O.P. Cabin",    sub: "+10'-2\"" },
    { z: 8.0,   tag: "Balcony Rail",    sub: "+8'-0\"" },
    { z: 5.17,  tag: "Deck F.F.E.",     sub: "+5'-2\" Stilts" },
    { z: 0.67,  tag: "Sandbox Curb",    sub: "+0'-8\"" },
    { z: 0.0,   tag: "FIN. GR.",        sub: "0'-0\"" },
    { z: -3.5,  tag: "B.O.F. Posts",    sub: "-3'-6\"" }
  ],
  "UTIL-WELL": [
    { z: 1.85,   tag: "Wellhead Cap",   sub: "+1'-10\"" },
    { z: 0.0,    tag: "FIN. GR.",       sub: "0'-0\" (1135.8')" },
    { z: -4.5,   tag: "Pitless Line",   sub: "-4'-6\" Frost" },
    { z: -28.0,  tag: "Sand/Gravel",    sub: "-28'-0\" Drift" },
    { z: -90.0,  tag: "Clay Cap Top",   sub: "-90'-0\" Till" },
    { z: -104.0, tag: "Static Water",   sub: "-104'-0\" SWL" },
    { z: -133.0, tag: "Confined Aq.",   sub: "-133'-0\" Sand" },
    { z: -140.0, tag: "Well Screen",    sub: "-140'-0\" TD" }
  ]
};

function getDatumProfileForSelection(selId) {
  if (!selId) return STRUCT_DATUMS.DEFAULT;
  if (selId.startsWith("RM-")) return STRUCT_DATUMS.HOUSE;
  if (STRUCT_DATUMS[selId]) return STRUCT_DATUMS[selId];
  if (selId === "STR-04" || selId === "STR-08") return STRUCT_DATUMS["STR-03"];
  if (selId === "STR-05" || selId === "STR-06") return STRUCT_DATUMS["STR-02"];
  return STRUCT_DATUMS.DEFAULT;
}

// Bilinear USGS 3DEP 1-meter LiDAR elevation delta (dZ in ft relative to BM 0'-0" = 1,135.8' NAVD88)
function sampleLidarDZ(w, n) {
  if (typeof LIDAR_DEM === "undefined") return 0.0;
  const fc = Math.max(0.0, Math.min(LIDAR_DEM.cols - 1, (LIDAR_DEM.wMax - w) / (LIDAR_DEM.wMax - LIDAR_DEM.wMin) * (LIDAR_DEM.cols - 1)));
  const fr = Math.max(0.0, Math.min(LIDAR_DEM.rows - 1, (LIDAR_DEM.nMax - n) / (LIDAR_DEM.nMax - LIDAR_DEM.nMin) * (LIDAR_DEM.rows - 1)));
  const c0 = Math.floor(fc), c1 = Math.min(LIDAR_DEM.cols - 1, c0 + 1), tc = fc - c0;
  const r0 = Math.floor(fr), r1 = Math.min(LIDAR_DEM.rows - 1, r0 + 1), tr = fr - r0;
  const C = LIDAR_DEM.cols;
  const v0 = LIDAR_DEM.dz[r0 * C + c0] * (1 - tc) + LIDAR_DEM.dz[r0 * C + c1] * tc;
  const v1 = LIDAR_DEM.dz[r1 * C + c0] * (1 - tc) + LIDAR_DEM.dz[r1 * C + c1] * tc;
  return v0 * (1 - tr) + v1 * tr;
}

// Bounding footprints in World (X = -W, Y = N) for Scoped Building Section Cuts!
const STRUCT_BOUNDS = {
  "HOUSE":  [-244.0, -112.0, 548.0, 672.0],
  "STR-10": [-198.0, -104.0, 666.0, 756.0],
  "STR-03": [-638.0, -434.0, 354.0, 430.0],
  "STR-04": [-614.0, -410.0, 527.0, 602.0],
  "STR-05": [-470.0, -411.0, 635.0, 678.0],
  "STR-02": [-334.0, -275.0, 655.0, 702.0],
  "STR-06": [-290.0, -176.0, 784.0, 832.0],
  "STR-07": [-329.0, -165.0, 838.0, 902.0],
  "STR-08": [-123.0, -72.0, 1038.0, 1190.0],
  "STR-09": [-662.0, -640.0, 737.0, 755.0],
  "STR-11": [-350.0, -327.0, 601.0, 619.0]
};

const MAT = {
  FLAT: 0, LAP_WHITE: 1, SHINGLE: 2, WOOD_RED: 3,
  STEEL_RIB: 4, CORRUGATED: 5, CMU_BLOCK: 6, CONCRETE: 7,
  STONE: 8, PLANK: 9, CARPET: 10, TILE: 11,
  PANEL_VERT: 12, SHIPLAP_DECK: 13, OAK_CAB: 14, ASPHALT_GRAV: 15,
  GALV_STAMP: 16, BRUSHED_STEEL: 17, SCREW_THREAD: 18, EPDM_RUBBER: 19, TURF_GRASS: 20,
  SINGLE_SHINGLE: 21, LUMBER_SPF: 22, OSB_FLAKE: 23
};

// ============================================================================
// CANONICAL NORTH AMERICAN CONSTRUCTION & FASTENER STANDARDS ([STANDARD-ASSUMED])
// Zero arbitrary visual offsets: every member, sheathing layer, panel coverage,
// rib pitch, and screw coordinate derives from AWC NDS (PS 20), IRC, NFBA
// Post-Frame Building Design Manual, NCMA TEK, APA, and MBMA 29-Ga Specs.
// ============================================================================
const IN = inches => inches / 12.0;

const STD = Object.freeze({
  // 1. AWC NDS / PS 20 Surfaced-Dry (S4S) Dimensional Lumber & Timber (Actual -> Feet)
  LUM_1X4_T: IN(0.75),  LUM_1X4_W: IN(3.50),
  LUM_1X6_T: IN(0.75),  LUM_1X6_W: IN(5.50),
  LUM_2X4_T: IN(1.50),  LUM_2X4_W: IN(3.50),   // 2×4 nom = 1-1/2" × 3-1/2"
  LUM_2X6_T: IN(1.50),  LUM_2X6_W: IN(5.50),   // 2×6 nom = 1-1/2" × 5-1/2"
  LUM_2X8_T: IN(1.50),  LUM_2X8_W: IN(7.25),   // 2×8 nom = 1-1/2" × 7-1/4"
  LUM_2X10_T: IN(1.50), LUM_2X10_W: IN(9.25),  // 2×10 nom = 1-1/2" × 9-1/4"
  LUM_2X12_T: IN(1.50), LUM_2X12_W: IN(11.25), // 2×12 nom = 1-1/2" × 11-1/4"
  POST_4X4: IN(3.50),                          // 4×4 nom = 3-1/2" × 3-1/2"
  POST_6X6: IN(5.50),                          // 6×6 nom = 5-1/2" × 5-1/2"

  // 2. Standard Framing On-Center (O.C.) Spacings (IRC / NFBA / MI 70 psf Ground Snow)
  STUD_OC: IN(16.0),           // 16.0" O.C. IRC wall studs (1.3333')
  JOIST_OC: IN(16.0),          // 16.0" O.C. 2×10 floor joists
  TRUSS_IRC_OC: IN(24.0),      // 24.0" (2'-0") O.C. light-frame engineered trusses
  POST_NFBA_OC: IN(96.0),      // 96.0" (8'-0") O.C. post-frame structural column bays
  TRUSS_NFBA_OC: IN(48.0),     // 48.0" (4'-0") O.C. agricultural Fink trusses (post + mid-carrier)
  GIRT_OC: IN(24.0),           // 24.0" (2'-0") O.C. horizontal 2×6 flat wall girts
  PURLIN_OC: IN(24.0),         // 24.0" (2'-0") O.C. 2×4 roof purlins

  // 3. APA Structural Wood Panels, Gypsum & Siding Stack-Up Thicknesses
  OSB_WALL_7_16: IN(0.4375),   // 7/16" APA Rated OSB structural wall sheathing
  OSB_ROOF_1_2: IN(0.50),      // 1/2" APA Rated OSB/plywood roof sheathing
  SUBFLOOR_3_4: IN(0.75),      // 3/4" (23/32" class) T&G OSB subfloor
  T1_11_5_8: IN(0.625),        // 5/8" T1-11 grooved plywood siding (grooves @ 8.0" O.C.)
  GYP_1_2: IN(0.50),           // 1/2" interior gypsum board
  GYP_TYPEX_5_8: IN(0.625),    // 5/8" Type X fire-rated gypsum (Garage separation IRC R302.6)
  LAP_SIDING_PROJ: IN(0.50),   // 1/2" lap siding projection
  LAP_EXPOSURE: IN(8.0),       // 8.0" horizontal lap weather exposure
  LAP_PLANK_LEN: IN(144.0),    // 12'-0" (144") standard horizontal lap siding plank length
  SHINGLE_STACK: IN(0.25),     // Architectural asphalt shingle + synthetic/ice-shield underlayment
  SHINGLE_EXP: IN(5.625),      // 5-5/8" (5.625") metric architectural shingle course exposure
  SHINGLE_W: IN(39.375),       // 39-3/8" (1,000 mm = 3.28125') standard metric architectural shingle width
  SHINGLE_H: IN(13.25),        // 13-1/4" (1.10417') full shingle height (5-5/8" exposure + 7-5/8" headlap)
  SHINGLE_STAGGER: IN(6.0),    // 6.0" manufacturer 6-course diagonal book-offset stagger
  STARTER_H: IN(7.75),         // 7-3/4" eave starter strip shingle height
  RIDGE_CAP_SHNG_W: IN(12.0),  // 12.0" × 12.0" hip & ridge cap shingle width
  RIDGE_CAP_EXP: IN(5.0),      // 5.0" hip & ridge cap shingle weather exposure
  UNDERLAY_W: IN(36.0),        // 36.0" (3'-0") ice & water shield / synthetic underlayment roll width
  DRIP_EDGE_LEN: IN(120.0),    // 10'-0" (120") standard Type-D aluminum eave/rake drip-edge length
  APA_SHEET_W: IN(48.0),       // 4'-0" APA panel width
  APA_SHEET_L: IN(96.0),       // 8'-0" APA panel length

  // 4. 29-Gauge Ribbed Agricultural / Post-Frame Sheet Metal (Ag-Panel / Pro-Rib Standard)
  STEEL_29GA_THK: IN(0.0142),  // 29-gauge Grade 80 galvanized/painted steel (0.0142" bare)
  STEEL_COV_W: IN(36.0),       // 36.0" (3'-0") net panel coverage width (37.5" raw w/ 1.5" sidelap)
  STEEL_SIDELAP: IN(1.50),     // 1-1/2" anti-siphon overlap rib
  STEEL_RIB_OC: IN(9.0),       // 9.0" O.C. major trapezoidal ribs (4 major ribs per 36" sheet)
  STEEL_RIB_H: IN(0.75),       // 3/4" (0.75") major rib height
  RIDGE_CAP_LEG: IN(7.0),      // 14.0" girth vented steel ridge cap (7.0" leg per slope)
  TRIM_CORNER_LEG: IN(5.50),   // 5-1/2" × 5-1/2" die-formed 29-ga corner trim

  // 5. NCMA Concrete Masonry, ACI Footings & AISC Steel
  CMU_8_THK: IN(7.625),        // Nominal 8" CMU = 7-5/8" actual thickness (0.6354')
  CMU_COURSE_H: IN(8.0),       // 7-5/8" + 3/8" mortar bed = 8.00" course height
  CMU_MOD_L: IN(16.0),         // 15-5/8" + 3/8" head joint = 16.00" block module
  FTG_RES_W: IN(20.0),         // 20" × 8" continuous basement strip footing
  FTG_FROST_W: IN(16.0),       // 16" × 8" continuous frost-wall strip footing
  FTG_THK: IN(8.0),            // 8.0" poured concrete footing thickness
  POST_PAD_R: IN(8.0),         // 16.0" diameter (8.0" radius) × 6.0" precast concrete post pad
  POST_PAD_THK: IN(6.0),
  FROST_MI: IN(48.0),          // 48.0" (4'-0") Antrim County Michigan code frost depth
  SLAB_4IN: IN(4.0),           // 4.0" concrete floor slab
  W8X18_D: IN(8.14),           // AISC W8×18 steel girder depth (8.14" × 5.25" flange)
  W8X18_BF: IN(5.25),
  LALLY_R: IN(1.75),           // 3-1/2" O.D. steel Lally jack column

  // 6. Standard Fasteners & Connector Plates
  SCREW_10_LEN: IN(1.50),      // #10-14 × 1-1/2" hex-head wood-grip screw w/ EPDM washer
  SCREW_10_WASH_R: IN(0.25),   // 1/2" O.D. bonded EPDM neoprene washer
  SCREW_12_LEN: IN(0.75),      // #12-14 × 3/4" stitch screw @ 24.0" O.C. sidelaps
  STITCH_OC: IN(24.0),
  GUSSET_20GA: IN(0.036),      // 20-ga G90 galvanized punched-tooth truss connector plate
  NAIL_EDGE_OC: IN(6.0),       // 8d (2-1/2") ring-shank OSB edge nail spacing (6" O.C.)
  NAIL_FIELD_OC: IN(12.0),     // 8d ring-shank OSB intermediate field nail spacing (12" O.C.)

  // 7. Exact Physically-Calibrated Procedural Atlas UV Scales (Tiles = 8 modules!)
  UV_STEEL_RIB: 1.0 / (8.0 * IN(9.0)),   // 8 ribs × 9.0" = 6.00' per UV tile (0.5 UV = 1 exact 36" sheet!)
  UV_CMU:       1.0 / (8.0 * IN(8.0)),   // 8 courses × 8.0" = 5.333' per UV tile
  UV_LAP:       1.0 / (8.0 * IN(8.0)),   // 8 courses × 8.0" = 5.333' per UV tile
  UV_T1_11:     1.0 / (8.0 * IN(8.0)),   // 8 grooves × 8.0" = 5.333' per UV tile
  UV_SHINGLE:   1.0 / (8.0 * IN(5.0))    // 8 exposures × 5.0" = 3.333' per UV tile
});

const ASM = Object.freeze({
  WALL_EXT_2X4: STD.GYP_1_2 + STD.LUM_2X4_W + STD.OSB_WALL_7_16 + STD.LAP_SIDING_PROJ, // 4.9375" (0.4115')
  WALL_GAR_2X4: STD.LUM_2X4_W + STD.OSB_WALL_7_16 + STD.LAP_SIDING_PROJ,               // 4.4375" (0.3698')
  WALL_INT_2X4: STD.GYP_1_2 + STD.LUM_2X4_W + STD.GYP_1_2,                             // 4.5000" (0.3750')
  WALL_FIRE_2X4: STD.GYP_1_2 + STD.LUM_2X4_W + STD.GYP_TYPEX_5_8,                      // 4.6250" (0.3854')
  WALL_T1_11: STD.LUM_2X4_W + STD.T1_11_5_8,                                           // 4.1250" (0.3438')
  BARN_CLAD_GIRT: STD.LUM_2X6_T + STD.STEEL_RIB_H,                                     // 2.2500" (0.1875')
  BARN_WALL_FULL: STD.POST_6X6 + STD.LUM_2X6_T + STD.STEEL_RIB_H,                      // 7.7500" (0.6458')
  BARN_ROOF_ABOVE_CHORD: STD.LUM_2X4_T + STD.STEEL_RIB_H,                              // 2.2500" (0.1875')
  IRC_ROOF_ABOVE_CHORD: STD.OSB_ROOF_1_2 + STD.SHINGLE_STACK                           // 0.7500" (0.0625')
});

// Canonical Outbuilding Structural Catalog (Geodetic Ortho-Calibrated · Zero Fabricated Offsets)
const BARN_SPECS = [
  { id:"STR-03", label:"Building 1", sub:"T.O.W. +2'-0\" · B.O.T. +12' · T.O.R. +20'-6\"", cw:536.0, cn:397.5, lx:192.0, ly:52.0, deg:-6.2, eave:12.0, ridge:20.5, rx:true,  wall:"#8f1d1d", roof:"#f1f5f9", wMat:MAT.STEEL_RIB, gMat:MAT.STEEL_RIB, stem:MAT.CMU_BLOCK, concFloor:false, linerZ:null, curtain:[6.83, 11.5] },
  { id:"STR-04", label:"Building 2", sub:"T.O.W. +2'-0\" · B.O.T. +12' · T.O.R. +20'-6\"", cw:512.0, cn:570.0, lx:192.0, ly:52.0, deg:-5.7, eave:12.0, ridge:20.5, rx:true,  wall:"#8f1d1d", roof:"#f1f5f9", wMat:MAT.STEEL_RIB, gMat:MAT.STEEL_RIB, stem:MAT.CMU_BLOCK, concFloor:false, linerZ:null, curtain:[6.83, 11.5] },
  { id:"STR-05", label:"Building 3", sub:"Liner +10'-0\" · T.O.R. +15'-6\"",               cw:440.5, cn:660.0, lx:51.0,  ly:36.0, deg:-3.3, eave:10.0, ridge:15.5, rx:true,  wall:"#991b1b", roof:"#f1f5f9", wMat:MAT.STEEL_RIB, gMat:MAT.STEEL_RIB, stem:MAT.CMU_BLOCK, concFloor:false, linerZ:9.85 },
  { id:"STR-02", label:"Building 4", sub:"Liner +11'-8\" · Attic +12'..+18'-6\"",          cw:304.5, cn:682.0, lx:50.0,  ly:40.0, deg:-3.4, eave:12.0, ridge:18.5, rx:true,  wall:"#a32a29", roof:"#f8fafc", wMat:MAT.WOOD_RED,  gMat:MAT.WOOD_RED,  stem:MAT.CONCRETE,  concFloor:true,  linerZ:11.67, pilot:true },
  { id:"STR-06", label:"Building 5", sub:"T.O.S. +0'-4\" · B.O.T. +12'-0\" · T.O.R. +18'-0\"", cw:254.0, cn:808.5, lx:62.0,  ly:36.0, deg:-3.2, eave:12.0, ridge:18.0, rx:true,  wall:"#9e2a2b", roof:"#94a3b8", wMat:MAT.WOOD_RED,  gMat:MAT.CORRUGATED,stem:MAT.CONCRETE,  concFloor:true,  linerZ:null },
  { id:"STR-07", label:"Building 6 (Shop)", sub:"T.O.S. +0'-4\" · B.O.T. +13' · T.O.R. +21'",cw:247.2,cn:870.0, lx:153.0, ly:48.0, deg:-4.5, eave:13.0, ridge:21.0, rx:true,  wall:"#e5eaf0", roof:"#f8fafc", wMat:MAT.STEEL_RIB, gMat:MAT.STEEL_RIB, stem:MAT.CONCRETE,  concFloor:true,  linerZ:null },
  { id:"STR-08", label:"Building 7 (MTR-02)", sub:"B.O.T. +13'-0\" · T.O.R. +20'-0\"",     cw:97.8,  cn:1113.5,lx:40.0,  ly:144.0,deg:-0.4, eave:13.0, ridge:20.0, rx:false, wall:"#e5eaf0", roof:"#f8fafc", wMat:MAT.STEEL_RIB, gMat:MAT.STEEL_RIB, stem:MAT.CMU_BLOCK, concFloor:false, linerZ:null },
  { id:"STR-09", label:"Pasture Shelter", sub:"Skid 0'-0\" · T.O.R. +11'-0\"",             cw:651.0, cn:746.0, lx:16.0,  ly:12.0, deg:-5.0, eave:8.0,  ridge:11.0, rx:true,  wall:"#7f1d1d", roof:"#f1f5f9", wMat:MAT.WOOD_RED,  gMat:MAT.WOOD_RED,  stem:MAT.CONCRETE,  concFloor:false, linerZ:null, skid:true }
];

// Parametric Standards-Based Assembly Stack-Up & Fastener Takeoff Engine
function computeStandardAssemblyBOM(selId) {
  if (!selId) return null;
  const b = BARN_SPECS.find(x => x.id === selId);
  if (b) {
    const runL = b.rx ? b.lx : b.ly, spanW = b.rx ? b.ly : b.lx;
    const stemH = b.skid ? 0.35 : (b.stem === MAT.CMU_BLOCK ? 2.0 : 0.85);
    const wallH = b.eave - stemH, rise = b.ridge - b.eave;
    const pitch12 = ((rise / (spanW * 0.5)) * 12).toFixed(1);
    const slopeLen = Math.hypot(spanW * 0.5 + 1.0, rise);
    const postBays = Math.round(runL / STD.POST_NFBA_OC);
    const sidePosts = (postBays + 1) * 2;
    const gablePosts = Math.max(2, Math.round(spanW / 12.0) - 1) * 2;
    const totalPosts = sidePosts + gablePosts;
    const trussCount = Math.round(runL / STD.TRUSS_NFBA_OC) + 1;
    const gussetPlates = trussCount * 8; // 2 heels + 1 peak + 5 web joints × 2 faces = 8 pairs
    const purlinRowsPerSlope = Math.floor(slopeLen / STD.PURLIN_OC) + 1;
    const totalPurlinRows = purlinRowsPerSlope * 2;
    const purlinLF = Math.round(totalPurlinRows * (runL + 2.0));
    const girtRows = Math.floor(wallH / STD.GIRT_OC) + 1;
    const girtLF = Math.round(girtRows * (runL * 2 + spanW * 2));
    const roofSheetsPerSlope = Math.ceil((runL + 2.0) / STD.STEEL_COV_W);
    const totalRoofSheets = roofSheetsPerSlope * 2;
    const isSteelWall = (b.wMat === MAT.STEEL_RIB);
    const wallSheetsSide = Math.ceil(runL / STD.STEEL_COV_W) * 2;
    const wallSheetsGable = Math.ceil(spanW / STD.STEEL_COV_W) * 2;
    const totalWallSheets = isSteelWall ? (wallSheetsSide + wallSheetsGable) : 0;
    const osbWallSheets = isSteelWall ? 0 : Math.ceil(((runL + spanW) * 2 * wallH + spanW * rise) / 32.0);
    // Exact #10-14 × 1-1/2" EPDM screw count: 4 major ribs per 36" sheet (+1 sidelap screw at eave/ridge) × purlin/girt rows
    const roofScrews = totalRoofSheets * ((purlinRowsPerSlope - 2) * 4 + 2 * 5);
    const effSideGirtRows = b.curtain ? Math.max(2, girtRows - 2) : girtRows;
    const wallScrews = isSteelWall
      ? (wallSheetsSide * effSideGirtRows * 4 + wallSheetsGable * (girtRows + 2) * 4)
      : 0;
    const stitchScrews = Math.round(((roofSheetsPerSlope - 1) * 2 * (slopeLen / STD.STITCH_OC)) + ((runL + 2.0) / STD.STEEL_RIB_OC) * 2);
    const framingNails16d = (totalPurlinRows * trussCount * 2) + (girtRows * totalPosts * 2);
    return {
      code: isSteelWall ? "NFBA Post-Frame · 29-Ga Ag-Panel · MI 70 psf Snow" : "Post/Stud Hybrid · Lap Siding + 29-Ga Roof · MI 70 psf",
      explodable: true,
      targetKey: b.id,
      wallStack: isSteelWall
        ? `7.75" (0.646') = 29-ga Steel (0.014", 3/4" rib @ 9" O.C.) + 2×6 Flat Girt (1.50"×5.50" @ 24" O.C.) + 6×6 PT Post (5.50"×5.50" @ 8'-0" O.C.)`
        : `6.44" (0.536') = 8"-Exp Wood Lap (0.50") + 7/16" APA OSB (0.438") + 2×6 Framing (1.50"×5.50" @ 16"/24" O.C.)`,
      roofStack: `7.75" (0.646') = 29-ga Steel (36" net cov, 3/4" rib @ 9" O.C.) + 2×4 Flat Purlin (1.50"×3.50" @ 24" O.C.) + 2×6 Fink Truss Chord (1.50"×5.50" @ 4'-0" O.C., ${pitch12}:12 pitch)`,
      foundStack: b.skid
        ? `6×6 Pressure-Treated Ground Skids (5.50"×5.50") @ Grade EL. 0'-0"`
        : `16"×6" Precast Post Pads @ EL. -4'-0" (48" MI Frost) + ${b.stem === MAT.CMU_BLOCK ? '3-Course 8" Nom CMU (7.625"×7.625"×15.625" = 24.0")' : 'Poured Concrete Frost Curb + 4.0" Slab'}`,
      bom: [
        ["Primary Columns", `${totalPosts} × 6×6 PT Posts (5.50"×5.50") @ 8'-0" O.C.`],
        ["Truss Carriers", `2-Ply 2×10 (3.00"×9.25") × ${(runL * 2).toFixed(0)} LF + ${sidePosts * 2} × 1/2" Bolts`],
        ["Roof Trusses", `${trussCount} × ${spanW.toFixed(0)}'-Span 2×6 Fink Trusses @ 4'-0" O.C. (${gussetPlates} 20-ga Plates)`],
        ["Roof Purlins", `${totalPurlinRows} Rows × 2×4 (1.50"×3.50") @ 24.0" O.C. (${purlinLF.toLocaleString()} LF)`],
        [isSteelWall ? "Wall Girts" : "Wall Sheathing", isSteelWall ? `${girtRows} Rows × 2×6 (1.50"×5.50") @ 24.0" O.C. (${girtLF.toLocaleString()} LF)` : `${osbWallSheets} Sheets × 4'×8' 7/16" APA OSB + Lap Siding`],
        ["29-Ga Roof Panels", `${totalRoofSheets} Sheets × 36.0" Net Cov × ${slopeLen.toFixed(1)}' (${roofSheetsPerSlope}/slope)`],
        ...(isSteelWall ? [["29-Ga Wall Panels", `${totalWallSheets} Sheets × 36.0" Net Cov (Sides + Mitered Gables)`]] : []),
        ["#10×1-1/2\" EPDM Screws", `${(roofScrews + wallScrews).toLocaleString()} Screws (${roofScrews.toLocaleString()} roof + ${wallScrews.toLocaleString()} wall @ 9"×24")`],
        ["#12×3/4\" Stitch Screws", `${stitchScrews.toLocaleString()} Sidelap & Vented Ridge-Cap Screws`],
        ["16d Ring-Shank Nails", `${framingNails16d.toLocaleString()} HDG Framing Nails (2 per purlin/girt node)`]
      ]
    };
  }
  if (selId === "STR-11") {
    return {
      code: "IRC Light-Frame Timber Cabin · 5/8\" T1-11 & Shingles",
      explodable: true,
      targetKey: "STR-11",
      wallStack: `4.125" (0.344') = 5/8" T1-11 Grooved Plywood (0.625", grooves @ 8" O.C.) + 2×4 Studs (1.50"×3.50" @ 16.0" O.C.)`,
      roofStack: `4.25" (0.354') = Arch. Shingles (5" exp, 0.25") + 1/2" APA OSB (0.50") + 2×4 Rafters (1.50"×3.50" @ 24.0" O.C.)`,
      foundStack: `6 × 6×6 PT Stilts (5.50"×5.50") embedded to EL. -3'-6" + 2×6 Deck Joists @ 16.0" O.C.`,
      bom: [
        ["Support Stilts", `6 × 6×6 PT Posts (5.50"×5.50") + 12 × 2×6 Knee Braces (24 × 1/2" Lag Bolts)`],
        ["Cabin Studs & Plates", `26 × 2×4 Studs (1.50"×3.50") @ 16.0" O.C. + Double 2×4 Top Plates`],
        ["T1-11 Wall Panels", `8 Sheets × 4'×8' × 5/8" Grooved Plywood (~288 × 8d Galv Nails @ 6"/12")`],
        ["Roof Framing & Deck", `5 × 2×6 Rafter Trusses @ 24.0" O.C. + 4 Sheets × 4'×8' 1/2" APA OSB + Ice/Synthetic Underlayment`],
        ["Individual Shingles", `66 × 39-3/8"×13-1/4" Laminated Arch. Shingles + 6 Starter Strips + 19 × 12"×12" Ridge Caps (~326 × 1-1/4" Roofing Nails)`]
      ]
    };
  }
  if (selId === "RM-PORCH") {
    return {
      code: "IRC R507 / R602 / R905 · Enclosed 3-Season Sun Room / Screened Porch · MI 70 psf Snow",
      explodable: true,
      targetKey: "HOUSE",
      wallStack: `3.50" (0.292') = 4×4 PT Structural Posts (3.50"×3.50") + 2×4 Knee Wall (16.0" O.C.) w/ 3-Course 1×8 Treated Lap Siding + 7 Removable 1"×1-1/2" Extruded-Aluminum 18×16 Fiberglass Screen Panels`,
      roofStack: `7.25" (0.604') = 36" White 29-Ga Ribbed Steel Panels (#10-14 EPDM Screws) + Ice/Synthetic Underlayment + 1/2" APA OSB + 2×6 Trusses (@ 24.0" O.C.) + White Beadboard Ceiling Soffit`,
      foundStack: `18"×8" Frost Strip Footing @ EL. -4'-4" (48" MI Frost) + 8" CMU Frost Stem Wall + 1/2"×10" J-Bolts + 4" MDOT 21AA Gravel + Saw-Cut 4.0" Broom-Finished Concrete Slab`,
      bom: [
        ["Frost Foundation & Slab", `39 LF × 18"×8" Strip Footing + 8" CMU Stem Wall + 11 × 1/2"×10" J-Bolts + 179 SF 4.0" Concrete Slab (2 Control-Jointed Bays)`],
        ["4×4 Posts & Headers", `10 × 4×4 PT Posts (3.50"×3.50" × 7'-9") + 10 × ABA44Z ZMAX Standoff Bases + 3 × 2-Ply 2×6 Headers + 2×6 House Ledger`],
        ["2×4 Knee Wall & Lap", `23 × 2×4 Cripple Studs @ 16.0" O.C. + PT Sole/Sill Plates + 9 Treated 1×8 Lap Boards + 69 × 8d HDG Siding Nails`],
        ["Screen Panels & Doors", `7 × Extruded-Aluminum 18×16 Charcoal Fiberglass Screen Panels + 2 × 2'-10"×6'-8" Hinged Aluminum Screen Doors (6 Stainless Butt Hinges + 2 Latches)`],
        ["Ceiling & Roof Framing", `4 × Vented Beadboard Ceiling Soffits + 8 × 2×6 Trusses @ 24.0" O.C. (64 Gussets + 16 H2.5A Clips) + 6 Sheets 4'×8' 1/2" OSB`],
        ["29-Ga Steel Roof & Screws", `12 × 36.0" White 29-Ga Ribbed Steel Roof Sheets + Vented Ridge Cap + 10' Drip Edge + ~156 × #10-14 × 1-1/2" EPDM Rubber-Washered Screws`]
      ]
    };
  }
  if (selId.startsWith("RM-")) {
    const isGar = selId === "RM-GARAGE";
    return {
      code: "IRC Light-Frame Residential (1978) · AWC NDS · MI 70 psf Snow",
      explodable: true,
      targetKey: "HOUSE",
      wallStack: isGar
        ? `4.438" (0.370') S/W/N Exposed = 12'×8" Lap Siding Planks (0.50") + 7/16" OSB (0.438") + 2×4 Studs (1.50"×3.50" @ 16.0" O.C.) | East Fire-Wall = 4.625" w/ 5/8" Type X`
        : `4.938" (0.411') = 12'×8" Lap Siding Planks (0.50") + 7/16" APA OSB (0.438") + 2×4 Studs (1.50"×3.50" @ 16.0" O.C. w/ R-13) + 1/2" Gypsum (0.50")`,
      roofStack: `6.25" (0.521') = 39-3/8"×13-1/4" Arch. Shingles (5-5/8" exp) + 6' Ice/Water Shield & Synthetic Underlayment + 1/2" APA OSB (0.50") + 2×6 Trusses (@ 24.0" O.C.)`,
      foundStack: `20"×8" Strip Footing @ EL. -8'-8" + 12-Course 8" CMU Wall (7.625" actual) + W8×18 Steel Girder + 2×10 Joists (1.50"×9.25") @ 16.0" O.C. + 3/4" T&G Subfloor`,
      bom: [
        ["Foundation CMU", `~1,080 × 8"×8"×16" CMU Blocks (7.625"×7.625"×15.625") + 2×8 PT Sill + 1/2"×10" J-Bolts`],
        ["L1 Floor Framing", `W8×18 Steel Girder + 68 × 2×10 Joists (1.50"×9.25") @ 16.0" O.C. + 58 Sheets 3/4" T&G`],
        ["Exterior 2×4 Studs", `~236 × 2×4 Studs (1.50"×3.50") @ 16.0" O.C. + Single Bot / Double Top Plates`],
        ["Wall OSB & Lap Planks", `~68 Sheets 4'×8' 7/16" OSB + ~245 Individual 12'×8" Staggered Lap Siding Planks + 16 Low-E Vinyl Windows`],
        ["Front Porch & Back Deck", `East Porch (3 Piers, 12 Joists + LUS28Z, 13 Planks, 45 Balusters, 312 Screws) + North 2-Tier Back Deck (6 Piers, 24 Lag Bolts, 24 Joists + LUS28Z, 35 Planks, 56 Balusters, 796 Screws)`],
        ["South Sun Room & Chimney", `15'×12' Sun Room (10 × 4×4 Posts, 7 Screen Panels, 2 Doors, 12 × 36" Steel Sheets) + 3-Flue Masonry Chimney`],
        ["Engineered Trusses", `64 × 2×6/2×4 Wood Fink Trusses @ 24.0" O.C. across 5 Gable Wings`],
        ["Underlayment & Drip Edge", `36" Self-Adhered Ice & Water Barrier (6' Eaves) + 36" Synthetic Felt + 10' Type-D Drip Edge`],
        ["Individual Arch. Shingles", `~2,370 × 39-3/8"×13-1/4" Laminated Shingles + 92 Starter Strips + 254 × 12"×12" Ridge Caps`],
        ["11-Ga × 1-1/4\" Roof Nails", `~10,360 Hot-Dip Galvanized 3/8"-Head Roofing Nails (4 Nails per Shingle per IRC R905.2.6)`]
      ]
    };
  }
  return null;
}

const VIEW_PRESETS = [
  { id: "compound", group: "Overview & Survey", label: "Compound Overview (Full)", target: { w: 225, n: 695, z: 4 }, az: 0.22, el: 0.68, dist: 430, ortho: false, lvl: "FULL" },
  { id: "estateL1", group: "Overview & Survey", label: "All Buildings — L1 Plan Cut (+4'-8\")", target: { w: 255, n: 705, z: 2 }, az: 0.12, el: 0.92, dist: 440, ortho: false, lvl: "L1" },
  { id: "estateAttic",group:"Overview & Survey",label: "All Buildings — Attic & Truss Framing", target: { w: 255, n: 705, z: 8 }, az: 0.24, el: 0.66, dist: 420, ortho: false, lvl: "ATTIC" },
  { id: "parcel",   group: "Overview & Survey", label: "Full 44.18-Acre Parcel", target: { w: 700, n: 675, z: 0 }, az: 0.08, el: 1.05, dist: 1650, ortho: false, lvl: "FULL" },
  { id: "plan2d",   group: "Overview & Survey", label: "2D Architectural Site Plan (North-Up)", target: { w: 305, n: 695, z: 0 }, az: 0.0, el: 1.568, dist: 620, ortho: true, lvl: "L1" },

  { id: "houseExt", group: "STR-01 Main House", label: "House Exterior (Full T.O.R. +15'-10\")", target: HTarget(212, 581, 6), az: 0.62, el: 0.44, dist: 145, ortho: false, lvl: "FULL" },
  { id: "houseAttic",group:"STR-01 Main House", label: "House L2 Attic & Roof Framing (+8'-10\")", target: HTarget(217, 568, 9), az: 0.35, el: 0.64, dist: 105, ortho: false, lvl: "ATTIC", sel: "RM-LIVING" },
  { id: "house1st", group: "STR-01 Main House", label: "House L1 Plan Cut (4'-0\" A.F.F.)", target: HTarget(215, 568, 3), az: 0.22, el: 0.92, dist: 94, ortho: false, lvl: "L1" },
  { id: "rmLiving", group: "STR-01 Main House", label: "Living Room, Hearth & Closets", target: HTarget(194, 555, 3.5), az: 0.55, el: 0.62, dist: 34, ortho: false, lvl: "TOP", sel: "RM-LIVING" },
  { id: "rmOffice", group: "STR-01 Main House", label: "1st-Floor East Office", target: HTarget(193, 570, 3.5), az: -0.55, el: 0.66, dist: 28, ortho: false, lvl: "TOP", sel: "RM-OFFICE1" },
  { id: "rmBedrooms",group:"STR-01 Main House", label: "Knotty-Pine Bedrooms 2 & 4 + Hall Bath", target: HTarget(201, 581, 3.5), az: 0.35, el: 0.72, dist: 36, ortho: false, lvl: "TOP", sel: "RM-BED4" },
  { id: "rmPrimary",group: "STR-01 Main House", label: "Primary Suite, Split Vanity & Gas WH #2", target: HTarget(193, 600, 3.5), az: -0.62, el: 0.66, dist: 36, ortho: false, lvl: "TOP", sel: "RM-PRIMARY" },
  { id: "rmKitchen",group: "STR-01 Main House", label: "Kitchen, Pantry & Grey Deck", target: HTarget(221, 556, 3.5), az: 2.45, el: 0.58, dist: 38, ortho: false, lvl: "TOP", sel: "RM-KITCHEN" },
  { id: "rmUtility",group: "STR-01 Main House", label: "Laundry, Mudroom & Seafoam Half Bath", target: HTarget(236, 554, 3.5), az: 0.45, el: 0.74, dist: 28, ortho: false, lvl: "TOP", sel: "RM-UTILITY" },
  { id: "rmGarage", group: "STR-01 Main House", label: "Attached Garage — Dual Bays & QO Panel", target: HTarget(253, 555, 4.0), az: 0.65, el: 0.62, dist: 42, ortho: false, lvl: "TOP", sel: "RM-GARAGE" },
  { id: "houseLL",  group: "STR-01 Main House", label: "House B1 — Well Alcove, Furnaces & FPE Panel", target: HTarget(200, 566, 4 - 8), az: 0.42, el: 0.78, dist: 72, ortho: false, lvl: "B1", sel: "RM-LL-MECH" },

  { id: "bldg1",    group: "Outbuildings (1–7)", label: "Building 1 (SW 52×192 Barn)", target: { w: 525, n: 392, z: 8 }, az: 0.85, el: 0.36, dist: 210, ortho: false, sel: "STR-03" },
  { id: "bldg2",    group: "Outbuildings (1–7)", label: "Building 2 (MW 52×192 Barn)", target: { w: 500, n: 564.5, z: 8 }, az: 0.92, el: 0.34, dist: 205, ortho: false, sel: "STR-04" },
  { id: "bldg3",    group: "Outbuildings (1–7)", label: "Building 3 (NW 36×51 Brooder)", target: { w: 440.5, n: 656.5, z: 6 }, az: 0.88, el: 0.38, dist: 120, ortho: false, sel: "STR-05" },
  { id: "bldg4",    group: "Outbuildings (1–7)", label: "Building 4 (40×50 + Amana Furnace)", target: { w: 304.5, n: 678.5, z: 6 }, az: 1.05, el: 0.32, dist: 95, ortho: false, sel: "STR-02" },
  { id: "bldg4Attic",group:"Outbuildings (1–7)", label: "Building 4 — Attic Truss & Liner", target: { w: 304.5, n: 678.5, z: 11 }, az: 0.85, el: 0.56, dist: 82, ortho: false, lvl: "ATTIC", sel: "STR-02" },
  { id: "bldg5",    group: "Outbuildings (1–7)", label: "Building 5 (Central + RV Pad)", target: { w: 238, n: 808.5, z: 6 }, az: 0.85, el: 0.38, dist: 135, ortho: false, sel: "STR-06" },
  { id: "bldg6",    group: "Outbuildings (1–7)", label: "Building 6 (48×153 Concrete Shop)", target: { w: 235, n: 870.0, z: 8 }, az: 0.95, el: 0.34, dist: 185, ortho: false, sel: "STR-07" },
  { id: "bldg6Exp", group: "Outbuildings (1–7)", label: "Building 6 Shop — Exploded Assembly & Screws", target: { w: 247.2, n: 870.0, z: 12 }, az: 0.88, el: 0.36, dist: 195, ortho: false, sel: "STR-07", explode: 0.72 },
  { id: "bldg7",    group: "Outbuildings (1–7)", label: "Building 7 (NE 40×144 M-66 Barn)", target: { w: 97.8, n: 1113.5, z: 8 }, az: 0.65, el: 0.36, dist: 195, ortho: false, sel: "STR-08" },
  { id: "court",    group: "Outbuildings (1–7)", label: "Outdoor Full-Court Sport Court", target: { w: 152.2, n: 710.4, z: 3 }, az: -0.45, el: 0.42, dist: 125, ortho: false, sel: "STR-10" },
  { id: "playhouse",group: "Outbuildings (1–7)", label: "Elevated Stilted Playhouse & Sandbox", target: { w: 338.5, n: 610.0, z: 6 }, az: 1.15, el: 0.32, dist: 46, ortho: false, sel: "STR-11" },

  { id: "septic",   group: "Utilities & Land", label: "Septic Tank, Well & Drain Field (-5'-2\")", target: HTarget(222, 578, 0), az: 2.65, el: 0.58, dist: 88, ortho: false, xrayGround: true, sel: "UTIL-SEPTIC" },
  { id: "aquifer",  group: "Utilities & Land", label: "140' Wellogic Aquifer & Clay Cap Borehole", target: HTarget(214.6, 565.4, -62), az: 0.55, el: 0.28, dist: 185, ortho: false, xrayGround: true, sel: "UTIL-WELL" },
  { id: "water",    group: "Utilities & Land", label: "Underground Water Network (-4'-6\")", target: { w: 350, n: 660, z: 0 }, az: 0.15, el: 0.85, dist: 680, ortho: false, xrayGround: true, sel: "WATER-BLUE" },
  { id: "paddocks", group: "Utilities & Land", label: "Rotational Paddocks & Transfer Alleys (SP-1..5 & NP-1..7)", target: { w: 585, n: 685, z: 0 }, az: 0.02, el: 1.38, dist: 1320, ortho: false },
  { id: "pines",    group: "Utilities & Land", label: "Red Pine Plantation (~6.5 Ac Closed Canopy)", target: { w: 1095, n: 355, z: 24 }, az: 0.62, el: 0.48, dist: 560, ortho: false, sel: "LAND-PINES" },

  { id: "gisTopo",  group: "GIS & Engineering Lenses", label: "USGS 3DEP 1m LiDAR Contours & Runoff", target: { w: 620, n: 675, z: 0 }, az: 0.15, el: 0.96, dist: 1450, ortho: false, gisLens: "topo" },
  { id: "gisSoil",  group: "GIS & Engineering Lenses", label: "USDA SSURGO Soil Survey & Percolation", target: { w: 680, n: 675, z: 0 }, az: 0.05, el: 1.15, dist: 1520, ortho: false, gisLens: "soil", sel: "GIS-SOIL-B" },
  { id: "gisLegal", group: "GIS & Engineering Lenses", label: "200' Mineral Setbacks, Gas Well & ROW", target: { w: 460, n: 615, z: 0 }, az: 0.12, el: 1.02, dist: 1480, ortho: false, gisLens: "legal", sel: "GIS-MINERAL" },
  { id: "gisSolar", group: "GIS & Engineering Lenses", label: "Lake-Effect Wind, 70 psf Snow & Solar PV", target: { w: 355, n: 660, z: 12 }, az: 0.35, el: 0.68, dist: 840, ortho: false, gisLens: "climate" }
];

const ITEMS = {
  "STR-10": {
    id: "STR-10", group: "Grounds & Land", name: "Outdoor Full-Court Sport Court",
    status: "verified", confidence: "GEODETIC ORTHO + DRONE VERIFIED",
    focus: { w: 152.2, n: 710.4, z: 2, dist: 120 },
    elevations: "T.O.S. +0'-2\" · Rim +10'-2\" · Fence T.O.P. +8'-0\"",
    dims: "45'-0\" × 82'-0\" Paved Slab (3,690 sq ft) · Center (W=152.2', N=710.4') · Rotated +37.5° WSW→ENE (~22' Lawn NNE of Primary Wing)",
    materials: "Poured concrete/asphalt court slab · Painted keys & 3-pt arcs · Wood-post & galvanized top-rail WSW wire backstop fence",
    mep: "None (Daylight court · ~22 ft NNE of Primary Suite across mowed lawn)",
    gapIds: [],
    gapsSummary: "Sport court geodetic footprint, ~22' lawn clearance from House, 2 hoops, and WSW backstop verified! Playhouse mapped separately at STR-11.",
    sources: "USGS/ESRI 1ft/px Ortho · Listing-Aerial-North-Rear-and-Garage.png · Video 225e53b3*.mp4",
    notes: "Full 2-hoop basketball & sport court: WSW end has wood-post & top-rail wire backstop fence (~22' clear of Primary Suite North gable) and gooseneck pole w/ white backboard; ENE end has black pole w/ arched white backboard."
  },
  "STR-11": {
    id: "STR-11", group: "Grounds & Land", name: "Elevated Stilted Wood Playhouse & Ground Sandbox",
    status: "verified", confidence: "PHOTO + MLS VERIFIED",
    focus: { w: 338.5, n: 610.0, z: 6, dist: 45 },
    elevations: "B.O.F. -3'-6\" · Sandbox +0'-8\" · Balcony F.F.E. +5'-2\" · Rail +8'-0\" · T.O.R. +12'-6\"",
    dims: "~8'-4\" × 11'-6\" Overall (8'×8' Cabin + 3'-6\" Balcony) · Grove at (W=338.5', N=610.0')",
    materials: "6 treated wood 6×6 posts w/ diagonal knee-braces · Ground wood sandbox w/ plank cover · Weathered grey railed deck · Red vertical grooved T1-11 cabin & shingle gable roof",
    mep: "Unpowered · Rear treated-wood rung ladder · Front entry door & square side windows",
    gapIds: [],
    gapsSummary: "Verified on-site in 2026-12-03 photos (PXL_20261203_210024959 & 210038539.jpg) — GAP-051 closed!",
    sources: "PXL_20261203_210024959.jpg · PXL_20261203_210038539.jpg · MLS Listing Remarks",
    notes: "Tucked into the pine/hardwood grove just WSW of the Attached Garage; red gable of Building 4/5 visible ENE through the trees."
  },
  "RM-LIVING": {
    id: "RM-LIVING", group: "STR-01 House (L1 · +0'-8\" F.F.E.)", name: "Living Room, Entry Foyer & Coat Closet",
    status: "partial", confidence: "PHOTO + PLAN VERIFIED",
    focus: HFocus(194, 555, 3.5, 34),
    elevations: "L1 F.F.E. +0'-8\" · T.O.P. / Attic +8'-10\" · T.O.R. +15'-10\" · Chimney +19'-6\"",
    dims: "17'-2\" N–S × 12'-1\" E–W · Survey W=181.0'–193.5', N=609.0'–626.3'",
    materials: "Skip-trowel ceiling · Smooth off-white drywall · Tan cut-pile carpet · Stacked-ledgestone full-width hearth",
    mep: "Cast-iron wood fireplace insert (double doors + hearth vent) · 3-flue chimney · Flush dome light · N return grille",
    gapIds: ["GAP-065", "GAP-036", "GAP-037"],
    gapsSummary: "Measure exact A.F.F. ceiling height, window sill/head heights, and fireplace insert plate.",
    sources: "14 Living Room Photos (2026-12-03) · Harr Creative 1st-Floor Plan",
    notes: "East front wall faces S M-66 Hwy w/ wood deck, 3-part picture window, and white 3-lite entry door. Directly behind the door swing sits the 3'-6\"×2'-11\" South-facing Coat Closet."
  },
  "RM-OFFICE1": {
    id: "RM-OFFICE1", group: "STR-01 House (L1 · +0'-8\" F.F.E.)", name: "1st-Floor East Office",
    status: "partial", confidence: "PHOTO + PLAN VERIFIED",
    focus: HFocus(193, 571, 3.5, 28),
    elevations: "L1 F.F.E. +0'-8\" · T.O.P. / Attic Joists +8'-10\" · T.O.R. +15'-10\"",
    dims: "10'-2\" E–W × 10'-6\" N–S (+ 7'-0\"×2'-11\" Closet Alcove) · W=181.0'–191.7'",
    materials: "Light-grey painted vertical grooved T1-11 wood paneling (~8\" spacing) on all 4 walls & ceiling · Berber carpet",
    mep: "Centered rectangular wrap-around LED fixture · High-wall HVAC supply · Portable AC vented at East window",
    gapIds: ["GAP-061"],
    gapsSummary: "Tape-verify A.F.F. ceiling height, East window sill/head height, and receptacle offsets.",
    sources: "11 Office Photos (2026-12-03) · Harr Creative 1st-Floor Plan ('Bedroom 3')",
    notes: "Open 2'-11\"-deep closet alcove on South wall fitted with 4 full-width white shelves. Switch Level to 'ATTIC' to inspect overhead ceiling joists, insulation & rafters."
  },
  "RM-DINING": {
    id: "RM-DINING", group: "STR-01 House (L1 · +0'-8\" F.F.E.)", name: "Dining Room & Double Pass-Through Stairwell",
    status: "partial", confidence: "PHOTO + PLAN VERIFIED",
    focus: HFocus(207, 554, 3.5, 34),
    elevations: "L1 F.F.E. +0'-8\" · Sill +3'-10\" · T.O.P. +8'-10\" · Stair run to B1 (-8'-0\")",
    dims: "19'-4\" N–S × 9'-3\" E–W · Survey W=193.5'–205.8', N=609.0'–628.4'",
    materials: "Dark charcoal/espresso wood-look plank · Skip-trowel ceiling · White bullnose pass-through sills",
    mep: "2 flush ceiling dome lights · Baseboard supply register · Multi-gang switches by Porch door",
    gapIds: ["GAP-065"],
    gapsSummary: "Tape-verify ceiling height and pass-through sill/head elevations A.F.F.",
    sources: "DiningRoom_01.jpg · LivingRoom_PassThrough_13.jpg · PXL_20260530_150349400.jpg",
    notes: "Double-sided half-wall stairwell box links Living & Dining and descends 8'-8\" to B1 Lower Level."
  },
  "RM-PORCH": {
    id: "RM-PORCH", group: "STR-01 House (L1 · +0'-8\" F.F.E.)", name: "Screened Porch (South-East)",
    status: "partial", confidence: "PHOTO + GIS VERIFIED",
    focus: HFocus(205, 539, 3.5, 36),
    elevations: "T.O.S. +0'-5\" · Knee-Wall +2'-4\" · Eave +8'-2\" · T.O.R. +10'-5\"",
    dims: "15'-0\" E–W × 11'-11\" N–S · Survey W=190.5'–205.5', N=597.1'–609.0'",
    materials: "Poured concrete slab floor · 3-board pressure-treated wood knee-wall · Treated posts & full-height screens · White metal roof",
    mep: "Morning East sun exposure · East & West storm/screen exterior doors",
    gapIds: ["GAP-065"],
    gapsSummary: "Measure knee-wall height and porch plate/ridge elevation.",
    sources: "ScreenedPorch_01.jpg · Listing Aerial · GIS Ortho Map",
    notes: "Steps down 3\" from Dining F.F.E. onto poured concrete porch slab overlooking East perennial garden."
  },
  "RM-KITCHEN": {
    id: "RM-KITCHEN", group: "STR-01 House (L1 · +0'-8\" F.F.E.)", name: "Kitchen, Breakfast & Two-Tier Grey Deck",
    status: "partial", confidence: "PHOTO + VIDEO VERIFIED",
    focus: HFocus(221, 556, 3.5, 38),
    elevations: "Crawlspace Sand -3'-8\" · L1 F.F.E. +0'-8\" · Upper Deck +0'-6\" · Lower Deck +0'-3\" · T.O.P. +8'-10\" · T.O.R. +14'-7\"",
    dims: "17'-8\" E–W × 19'-2\" N–S · 1990 Crawlspace Below w/ Garage East CMU Cutout · Survey W=205.8'–223.4', N=609.0'–628.2'",
    materials: "L1: Weathered grey/taupe LVP · Honey-oak cabinets · Dark laminate · Subway tile · N shiplap · 1990 Crawlspace Below ([PHOTO-VERIFIED 2026-12-13]): Uninsulated 2×10 joists @ 16\" O.C. + 3/4\" APA OSB (NER-124), bare dry sand floor, 1\" pink XPS perimeter foam on 8\" CMU stem walls w/ vent cutouts",
    mep: "L1: 3 black wire-cage pendants + cans · GE Range (APP-03) + SS Hood · Fridge (APP-04) · DW (APP-07) · 1990 Crawlspace Below: Suspended horizontal Amana 90%+ LP Furnace #2 (QO Ckt 7) on Unistrut/threaded rods + UL 181 flex ducts + Copper/Legend valve -> Blue PEX manifold + 3\"/2\" PVC DWV cleanout + grey PVC conduit",
    gapIds: ["GAP-064", "GAP-060", "GAP-036", "GAP-037", "GAP-038"],
    gapsSummary: "1990 West-Addition crawlspace framing, 1\" pink XPS, horizontal Amana LP Furnace #2, flex ducts, copper/PEX manifold & PVC DWV verified (2026-12-13)! Appliance serials still optional.",
    sources: "PXL_20261213_234354046..234510073.jpg · Kitchen_Dining_01.jpg · PXL_20260530_113456311 & 113515280",
    notes: "Countertops at 3'-0\" A.F.F. (EL. +3'-8\"); 1990 West-Addition crawlspace is accessed via a knocked-out 3-course opening in the Garage East 8\" CMU stem wall."
  },
  "RM-UTILITY": {
    id: "RM-UTILITY", group: "STR-01 House (L1 · +0'-8\" F.F.E.)", name: "Walk-In Pantry, Laundry Mudroom & Half Bath",
    status: "verified", confidence: "PHOTO VERIFIED (2026-12-05)",
    focus: HFocus(236, 555, 3.5, 32),
    elevations: "L1 F.F.E. +0'-8\" · T.O.P. / Attic +8'-10\" · T.O.R. +14'-7\"",
    dims: "Pantry: 6'-0\"×5'-5\" · Laundry: 6'-4\"×11'-5\" · Half Bath: 6'-0\"×5'-0\"",
    materials: "Pantry: 6-tier white L-shelving · Mudroom: white shiplap coat/boot cubby & black floor register · Laundry: built-in speckled laminate counter w/ grey drop-in sink · Half Bath: 8\"×8\" seafoam tile, oak trim & ivy border",
    mep: "Graphite front-load Washer & Dryer (APP-01, APP-02) w/ recessed washer box · Built-in utility sink + GFCI · Half Bath white pedestal sink, oak medicine cabinet, toilet & 2-gang ivory switch · Fed by Square D QO Panel (Ckts 5, 16, 18, 20 & 17/19)",
    gapIds: ["GAP-064"],
    gapsSummary: "Laundry, Mudroom & Half Bath fully photo-verified (2026-12-05)! Snap Washer/Dryer model stickers inside door rims if desired.",
    sources: "PXL_20261205_003319..003356.jpg ([57..73]) · Pantry_01..02.jpg · Harr Creative Plan",
    notes: "All 1990 West-Addition utility & half-bath branch circuits (Recepts #18–23, Washer Ckt 20, 30A Dryer Ckt 17/19) trace directly to the Garage Square D QOC24U panel."
  },
  "RM-GARAGE": {
    id: "RM-GARAGE", group: "STR-01 House (L1 · +0'-5\" T.O.S.)", name: "Attached 2.5-Car Cross-Gable Garage",
    status: "verified", confidence: "PHOTO + ENVELOPE + DIRECTORY VERIFIED",
    focus: HFocus(254, 554, 4, 44),
    elevations: "B.O.F. -4'-0\" · T.O.S. +0'-5\" · Stem Curb +1'-6\" · T.O.P. +8'-10\" · T.O.R. +15'-5\"",
    dims: "22'-10\" E–W × 19'-6\" N–S int (24'×23.4' ext) · Ceiling 8'-6\" · Survey W=234.8'–258.8', N=607.2'–630.6'",
    materials: "Exterior ([PHOTO-VERIFIED 2026-12-12]): Pale mist blue-grey Double-4 (~4\" exposure) horizontal vinyl lap siding w/ matching corner posts, white soffits & arched-top 9-lite burgundy steel NW walk door · Interior: 2-course 8\" hollow CMU curb (perlite core fill in progress), 2×8 PT mudsill, active Dec 2026 3.5\" R-15 Rockwool batts + orange fireblock air-sealing in outer 2×4 studs @ 16\" O.C. over OSB, compact low 1-over-1 wood windows (~36\" sill / ~73\" head), white drywall E fire-wall/ceiling & TWO 9'×7' steel sectional doors",
    mep: "Square D QO 24-Space Load Center PNL-STR01-GAR (Cat. QOC24U — feeds entire 1990 West Addition including Crawlspace Amana LP Furnace #2 Ckt 7!) · Chamberlain (East) + ~1990 Genie (West) openers · Crawlspace Furnace #2 2\" PVC ceiling flue -> N gable cap",
    gapIds: ["GAP-070"],
    gapsSummary: "Exterior Double-4 vinyl siding, active R-15 Rockwool + fireblock foam, 2×8 mudsill, low windows & QOC24U directory verified (2026-12-12)! Only external MTR-01 main service disconnect rating remains.",
    sources: "PXL_20261212_204110148..204121539.jpg · PXL_20261205_003430945 & 003438728.jpg · PXL_20261203_210224383.jpg",
    notes: "PNL-STR01-GAR feeds the entire 1990 West Addition; East CMU curb holds a 3-course knocked-out crawlspace access opening with plugged foam test ports."
  },
  "RM-PRIMARY": {
    id: "RM-PRIMARY", group: "STR-01 House (L1 · +0'-8\" F.F.E.)", name: "Primary Bedroom Suite, Dressing Vanity & Gas WH Closet",
    status: "verified", confidence: "PHOTO + SUB-PANEL VERIFIED (2026-12-05)",
    focus: HFocus(193, 600, 3.5, 40),
    elevations: "L1 F.F.E. +0'-8\" · T.O.P. / Attic +8'-10\" · T.O.R. +14'-10\" · NE Galv B-Vent +17'-6\"",
    dims: "Bed + Study Nook: 16'-5\"×19'-7\" · Dual NE Closets · Split Dressing Vanity · En-Suite Bath + Gas WH Closet",
    materials: "Sage/olive painted drywall w/ medium honey-oak trim · Swirled plaster ceiling · Plush warm beige carpet · Diamond-pattern vinyl in En-Suite Bath · Louvered solid oak utility door",
    mep: "Dedicated Bradford White LP Gas Atmospheric-Vent Water Heater #2 inside Primary Bath louvered closet (vents through NE galvanized roof stack!) · Flush Westinghouse 5-circuit Sub-Panel PNL-STR01-PRI in Primary Hall Linen Closet · 5-blade ceiling fan + 2 domes + twin vanity sconces + bath exhaust fan",
    gapIds: [],
    gapsSummary: "Primary Suite, Linen Sub-Panel (Westinghouse), Split Vanity, En-Suite Shower/Toilet & Bradford White LP Water Heater #2 verified (2026-12-05 — GAP-066 closed)!",
    sources: "PXL_20261205_003609..003745.jpg ([112..136]) · Harr Creative Plan · Drone Aerials",
    notes: "Built as a ~late-1970s/early-1980s NE addition (Westinghouse '676 15' flush sub-panel in entry linen closet) with its own dedicated Bradford White propane water heater so hot water is instantaneous at the far NE wing."
  },
  "RM-BED2": {
    id: "RM-BED2", group: "STR-01 House (L1 · +0'-8\" F.F.E.)", name: "Bedroom 2 (East Golden Knotty-Pine Cabin Room)",
    status: "verified", confidence: "PHOTO VERIFIED (2026-12-05)",
    focus: HFocus(193, 583, 3.5, 30),
    elevations: "L1 F.F.E. +0'-8\" · T.O.P. / Attic +8'-10\" · T.O.R. +15'-10\"",
    dims: "11'-4\" × 10'-5\" (+ Birch Double-Door North Closet) · Survey W=181.0'–191.7', N=639.7'–654.0'",
    materials: "1960 golden honey vertical knotty-pine T&G walls (E/S/W) & T&G pine ceiling · White drywall North closet wall w/ flush birch doors & wire shelving · Blush/rose-taupe carpet",
    mep: "Original 1960 brown metal perimeter baseboard supply diffuser centered under East bronze window · Ceiling flush dome light · 1960 sparse branch outlets",
    gapIds: [],
    gapsSummary: "Bedroom 2 knotty-pine walls/ceiling, East window baseboard register, and birch closet verified (2026-12-05 — GAP-067 closed)!",
    sources: "PXL_20261205_003548..003604.jpg ([103..111]) · Harr Creative Plan",
    notes: "Preserves original 1960 golden knotty-pine tongue-and-groove cabin walls and ceiling, paired with a white drywall closet partition along the Primary Suite entry hall."
  },
  "RM-BED4": {
    id: "RM-BED4", group: "STR-01 House (L1 · +0'-8\" F.F.E.)", name: "Bedroom 4 (Reddish Knotty-Pine), North Hall & Full Bath",
    status: "verified", confidence: "PHOTO VERIFIED (2026-12-05)",
    focus: HFocus(208, 576, 3.5, 34),
    elevations: "L1 F.F.E. +0'-8\" · Wainscot +3'-8\" · Hall Attic Hatch +8'-10\" · T.O.R. +15'-10\"",
    dims: "Full Hall Bath: 7'-0\"×10'-6\" · Bed 4: 12'-11\"×10'-6\" (+ Sliding Knotty-Pine Closet)",
    materials: "Bed 4: 1960 reddish-amber vertical knotty-pine T&G on ALL walls, ceiling & sliding closet + 4 wood shelves · Full Bath: 12\"×12\" cream tile, beadboard wainscot, 4\"×4\" tub tile w/ black diamonds",
    mep: "Bed 4: 1960 perimeter baseboard diffuser under window + high-wall brown return grille above door + brass ceiling light · Bath: 3-light vanity bar, exhaust fan, 20A GFCI, chrome lever shower valve & handheld wand",
    gapIds: [],
    gapsSummary: "Full Hall Bath, North Hallway, and Bedroom 4 knotty-pine interior & closet verified (2026-12-05 — GAP-067 closed)!",
    sources: "PXL_20261205_003445..003544.jpg ([85..102]) · FullHallBath_01.jpg · Hallway_01.jpg",
    notes: "Bedroom 4 retains 100% original 1960 reddish knotty-pine tongue-and-groove plank walls, ceiling, and sliding bypass closet doors."
  },
  "RM-LL-FAM": {
    id: "RM-LL-FAM", group: "STR-01 House (B1 · -8'-0\" T.O.S.)", name: "Lower Level Family Room, Central Hall & SE Office",
    status: "verified", confidence: "PHOTO + TAPE VERIFIED (2026-12-13)",
    focus: HFocus(198, 572, -4, 48),
    elevations: "B.O.F. -8'-8\" · B1 T.O.S. -8'-0\" · B.O. Joist -0'-8\" (88.0\" = 7'-4\" Clear!) · L1 F.F.E. +0'-8\"",
    dims: "NE Family Room: 16'-2\"×24'-2\" · Central Hall + Closet · SE Office: 15'-5\"×11'-2\" (+ CMU Root Cellar) · 88.0\" Slab-to-Joist Clear",
    materials: "Family Room: country-blue upper walls w/ house border, 1970s woodgrain wainscot, wood-boxed center column, drywall beam soffit & beige carpet (NO wood stove; zero moisture intrusion observed 2026-12-13!) · SE Office: 2'×2' acoustic grid ceiling, grooved paneling & CMU cold closet",
    mep: "Family Room: 2 square recessed ceiling light boxes, 2 ceiling supply registers, NW louvered bifold crouch-doorway (+7.0\" step-up curb into NW Well Vault) · SE Office: high-wall grilles & outlets · Hall: T&G wood wall, globe light & built-in cabinet",
    gapIds: [],
    gapsSummary: "Basement Family Room, Central Hall, SE Office, 88.0\" (7'-4\") slab-to-joist height & dry moisture baseline verified (2026-12-13)!",
    sources: "Owner Measurement (2026-12-13) · PXL_20261205_002759..002935 & 003130..003219.jpg · Harr Creative Plan",
    notes: "Measured vertical structural clearance from basement slab to bottom of 1st-floor joists is 88.0\" (7'-4\"), with zero visible signs of moisture intrusion or efflorescence."
  },
  "RM-LL-MECH": {
    id: "RM-LL-MECH", group: "STR-01 House (B1 · -8'-0\" T.O.S.)", name: "Basement Mech Corridor, Storage 2 & NW Underground Well Vault",
    status: "verified", confidence: "PHOTO + BLOCK-COUNT + PANEL VERIFIED (2026-12-14)",
    focus: HFocus(206, 558, -4, 42),
    elevations: "B.O.F. -8'-8\" · B1 T.O.S. -8'-0\" (88.0\" Clear to Joists) · Well Vault Sand -7'-5\" (+7\" Curb) to Lid -2'-0\"",
    dims: "Storage 1 (SW Mech): 25'-4\"×8'-2\" · Storage 2 (WH/Freezer): 7'-9\"×10'-10\" · NW Well Vault ([PHOTO + OWNER-VERIFIED 2026-12-14]): Exact 3.5×4.0 CMU Blocks = 4'-8\" (56\") E–W × 5'-4\" (64\") N–S × 5'-5\" (64\"–66\") H",
    materials: "Unfinished 8\"×16\" CMU block perimeter (zero moisture intrusion) · 2×10 joists @ 16\" O.C. · NW Well Vault: flat 8\" CMU walls straight to sand floor + 31\"×52\" SW louvered bifold doorway over +7.0\" concrete step-up curb",
    mep: "PNL-STR01-MAIN: Vintage FPE Stab-Lok 24-space main panel · Storage 1: 1960 Core 90%+ LP Upflow Furnace #1 (FPE Ckt 5) + Retired brown Wood Furnace (uncoupled 6\" flue) · Storage 2: Electric WH #1 + Chest Freezer + 1960 galv/PVC bath stack · 2 PSI interior LP piping stepping down to 11\" W.C. at local regulators · NW Well Vault: NE 4\" steel well (140'), Amtrol Well-X-Trol, upper E-wall Franklin 240V box, retired 1960 piston pump & Bronze DCVA w/ 40–50 PSI blowout port feeding TWO valved Course-3 West exits (BLD-06 North & BLD-02 West trunks)",
    gapIds: ["GAP-038"],
    gapsSummary: "NW Well Vault true CMU-block dimensions (4'-8\"×5'-4\"×5'-5\" H), +7\" curb, pipe penetrations, 88.0\" joist clearance, 2 PSI interior LP gas & Amana Crawlspace Furnace #2 verified (2026-12-13/14)!",
    sources: "Owner Measurement (2026-12-14) · PXL_20261205_002940..003242.jpg · Top Notch Inv #11776 & #12598",
    notes: "House operates two active condensing LP furnaces: 1960 Core upflow LP Furnace #1 in Basement Storage 1 (FPE Ckt 5) and 1990 West-Addition horizontal Amana LP Furnace #2 suspended in the Kitchen crawlspace (QO Ckt 7)."
  },
  "STR-03": {
    id: "STR-03", group: "Outbuildings (1–7)", name: "Building 1 (SW 52' × 192' Pole Barn · Barn #1)",
    status: "partial", confidence: "PHOTO + GEODETIC ORTHO",
    focus: { w: 525, n: 392, z: 9, dist: 220 },
    elevations: "B.O.F. -4'-0\" · FIN.GR. 0'-0\" (1,124.5' LiDAR) · T.O.W. +2'-0\" CMU · B.O.T. +12'-0\" · T.O.R. +20'-6\"",
    dims: "52' × 192' Exact NFBA (24 × 8' Bays · 9,984 sq ft) · Center (W=536.0', N=392.0') · -6.2° WNW",
    materials: "3-course CMU stem + whitewashed/OSB lower liner · Continuous ~4.5' daylight curtain band · Dark-red steel · Unpaved dirt/soil interior floor ([OWNER-VERIFIED 2026-12-14]) · Clear-span wood Fink trusses @ 4'-0\" O.C. w/ 2×4 purlins @ 24\" O.C.",
    mep: "Shared GLE MTR-01 pole transformer feeder (Buildings #1–#5 · [OWNER-VERIFIED 2026-12-13]) · BLD-05 Center-Post Frost-Free Hydrant (Winterized 2026-11-29) · Isolated East galvanized manifold · Former NE feed silo removed",
    gapIds: ["GAP-024", "GAP-040", "GAP-041"],
    gapsSummary: "4' O.C. Fink truss & purlin framing verified via archive interior photo! Photograph electrical sub-panel & measure exact eave.",
    sources: "STR-03_Building1_EastGable_01.jpg · Archive Interior Barn Photo · ESRI 1ft/px Ortho",
    notes: "Select 'ATTIC' on the Storey Pole to inspect the full 52'-span wood Fink roof trusses above EL. +12'-0\"."
  },
  "STR-04": {
    id: "STR-04", group: "Outbuildings (1–7)", name: "Building 2 (MW 52' × 192' Pole Barn · Barn #2)",
    status: "partial", confidence: "PHOTO + VIDEO + GEODETIC ORTHO",
    focus: { w: 502, n: 564.5, z: 9, dist: 220 },
    elevations: "B.O.F. -4'-0\" · FIN.GR. 0'-0\" (1,129.8' LiDAR) · T.O.W. +2'-0\" CMU · B.O.T. +12'-0\" · T.O.R. +20'-6\"",
    dims: "52' × 192' Exact NFBA (24 × 8' Bays · 9,984 sq ft) · Center (W=512.0', N=564.5') · -5.7° WNW",
    materials: "CMU stem + lower OSB liner · Unpaved dirt/soil interior floor ([OWNER-VERIFIED 2026-12-14]) · Continuous ~4.5' daylight curtain band · Symmetrical 3-bay East gable · 52' wood Fink trusses @ 4'-0\" O.C.",
    mep: "Shared GLE MTR-01 pole transformer feeder (Buildings #1–#5 · [OWNER-VERIFIED 2026-12-13]) · BLD-04 Blue Water Line (pending blowout verification) · Former SE bulk feed silo removed",
    gapIds: ["GAP-023", "GAP-042", "GAP-043"],
    gapsSummary: "Locate BLD-04 interior hydrant for blowout, tape-verify bays, and check electrical sub-panel.",
    sources: "Archive Interior Barn Photo · Videos PXL_20260528_011040951.mp4 & 011245369.mp4 · ESRI 1ft/px Ortho",
    notes: "Symmetrical East gable has center walk door flanked by two ~10'×10' bays + peak attic louver vent."
  },
  "STR-05": {
    id: "STR-05", group: "Outbuildings (1–7)", name: "Building 3 (NW 36' × 51' Enclosed Barn · Barn #3)",
    status: "partial", confidence: "VIDEO + GEODETIC ORTHO",
    focus: { w: 440.5, n: 656.5, z: 7, dist: 125 },
    elevations: "B.O.F. -4'-0\" · T.O.W. +2'-0\" CMU · B.O.T./Attic +10'-0\" · T.O.R. +15'-6\"",
    dims: "36' × 51' Ortho (1,836 sq ft) · Center (W=440.5', N=656.5') · -3.3° WNW",
    materials: "CMU block stem wall · Unpaved dirt/soil interior floor ([OWNER-VERIFIED 2026-12-14]) · Full-height enclosed dark-red vertical steel · 36' clear-span wood trusses & insulated attic",
    mep: "Shared GLE MTR-01 pole transformer feeder (Buildings #1–#5 · [OWNER-VERIFIED 2026-12-13]) · BLD-03 West Blue Branch from Building 4 · Check brooder LP gas & sub-panel",
    gapIds: ["GAP-023", "GAP-044", "GAP-045"],
    gapsSummary: "Inspect interior ceiling/attic insulation, locate BLD-03 hydrant, and check gas/electric.",
    sources: "Videos PXL_20260528_011040951.mp4 & 011245369.mp4 · ESRI 1ft/px Ortho",
    notes: "Enclosed heated brooder shell; check attic hatch for blown insulation above EL. +10'-0\"."
  },
  "STR-02": {
    id: "STR-02", group: "Outbuildings (1–7)", name: "Building 4 (40' × 50' Front Building · Pilot #1)",
    status: "partial", confidence: "PHOTO + HVAC + GEODETIC ORTHO",
    focus: { w: 304.5, n: 678.5, z: 7, dist: 98 },
    elevations: "B.O.F. -4'-0\" · T.O.S. +0'-4\" (1,135.5' LiDAR) · Ceiling Liner +11'-8\" · Attic +12'-0\"..+18'-6\" T.O.R.",
    dims: "40'-0\" N–S × 50'-0\" E–W (2,000 sq ft) · Center (W=304.5', N=678.5') · -3.4° WNW",
    materials: "Horizontal red wood lap siding · Poured concrete interior slab ([PHOTO + OWNER-VERIFIED 2026-12-14]) · Flat white ceiling liner @ +11'-8\" · 40' Fink attic trusses @ 4' O.C.",
    mep: "Shared GLE MTR-01 pole transformer feeder (Buildings #1–#5 · [OWNER-VERIFIED 2026-12-13]) · Amana LP Forced-Air Furnace (Top Notch Inv #11776: good condition, rusted heat shield; fed by LP-02/LP-03) · NE Through-Wall AC · East attic louver + twin floodlights · BLD-02 Hub · PNL-STR02",
    gapIds: ["GAP-003", "GAP-004", "GAP-005", "GAP-006", "GAP-007", "GAP-008", "GAP-010", "GAP-011"],
    gapsSummary: "Exterior & Amana LP furnace verified! Next inside walk: verify ceiling liner height, PNL-STR02 & floor drains.",
    sources: "Top Notch Inv #11776 (2026-09-30) · PXL_20260526_001342191.jpg · ESRI 1ft/px Ortho",
    notes: "Equipped with an Amana LP furnace in the conditioned zone + full enclosed attic above +11'-8\" ceiling liner."
  },
  "STR-06": {
    id: "STR-06", group: "Outbuildings (1–7)", name: "Building 5 (Central 36' × 62' Barn & RV Pad · Barn #4)",
    status: "partial", confidence: "PHOTO + GEODETIC ORTHO",
    focus: { w: 238.0, n: 808.5, z: 7, dist: 145 },
    elevations: "B.O.F. -4'-0\" · Interior Slab +0'-4\" · RV Pad T.O.S. +0'-3\" · B.O.T./Attic +12'-0\" · T.O.R. +18'-0\"",
    dims: "36' × 62' Barn (2,232 sq ft · Center W=254.0', N=808.5' · E–W Drive-Through Lane) + 43' × 38' East Concrete RV Pad",
    materials: "Treated skirt board · Poured concrete interior floor slab & existing center East–West drive-through lane/doors ([OWNER-VERIFIED 2026-12-14]) · Horizontal red wood lap walls · 3 red wooden box exhaust-fan hoods on eave wall · Galvanized corrugated upper gable & sliding doors",
    mep: "Shared GLE MTR-01 pole transformer feeder (Buildings #1–#5 · [OWNER-VERIFIED 2026-12-13]) · LP-02/LP-03 Propane Tanks Serve Bldg #5 / #6 Zone · BLD-06 North Blue Trunk · 3 agricultural wall exhaust fans · Check 30A/50A RV shore power on East pad",
    gapIds: ["GAP-023", "GAP-046", "GAP-047"],
    gapsSummary: "Sidewall exhaust-fan hoods verified via winter archive photo! Check interior framing, BLD-06 hydrant & RV power.",
    sources: "STR-06_Building5_SlidingDoor_01..04.jpg · Archive Winter Barn Photo · ESRI 1ft/px Ortho",
    notes: "Upper gable corrugated steel encloses the +12'-0\" to +18'-0\" truss zone; 3 red box exhaust-fan hoods project along the South eave."
  },
  "STR-07": {
    id: "STR-07", group: "Outbuildings (1–7)", name: "Building 6 (48' × 153' Concrete Shop · Barn #5)",
    status: "partial", confidence: "PHOTO + GEODETIC ORTHO",
    focus: { w: 247.2, n: 870.0, z: 9, dist: 190 },
    elevations: "B.O.F. -4'-0\" · T.O.S. +0'-4\" (1,137.5' LiDAR) · Stem Curb +1'-2\" · B.O.T. +13'-0\" · T.O.R. +21'-0\"",
    dims: "48' × 153' Ortho (7,344 sq ft) · Center (W=247.2', N=870.0') · -4.5° WNW",
    materials: "Poured concrete interior floor slab ([PHOTO + OWNER-VERIFIED 2026-12-14]) & stem curb · White vertical ribbed steel walls & gable roof · 48' clear-span shop trusses",
    mep: "Served by Dedicated Ag Meter MTR-02 ([OWNER-VERIFIED 2026-12-13], GLE Acct #609501003 w/ Bldg #7) · LP-02/LP-03 zone · BLD-07 Blue Water Line · Shop Sub-Panel PNL-STR07-SHOP",
    gapIds: ["GAP-023", "GAP-031", "GAP-032", "GAP-033", "GAP-034", "GAP-035"],
    gapsSummary: "Verify 13'-0\" clear B.O.T. headroom for vehicle lift & measure truss O.C. spacing.",
    sources: "Listing-Barn4-RV-Pad-and-Propane-Tanks.png · PXL_20260523_203250506.jpg · ESRI 1ft/px Ortho",
    notes: "Highest clear-span eave (+13'-0\" B.O.T.) and ridge (+21'-0\" T.O.R.) among the workshop buildings."
  },
  "STR-08": {
    id: "STR-08", group: "Outbuildings (1–7)", name: "Building 7 (NE 40' × 144' M-66 Barn · Barn #6)",
    status: "partial", confidence: "GEODETIC ORTHO + UTILITY VERIFIED",
    focus: { w: 97.8, n: 1113.5, z: 9, dist: 205 },
    elevations: "B.O.F. -4'-0\" · FIN.GR. 0'-0\" (1,139.5' LiDAR) · T.O.W. +2'-0\" CMU · B.O.T. +13'-0\" · T.O.R. +20'-0\"",
    dims: "40'-0\" × 144'-0\" NFBA (18 × 8' Bays · 5,760 sq ft) · Center (W=97.8', N=1113.5') · -0.4° N–S",
    materials: "CMU block stem wall · Unpaved dirt/soil interior floor ([OWNER-VERIFIED 2026-12-14]) · White vertical ribbed steel siding & roof · 40' E–W clear-span trusses (former West feed silo removed)",
    mep: "MTR-02 Dedicated Great Lakes Energy Service (Acct #609501003 · Serves Bldgs #6 & #7 [OWNER-VERIFIED 2026-12-13] · weatherhead EL. +15'-2\") · BLD-08 Frost-Free Y-Hydrant",
    gapIds: ["GAP-048", "GAP-049"],
    gapsSummary: "Great Lakes Energy Acct #609501003 confirmed! Photograph MTR-02 disconnect amperage & interior breaker panel.",
    sources: "Great Lakes Energy Billing · ESRI 1ft/px Ortho · Seasonal Water Tracker",
    notes: "Highest natural grade among buildings (1,139.5' NAVD88); oriented N–S with 40'-span E–W roof trusses."
  },
  "STR-09": {
    id: "STR-09", group: "Outbuildings (1–7)", name: "Pasture Shelter (12' × 16')",
    status: "partial", confidence: "VIDEO + PHOTO + GEODETIC ORTHO",
    focus: { w: 651.0, n: 746.0, z: 4, dist: 72 },
    elevations: "Skid Base 0'-0\" · Eave +8'-0\" · T.O.R. +11'-0\"",
    dims: "12'-0\" × 16'-0\" (192 sq ft) · Center (W=651.0', N=746.0', -5.0°) in Paddock NP-4",
    materials: "Dark maroon/brown siding · White corner & bay trim · White metal gable/saltbox roof · Open East bay",
    mep: "Unpowered · Inside South end of Paddock NP-4 near South pasture gate",
    gapIds: ["GAP-050"],
    gapsSummary: "Quick tape check of 12'×16' footprint and skid/sill condition.",
    sources: "Video PXL_20260528_011245369.mp4 · Pasture_Shelter_Overview_01.jpg · ESRI 1ft/px Ortho",
    notes: "Features a wide open East-facing livestock shelter opening behind a wooden pasture gate."
  },
  "UTIL-SEPTIC": {
    id: "UTIL-SEPTIC", group: "Utilities & Infrastructure", name: "Septic Tank (Pumped 2026) & NW Drain Field",
    status: "verified", confidence: "VERIFIED (PUMPED 2026)",
    focus: HFocus(222, 578, 0, 85),
    elevations: "Cleanout Risers +0'-2\" · Tank Invert -5'-2\" · Leach Laterals -2'-8\"..-3'-6\"",
    dims: "Tank: W=183.5'–195.5', N=622.5'–628.5' (North edge of Back Deck) · Leach Field: W=198'–236', N=641'–681'",
    materials: "2-compartment concrete septic tank w/ 2 green cleanout lids · 4 perforated PVC leach trenches in Springlake-Kalkaska sand",
    mep: "Gravity sanitary sewer from House (-2'-6\" invert) · >30' East/NW horizontal separation from 140' deep well",
    gapIds: ["GAP-028"],
    gapsSummary: "Location verified! Record septic tank gallon capacity from pumper receipt when convenient.",
    sources: "Owner Field Verification (2026-12-03) · HDNW File #70787",
    notes: "Select 'B1 / Subgrade' or toggle 'Underground X-Ray' to inspect subsurface tank invert & leach trenches."
  },
  "UTIL-WELL": {
    id: "UTIL-WELL", group: "Utilities & Infrastructure", name: "4\"×140' Drilled Water Well, Clay Cap & Aquifer",
    status: "verified", confidence: "HDNW LAB + WELLOGIC VERIFIED",
    focus: HFocus(214.6, 565.4, -55, 175),
    elevations: "Well Cap +1'-10\" · Pitless -4'-6\" · Clay Cap -90'..-133' · Static Water -104' · Screen -136'..-140'",
    dims: "Wellhead: (W=181.1', N=614.4') NW Courtyard · 4\" Steel Casing × 140'-0\" Total Depth",
    materials: "0–28' Brown Outwash Sand · 28–90' Sand & Gravel Drift · 90–133' Confining Glacial Clay Till · 133–142' Water-Bearing Sand Aquifer",
    mep: "HDNW Lab EN26-002141 (2026-04-24): Coliform & E. coli ABSENT (PASS) · Hardness 195 mg/L (11.4 gpg) · Nitrate 0.58 mg/L · Iron <0.1 mg/L · Sodium <5.0 mg/L · ~12 GPM",
    gapIds: [],
    gapsSummary: "Official HDNW water chemistry & EGLE Wellogic aquifer stratigraphy verified — GAP-021 closed!",
    sources: "HDNW Official Lab Report EN26-002141 · MI EGLE Wellogic Logs #05000008491, #05000008029 & #05000006097",
    notes: "A 43-ft confining glacial clay till layer (-90' to -133') seals the deep drinking-water aquifer from rapid surface sand percolation, explaining the ultra-clean 0.58 mg/L nitrate result."
  },
  "UTIL-LP": {
    id: "UTIL-LP", group: "Utilities & Infrastructure", name: "Propane Tanks (LP-01, LP-02, LP-03) — Blarney Castle",
    status: "partial", confidence: "VENDOR + PHOTO VERIFIED",
    focus: { w: 282, n: 672, z: 2, dist: 140 },
    elevations: "Buried Gas Line -1'-10\" · Tank Saddles +0'-6\" · Dome Top +4'-2\"",
    dims: "LP-01: (W=255.5', N=633') NW of Garage · LP-02 & LP-03: (W=296.5'–307.5', N=707') North of Building 4",
    materials: "3 horizontal white steel 500-gal-class LP tanks on concrete blocks w/ regulator domes + buried gas lines",
    mep: "Supplier: Blarney Castle Oil Co. (Mancelona, 231-331-6588, prior Acct #639299) · Feeds House 2 LP furnaces + Building 4 Amana LP furnace",
    gapIds: ["GAP-029"],
    gapsSummary: "Blarney Castle supplier & Building 4 Amana furnace feed confirmed! Confirm tank ownership vs lease on next fill.",
    sources: "Seller Utility Handoff · Top Notch Inv #11776 · Video 225e53b3*.mp4",
    notes: "LP-01 serves STR-01 House; twin tanks LP-02 & LP-03 sit under the shade trees immediately North of Building 4."
  },
  "UTIL-POWER": {
    id: "UTIL-POWER", group: "Utilities & Infrastructure", name: "Great Lakes Energy Primary + MTR-01 & MTR-02",
    status: "verified", confidence: "UTILITY ACCOUNTS + GIS VERIFIED",
    focus: { w: 110, n: 620, z: 12, dist: 280 },
    elevations: "Meters +4'-9\" · Weatherheads +11'-6\"..+15'-2\" · Transformers +21'-0\" · Primary Crossarms +27'-6\"",
    dims: "Primary N–S Overhead Line along East S M-66 ROW · Dual Metered Services",
    materials: "Treated wood poles w/ crossarms, pole-mounted transformers & triplex catenary drops + Truestream Fiber corridor",
    mep: "Great Lakes Energy (888-485-2537): Acct #609501002 (MTR-01 House/Compound, ~$343/mo) & Acct #609501003 (MTR-02 Building 7, ~$102/mo)",
    gapIds: ["GAP-017", "GAP-019", "GAP-020"],
    gapsSummary: "Dual GLE accounts verified (GAP-016 closed)! Still trace which middle barns feed off MTR-01 vs MTR-02.",
    sources: "Great Lakes Energy Billing · Truestream Fiber App · GIS Ortho",
    notes: "Overhead wire sag clearance modeled for heavy truck/RV driveway clearance verification (GAP-056)."
  },
  "WATER-BLUE": {
    id: "WATER-BLUE", group: "Utilities & Infrastructure", name: "Blue Water Network — Year-Round Building Runs (BLD-01..08)",
    status: "partial", confidence: "MAP + PARTIAL BLOWOUT",
    focus: { w: 340, n: 720, z: 0, dist: 480 },
    elevations: "Buried Poly Trunk EL. -4'-6\" (Below 42\" Frost Line) · Hydrant Heads +3'-4\" A.F.G.",
    dims: "8 Deep-Buried Branches (~4.5' frost depth · 40–50 PSI max blowout air)",
    materials: "3/4\"–1\" black poly underground + brass/galvanized manifolds + frost-free yard hydrants",
    mep: "Hubs: House Basement -> Building 4 (branches to Bldgs 3, 2, 1) & North Trunk (Bldgs 5, 6, 7)",
    gapIds: ["GAP-022", "GAP-023", "GAP-027"],
    gapsSummary: "BLD-05 (Bldg 1) & BLD-08 (Bldg 7) winterized Nov 29; locate & blow out hydrants in Bldgs 2, 3, 4, 5, 6.",
    sources: "Underground Water Lines.pdf · Seasonal Water Tracker",
    notes: "Green standpipes indicate verified/winterized hydrants; cyan standpipes indicate pending hydrants."
  },
  "WATER-RED": {
    id: "WATER-RED", group: "Utilities & Infrastructure", name: "Red Water Network — Rotational Pasture Runs (SP & NP)",
    status: "partial", confidence: "MAP + FIELD WALK",
    focus: { w: 540, n: 680, z: 0, dist: 850 },
    elevations: "Seasonal Poly Runs EL. -2'-0\" to -2'-6\" · PVC Risers +2'-6\" A.F.G.",
    dims: "2 E/W Header Trunks + 9 N/S Paddock Fence Laterals (~16 Acres)",
    materials: "Black poly lines + Sch 40 PVC risers along N/S woven-wire paddock divider fences",
    mep: "South Pasture (SP-01..05) fed from Building 1 · North Pasture (NP-01..04) CONFIRMED ISOLATED",
    gapIds: ["GAP-025", "GAP-026"],
    gapsSummary: "Cap open 1\" poly riser at NP-04 before ever reconnecting NP-01; count South Pasture risers.",
    sources: "Underground Water Lines.pdf · 2026-11-29 Field Walk",
    notes: "Shallow seasonal depth (-2.0' to -2.5') requires compressed-air blowout before freeze."
  },
  "LAND-PINES": {
    id: "LAND-PINES", group: "Grounds & Land", name: "Mature Red Pine Plantation (~6.5 Ac) & 12 Rotational Paddocks",
    status: "partial", confidence: "ORTHO + PHOTO + VIDEO VERIFIED",
    focus: { w: 1095, n: 355, z: 24, dist: 540 },
    elevations: "Ground EL. -7'-10\" (1,126.6' LiDAR) · Fence +4'-2\" · Closed Canopy +56'..+68'",
    dims: "~6.5-Ac Red Pine Stand (W=902'–1,365', N=0'–704') + ~16 Ac in 12 Ortho-Calibrated Paddocks (SP-1..5 & NP-1..7) + 2 Transfer Alleys",
    materials: "Dense mature Pinus resinosa (~13'×13.6' rows) · 4' woven-wire sheep mesh + hot wire + wood H-braces + 12' galvanized tubular farm gates",
    mep: "Fence energizer location & joule rating pending (GAP-054)",
    gapIds: ["GAP-053", "GAP-054", "GAP-055", "GAP-057"],
    gapsSummary: "Locate electric fence charger, map P1–P15 gate widths, and tag orchard fruit/nut trees.",
    sources: "PXL_20260525_190002566.jpg · Video PXL_20260527_223152348.mp4 · GIS Map",
    notes: "Use the 'Trees & Forestry' Ghost/Hide mode in Layers anytime you want unobstructed bare-earth paddock views."
  },
  "GIS-SOIL-B": {
    id: "GIS-SOIL-B", group: "GIS & Subsurface Overlays", name: "USDA Soil [SrlkaB]: Springlake-Kalkaska Sands (0–6% Slopes)",
    status: "verified", confidence: "USDA NRCS SSURGO",
    focus: { w: 460, n: 680, z: 0, dist: 920 },
    elevations: "LiDAR Terrace 1,124'–1,140' NAVD88 · Water Table > 6.5' (>200 cm)",
    dims: "~31.4 Acres (~71% of Parcel) · Covers Compound, Outbuildings 1–7, East & Central Pastures",
    materials: "Pleistocene glacial outwash sand · Hydrologic Group A (high infiltration, minimal surface runoff) · AWS 13.3 cm (5.2 in)",
    mep: "Basements: NOT LIMITED (dry frost-free bearing) · Septic Absorption: VERY LIMITED (rapid sand percolation — mitigated by 90'–133' clay cap)",
    gapIds: [],
    gapsSummary: "Mapped from live USDA NRCS Soil Data Access (SSURGO); collect topsoil pH/NPK test only if seeding legumes (GAP-058).",
    sources: "USDA NRCS Soil Data Access (Mapunit SrlkaB)",
    notes: "Ideal well-drained bearing soil for concrete shop slabs, livestock paddocks, and full basements; requires organic matter/clover management for summer drought resilience."
  },
  "GIS-SOIL-D": {
    id: "GIS-SOIL-D", group: "GIS & Subsurface Overlays", name: "USDA Soil [SrlkaD]: Springlake-Kalkaska Sands (6–18% Slopes)",
    status: "verified", confidence: "USDA NRCS SSURGO",
    focus: { w: 1120, n: 850, z: 0, dist: 920 },
    elevations: "LiDAR Rolling Outwash 1,112'–1,145' NAVD88 · Water Table > 6.5'",
    dims: "~12.8 Acres (~29% of Parcel) · West Red Pine Plantation & NW Wooded Moraine Edge",
    materials: "Sloping sandy glacial outwash · Hydrologic Group A · Available Water Storage 14.4 cm (5.7 in)",
    mep: "Basements: SOMEWHAT LIMITED (slope) · Timber Suitability: High for Red Pine / Northern Hardwoods",
    gapIds: [],
    gapsSummary: "Mapped from live USDA NRCS Soil Data Access (SSURGO).",
    sources: "USDA NRCS Soil Data Access (Mapunit SrlkaD)",
    notes: "Steeper 6–18% sandy slopes in the western third are well stabilized by the mature ~7.2-acre Red Pine plantation."
  },
  "GIS-MINERAL": {
    id: "GIS-MINERAL", group: "GIS & Subsurface Overlays", name: "Antrim Shale Gas Lease, 200' Setback Rings & Well #47073",
    status: "verified", confidence: "MI EGLE + RIVERSIDE + DEED",
    focus: { w: 359, n: 40, z: 0, dist: 520 },
    elevations: "Pad Grade 1,126' NAVD88 · Antrim Shale Target -1,688' DTD",
    dims: "200'-0\" No-Drill Exclusion Rings around House & Bldgs 1–7 · Producing Pad at (W=359', N=-20.4')",
    materials: "Recorded Lease Liber 380 P.0945 & Liber 389 P.0968 · Designated West->1/4-Line->Wetzel Rd Flowline Corridor",
    mep: "Operator: Riverside Energy Michigan, LLC (Owner #35771) · Unit: GRS Saturday Night Live Unit (Well 5600 / Green River B4-8 Permit #47073 & SNL A3-8 #60351) · Burgess RI = 0.0003776000 (~$43/mo)",
    gapIds: [],
    gapsSummary: "Operator, decimal royalty interest, and producing boundary wellhead verified — GAP-059 closed!",
    sources: "MI EGLE Oil & Gas GIS (Permit #47073 & #60351) · Riverside Energy Revenue Summary (2026-11-27) · Title Commitment",
    notes: "Explains the exact 120'×55' fence notch along the South Paddock boundary: Permit #47073 (Green River B4-8) sits immediately South of N=0' at W=359'!"
  }
};

// ============================================================================
// Mancelona, MI (44.90° N) Solar Position & Atmospheric Lighting Calculator
// ============================================================================
function computeSunAtmosphere(hour) {
  const lat = 44.90 * Math.PI / 180, dec = 21.5 * Math.PI / 180;
  const H = (hour - 13.65) * 15.0 * Math.PI / 180;
  const sinAlt = Math.sin(lat)*Math.sin(dec) + Math.cos(lat)*Math.cos(dec)*Math.cos(H);
  const alt = Math.asin(Math.max(-0.25, Math.min(1.0, sinAlt)));
  const sx = -Math.cos(dec) * Math.sin(H);
  const sy = (Math.sin(dec)*Math.cos(lat) - Math.cos(dec)*Math.sin(lat)*Math.cos(H));
  const hLen = Math.hypot(sx, sy) || 1;
  const clampAlt = Math.max(0.06, alt);
  const dir = [(sx / hLen) * Math.cos(clampAlt), (sy / hLen) * Math.cos(clampAlt), Math.sin(clampAlt)];

  const elevDeg = alt * 180 / Math.PI;
  const warmT = Math.max(0, Math.min(1, (24 - elevDeg) / 22));
  const nightT = Math.max(0, Math.min(1, (3 - elevDeg) / 8));
  const lerp3 = (a, b, t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t];

  let sunCol = lerp3(lerp3([1.06, 1.00, 0.93], [1.26, 0.72, 0.34], warmT), [0.18, 0.22, 0.38], nightT);
  let skyZenith = lerp3(lerp3([0.15, 0.42, 0.84], [0.13, 0.24, 0.54], warmT), [0.04, 0.07, 0.16], nightT);
  let skyHorizon = lerp3(lerp3([0.66, 0.81, 0.96], [0.96, 0.62, 0.38], warmT), [0.12, 0.16, 0.28], nightT);
  const interiorGlow = 0.38 + 0.75 * Math.max(warmT * 0.6, nightT);
  return { dir, alt, elevDeg, sunCol, skyZenith, skyHorizon, interiorGlow, shadowStrength: 1.0 - nightT * 0.8 };
}

// ============================================================================
// 2048x2048 16-Material Procedural Surface Atlas Generator
// ============================================================================
function buildProceduralAtlas() {
  const c = document.createElement("canvas");
  c.width = 2048; c.height = 4096;
  const g = c.getContext("2d");
  const S = 512;
  let seed = 1337;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const tileOrigin = (id) => [(id % 4) * S, Math.floor(id / 4) * S];
  const fillNoise = (ox, oy, baseL, amp, step = 4) => {
    g.fillStyle = `rgb(${baseL},${baseL},${baseL})`;
    g.fillRect(ox, oy, S, S);
    for (let y = 0; y < S; y += step) {
      for (let x = 0; x < S; x += step) {
        const v = Math.max(0, Math.min(255, Math.round(baseL + (rnd() - 0.5) * amp)));
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(ox + x, oy + y, step, step);
      }
    }
  };

  { const [ox, oy] = tileOrigin(0); fillNoise(ox, oy, 242, 10, 8); }
  {
    const [ox, oy] = tileOrigin(1); fillNoise(ox, oy, 244, 8, 8);
    const courses = 8, ch = S / courses;
    for (let i = 0; i < courses; i++) {
      const y = oy + i * ch;
      const grad = g.createLinearGradient(0, y, 0, y + ch);
      grad.addColorStop(0.0, "rgba(255,255,255,0.38)");
      grad.addColorStop(0.78, "rgba(235,240,246,0.14)");
      grad.addColorStop(0.92, "rgba(115,128,144,0.62)");
      grad.addColorStop(1.0, "rgba(65,75,90,0.90)");
      g.fillStyle = grad; g.fillRect(ox, y, S, ch);
      g.fillStyle = "rgba(110,120,135,0.35)"; g.fillRect(ox + ((i * 197) % (S - 20)) + 10, y, 2, ch);
    }
  }
  {
    const [ox, oy] = tileOrigin(2); fillNoise(ox, oy, 188, 38, 4);
    const rows = 8, rh = S / rows;
    for (let r = 0; r < rows; r++) {
      const y = oy + r * rh;
      g.fillStyle = "rgba(25,30,38,0.75)"; g.fillRect(ox, y + rh - 5, S, 5);
      g.fillStyle = "rgba(255,255,255,0.16)"; g.fillRect(ox, y, S, 3);
      let x = (r % 2) * 42;
      while (x < S) {
        const w = 68 + Math.floor(rnd() * 36), shade = Math.floor((rnd() - 0.5) * 38);
        g.fillStyle = shade > 0 ? `rgba(255,255,255,${shade/250})` : `rgba(15,20,28,${-shade/180})`;
        g.fillRect(ox + x, y + 2, Math.min(w - 3, S - x), rh - 7);
        g.fillStyle = "rgba(22,26,34,0.78)"; g.fillRect(ox + x, y + 4, 3, rh - 6);
        x += w;
      }
    }
  }
  {
    const [ox, oy] = tileOrigin(3); fillNoise(ox, oy, 226, 22, 4);
    const boards = 7, bh = S / boards;
    for (let b = 0; b < boards; b++) {
      const y = oy + b * bh;
      for (let s = 0; s < 30; s++) {
        g.fillStyle = rnd() > 0.5 ? "rgba(255,235,220,0.18)" : "rgba(40,15,10,0.20)";
        g.fillRect(ox, y + rnd() * (bh - 5), S, 1.8);
      }
      g.fillStyle = "rgba(22,8,6,0.85)"; g.fillRect(ox, y + bh - 4, S, 4);
      g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(ox, y, S, 2);
    }
  }
  {
    const [ox, oy] = tileOrigin(4); fillNoise(ox, oy, 236, 10, 8);
    const ribs = 8, rw = S / ribs;
    for (let i = 0; i < ribs; i++) {
      const x = ox + i * rw;
      g.fillStyle = "rgba(255,255,255,0.48)"; g.fillRect(x, oy, 5, S);
      g.fillStyle = "rgba(45,52,65,0.58)"; g.fillRect(x + 5, oy, 5, S);
      g.fillStyle = "rgba(90,100,115,0.24)"; g.fillRect(x + rw * 0.5, oy, 3, S);
    }
  }
  {
    const [ox, oy] = tileOrigin(5);
    for (let x = 0; x < S; x++) {
      const wave = Math.sin((x / S) * Math.PI * 2 * 14);
      const v = Math.round(212 + wave * 36 + (rnd() - 0.5) * 10);
      g.fillStyle = `rgb(${v},${v},${Math.min(255, v + 4)})`;
      g.fillRect(ox + x, oy, 1, S);
    }
    for (let y = 128; y < S; y += 128) { g.fillStyle = "rgba(50,60,72,0.45)"; g.fillRect(ox, oy + y, S, 3); }
  }
  {
    const [ox, oy] = tileOrigin(6); fillNoise(ox, oy, 214, 26, 4);
    const rows = 8, rh = S / rows, bw = S / 4;
    for (let r = 0; r < rows; r++) {
      const y = oy + r * rh;
      g.fillStyle = "rgba(85,92,102,0.82)"; g.fillRect(ox, y, S, 4);
      const off = (r % 2) * (bw * 0.5);
      for (let x = off; x < S; x += bw) g.fillRect(ox + x, y, 4, rh);
      g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(ox, y + 4, S, 2);
    }
  }
  {
    const [ox, oy] = tileOrigin(7); fillNoise(ox, oy, 228, 18, 4);
    for (let y = 0; y < S; y += 3) {
      g.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.07)" : "rgba(80,88,98,0.07)";
      g.fillRect(ox, oy + y, S, 1);
    }
    g.fillStyle = "rgba(75,85,99,0.55)";
    g.fillRect(ox, oy, S, 3); g.fillRect(ox, oy + 256, S, 3);
    g.fillRect(ox, oy, 3, S); g.fillRect(ox + 256, oy, 3, S);
  }
  {
    const [ox, oy] = tileOrigin(8); fillNoise(ox, oy, 198, 28, 4);
    const rows = 10, rh = S / rows;
    for (let r = 0; r < rows; r++) {
      const y = oy + r * rh; let x = 0;
      while (x < S) {
        const w = 54 + Math.floor(rnd() * 88);
        const tintR = Math.round(195 + (rnd() - 0.5) * 48);
        const tintG = Math.round(tintR - 8 + (rnd() - 0.5) * 16);
        const tintB = Math.round(tintG - 12 + (rnd() - 0.5) * 16);
        g.fillStyle = `rgba(${tintR},${tintG},${tintB},0.75)`;
        g.fillRect(ox + x + 2, y + 3, Math.min(w - 4, S - x - 2), rh - 5);
        g.fillStyle = "rgba(30,25,20,0.84)"; g.fillRect(ox + x, y, 3, rh);
        x += w;
      }
      g.fillStyle = "rgba(28,24,20,0.86)"; g.fillRect(ox, y, S, 4);
      g.fillStyle = "rgba(255,250,240,0.25)"; g.fillRect(ox, y + 4, S, 2);
    }
  }
  {
    const [ox, oy] = tileOrigin(9); fillNoise(ox, oy, 224, 20, 4);
    const planks = 8, pw = S / planks;
    for (let p = 0; p < planks; p++) {
      const x = ox + p * pw, shade = (rnd() - 0.5) * 26;
      g.fillStyle = shade > 0 ? `rgba(255,250,242,${shade/220})` : `rgba(30,24,18,${-shade/180})`;
      g.fillRect(x, oy, pw, S);
      for (let s = 0; s < 24; s++) {
        g.fillStyle = rnd() > 0.5 ? "rgba(255,248,238,0.15)" : "rgba(35,25,18,0.19)";
        g.fillRect(x + rnd() * (pw - 2), oy, 1.5, S);
      }
      g.fillStyle = "rgba(26,20,16,0.72)"; g.fillRect(x, oy, 2.5, S);
      g.fillRect(x, oy + ((p * 173 + 60) % (S - 40)) + 20, pw, 2.5);
    }
  }
  {
    const [ox, oy] = tileOrigin(10); fillNoise(ox, oy, 232, 32, 3);
    for (let y = 0; y < S; y += 6) {
      g.fillStyle = (y % 12 === 0) ? "rgba(255,255,255,0.09)" : "rgba(70,62,54,0.10)";
      g.fillRect(ox, oy + y, S, 3);
    }
  }
  {
    const [ox, oy] = tileOrigin(11); fillNoise(ox, oy, 244, 12, 6);
    const cells = 4, cs = S / cells;
    for (let r = 0; r < cells; r++) {
      for (let c0 = 0; c0 < cells; c0++) {
        const d = (rnd() - 0.5) * 12;
        g.fillStyle = d > 0 ? `rgba(255,255,255,${d/200})` : `rgba(120,115,108,${-d/200})`;
        g.fillRect(ox + c0 * cs + 4, oy + r * cs + 4, cs - 6, cs - 6);
      }
    }
    g.fillStyle = "rgba(130,126,120,0.82)";
    for (let i = 0; i < cells; i++) { g.fillRect(ox + i * cs, oy, 4, S); g.fillRect(ox, oy + i * cs, S, 4); }
  }
  {
    const [ox, oy] = tileOrigin(12); fillNoise(ox, oy, 238, 12, 6);
    const grooves = 8, gw = S / grooves;
    for (let i = 0; i < grooves; i++) {
      const x = ox + i * gw;
      g.fillStyle = "rgba(65,72,85,0.72)"; g.fillRect(x, oy, 4, S);
      g.fillStyle = "rgba(255,255,255,0.38)"; g.fillRect(x + 4, oy, 3, S);
    }
  }
  {
    const [ox, oy] = tileOrigin(13); fillNoise(ox, oy, 236, 16, 4);
    const boards = 8, bh = S / boards;
    for (let b = 0; b < boards; b++) {
      const y = oy + b * bh;
      for (let s = 0; s < 16; s++) { g.fillStyle = "rgba(90,95,105,0.11)"; g.fillRect(ox, y + rnd() * (bh - 5), S, 1.5); }
      g.fillStyle = "rgba(38,44,54,0.85)"; g.fillRect(ox, y + bh - 4, S, 4);
      g.fillStyle = "rgba(255,255,255,0.28)"; g.fillRect(ox, y, S, 2);
    }
  }
  {
    const [ox, oy] = tileOrigin(14); fillNoise(ox, oy, 228, 18, 4);
    for (let s = 0; s < 90; s++) {
      g.fillStyle = rnd() > 0.5 ? "rgba(255,235,195,0.20)" : "rgba(85,42,10,0.22)";
      g.fillRect(ox + rnd() * S, oy, 2, S);
    }
    for (let d = 0; d < 2; d++) {
      const dx = ox + d * 256;
      g.strokeStyle = "rgba(62,30,8,0.60)"; g.lineWidth = 6; g.strokeRect(dx + 18, oy + 22, 220, S - 44);
      g.strokeStyle = "rgba(255,238,205,0.36)"; g.lineWidth = 3; g.strokeRect(dx + 24, oy + 28, 208, S - 56);
    }
  }
  { const [ox, oy] = tileOrigin(15); fillNoise(ox, oy, 212, 48, 3); }

  // Tile 16: MAT.GALV_STAMP — Hot-Dip Galvanized G90 Spangle + Stamped Tooth / Nail-Hole Grid
  {
    const [ox, oy] = tileOrigin(16);
    fillNoise(ox, oy, 218, 34, 8);
    for (let i = 0; i < 140; i++) {
      const sx = ox + rnd() * (S - 28), sy = oy + rnd() * (S - 28);
      const v = Math.round(196 + rnd() * 54);
      g.fillStyle = `rgba(${v},${Math.min(255, v+4)},${Math.min(255, v+10)},0.42)`;
      g.fillRect(sx, sy, 14 + rnd() * 22, 10 + rnd() * 18);
    }
    for (let r = 24; r < S - 16; r += 48) {
      for (let col = 20; col < S - 16; col += 36) {
        const jx = ox + col + ((r / 48) % 2) * 16;
        g.fillStyle = "rgba(38,46,58,0.82)";
        g.fillRect(jx, oy + r, 8, 18);
        g.fillStyle = "rgba(255,255,255,0.68)";
        g.fillRect(jx - 2, oy + r - 2, 10, 3);
      }
    }
  }
  // Tile 17: MAT.BRUSHED_STEEL — Machined Brushed Stainless / Satin Zinc Hardware
  {
    const [ox, oy] = tileOrigin(17);
    fillNoise(ox, oy, 228, 14, 4);
    for (let y = 0; y < S; y += 2) {
      const br = Math.round(212 + Math.sin(y * 0.09) * 16 + (rnd() - 0.5) * 26);
      g.fillStyle = `rgba(${br},${br + 2},${Math.min(255, br + 6)},0.55)`;
      g.fillRect(ox, oy + y, S, 1.5);
    }
  }
  // Tile 18: MAT.SCREW_THREAD — High-Relief Helical Screw Threads & Coiled Torsion Springs
  {
    const [ox, oy] = tileOrigin(18);
    g.fillStyle = "rgb(185,194,206)";
    g.fillRect(ox, oy, S, S);
    const pitches = 16, ph = S / pitches;
    for (let i = -1; i <= pitches; i++) {
      const y0 = oy + i * ph;
      g.strokeStyle = "rgba(28,35,46,0.88)"; g.lineWidth = 7;
      g.beginPath(); g.moveTo(ox, y0); g.lineTo(ox + S, y0 + ph * 0.65); g.stroke();
      g.strokeStyle = "rgba(250,253,255,0.92)"; g.lineWidth = 5;
      g.beginPath(); g.moveTo(ox, y0 + 7); g.lineTo(ox + S, y0 + ph * 0.65 + 7); g.stroke();
      g.strokeStyle = "rgba(130,142,158,0.65)"; g.lineWidth = 6;
      g.beginPath(); g.moveTo(ox, y0 + 13); g.lineTo(ox + S, y0 + ph * 0.65 + 13); g.stroke();
    }
  }
  // Tile 19: MAT.EPDM_RUBBER — Matte Vulcanized Black EPDM Neoprene Gasket / Elastomer
  {
    const [ox, oy] = tileOrigin(19);
    fillNoise(ox, oy, 218, 28, 3);
    for (let i = 0; i < 240; i++) {
      g.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,0.08)" : "rgba(10,12,16,0.16)";
      g.fillRect(ox + rnd() * S, oy + rnd() * S, 4, 4);
    }
  }
  // Tile 20: MAT.TURF_GRASS — Natural Michigan Pasture Fescue, Clover & Sandy-Loam Grain
  {
    const [ox, oy] = tileOrigin(20);
    g.fillStyle = "rgb(88,118,68)";
    g.fillRect(ox, oy, S, S);
    for (let y = 0; y < S; y += 4) {
      for (let x = 0; x < S; x += 4) {
        const d = (rnd() - 0.5) * 34;
        const r = Math.max(35, Math.min(145, Math.round(84 + d * 0.85)));
        const gr = Math.max(55, Math.min(175, Math.round(116 + d)));
        const b = Math.max(28, Math.min(110, Math.round(62 + d * 0.6)));
        g.fillStyle = `rgb(${r},${gr},${b})`;
        g.fillRect(ox + x, oy + y, 4, 4);
      }
    }
    for (let i = 0; i < 420; i++) {
      const gx = ox + rnd() * (S - 4), gy = oy + rnd() * (S - 8);
      g.fillStyle = rnd() > 0.45 ? "rgba(134,172,96,0.45)" : "rgba(52,76,38,0.42)";
      g.fillRect(gx, gy, 2, 6);
    }
  }
  // Tile 21: MAT.SINGLE_SHINGLE — True 1:1 Single Metric Architectural Laminated Shingle (39-3/8" × 13-1/4")
  //   y = 0..294 (top 57.5% = 7-5/8" Headlap): Fine backer granules + woven SureNail fabric band + 8 black tar wind-seal dashes!
  //   y = 294..512 (bot 42.5% = 5-5/8" Exposure): Multi-tone ceramic mineral granules + 4 stepped dragon-tooth cutouts & laminate relief!
  {
    const [ox, oy] = tileOrigin(21);
    // 1. Upper 7-5/8" Unexposed Headlap Asphalt-Granule Mat (slightly darker matte slate)
    g.fillStyle = "rgb(176,182,190)";
    g.fillRect(ox, oy, S, 295);
    for (let y = 0; y < 294; y += 3) {
      for (let x = 0; x < S; x += 3) {
        const v = Math.max(115, Math.min(225, Math.round(172 + (rnd() - 0.5) * 44)));
        g.fillStyle = `rgb(${v},${v+2},${v+5})`;
        g.fillRect(ox + x, oy + y, 3, 3);
      }
    }
    // 2. Reinforced White/Silver SureNail Nailing-Zone Tape Band (6-1/8" above butt = y 252..270)
    g.fillStyle = "rgba(241,245,249,0.72)";
    g.fillRect(ox, oy + 254, S, 15);
    g.fillStyle = "rgba(71,85,105,0.65)";
    g.fillRect(ox, oy + 253, S, 2);
    g.fillRect(ox, oy + 269, S, 2);
    // 3. Factory Thermally-Activated Black Asphalt Wind-Sealant Tar Strip (8 glossy dashes @ y 276..288)
    for (let d = 0; d < 8; d++) {
      const dx = ox + d * (S / 8) + 8;
      g.fillStyle = "rgba(15,18,24,0.94)";
      g.fillRect(dx, oy + 276, (S / 8) - 16, 11);
      g.fillStyle = "rgba(255,255,255,0.22)";
      g.fillRect(dx + 2, oy + 277, (S / 8) - 20, 2);
    }
    // 4. Lower 5-5/8" Weather-Exposure Ceramic Mineral Granule Base + Dragon-Tooth Shadow Recesses
    for (let y = 295; y < S; y += 3) {
      for (let x = 0; x < S; x += 3) {
        const d = (rnd() - 0.5) * 58;
        const r = Math.max(120, Math.min(252, Math.round(212 + d * 0.95)));
        const gr = Math.max(122, Math.min(252, Math.round(215 + d * 0.98)));
        const b = Math.max(126, Math.min(255, Math.round(220 + d)));
        g.fillStyle = `rgb(${r},${gr},${b})`;
        g.fillRect(ox + x, oy + y, 3, 3);
      }
    }
    // Stepped Laminated Shadow Band along top of 5-5/8" exposure + Recessed Dragon-Tooth Cutouts
    g.fillStyle = "rgba(18,24,34,0.78)";
    g.fillRect(ox, oy + 294, S, 7);
    [[86, 56], [238, 68], [398, 52]].forEach(([nx0, nw]) => {
      // Darker recessed under-layer visible in dragon-tooth gap between laminated tabs
      g.fillStyle = "rgba(38,46,58,0.52)";
      g.beginPath();
      g.moveTo(ox + nx0, oy + 300);
      g.lineTo(ox + nx0 + nw, oy + 300);
      g.lineTo(ox + nx0 + nw - 8, oy + S - 6);
      g.lineTo(ox + nx0 + 8, oy + S - 6);
      g.closePath();
      g.fill();
      // Crisp side drop-shadows of adjacent raised laminated tabs
      g.strokeStyle = "rgba(12,16,24,0.82)";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(ox + nx0, oy + 300); g.lineTo(ox + nx0 + 8, oy + S - 4);
      g.moveTo(ox + nx0 + nw, oy + 300); g.lineTo(ox + nx0 + nw - 8, oy + S - 4);
      g.stroke();
      g.strokeStyle = "rgba(255,255,255,0.30)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(ox + nx0 + nw + 2, oy + 301); g.lineTo(ox + nx0 + nw - 6, oy + S - 5);
      g.stroke();
    });
    // Crisp Bottom Butt-Edge Highlight & Shadow Bevel
    g.fillStyle = "rgba(255,255,255,0.24)";
    g.fillRect(ox, oy + S - 9, S, 3);
    g.fillStyle = "rgba(10,14,22,0.88)";
    g.fillRect(ox, oy + S - 6, S, 6);
  }
  // Tile 22: MAT.LUMBER_SPF — Clean Surfaced-Dry (S4S) Kiln-Dried SPF / Pine Dimensional Lumber (Zero Cabinet Frames!)
  {
    const [ox, oy] = tileOrigin(22);
    g.fillStyle = "rgb(236,232,224)";
    g.fillRect(ox, oy, S, S);
    // Soft organic longitudinal latewood/earlywood softwood grain fibers
    for (let x = 0; x < S; x += 2) {
      const wave = Math.sin(x * 0.045) * 10 + (rnd() - 0.5) * 14;
      const v = Math.max(198, Math.min(250, Math.round(232 + wave)));
      g.fillStyle = `rgb(${v},${Math.max(190, v - 4)},${Math.max(178, v - 12)})`;
      g.fillRect(ox + x, oy, 2, S);
    }
    for (let i = 0; i < 160; i++) {
      const gx = ox + rnd() * (S - 3), gy = oy + rnd() * (S - 90), gh = 35 + rnd() * 95;
      g.fillStyle = rnd() > 0.45 ? "rgba(160,112,58,0.13)" : "rgba(255,248,236,0.14)";
      g.fillRect(gx, gy, 1.5, gh);
    }
    // Two subtle tight softwood pin-knots per board module
    [[148, 172], [372, 388]].forEach(([kx, ky]) => {
      g.fillStyle = "rgba(128,82,36,0.34)";
      g.beginPath(); g.ellipse(ox + kx, oy + ky, 4.5, 9.5, 0.08, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "rgba(150,102,52,0.18)"; g.lineWidth = 1.5;
      g.beginPath(); g.ellipse(ox + kx, oy + ky, 8.5, 19.0, 0.08, 0, Math.PI * 2); g.stroke();
    });
  }
  // Tile 23: MAT.OSB_FLAKE — Photorealistic APA Oriented Strand Board (Compressed Overlapping Aspen/Poplar Wood Flakes!)
  {
    const [ox, oy] = tileOrigin(23);
    g.fillStyle = "rgb(224,208,182)";
    g.fillRect(ox, oy, S, S);
    // 950 layered compressed rectangular wood-strand wafers at natural OSB orientation dispersion
    for (let i = 0; i < 950; i++) {
      const fx = ox + rnd() * S, fy = oy + rnd() * S;
      const fw = 7 + rnd() * 15, fh = 26 + rnd() * 54;
      const ang = (rnd() - 0.5) * 0.72 + (rnd() < 0.22 ? 1.57 : 0.0);
      const tone = Math.round(194 + (rnd() - 0.45) * 58);
      const r = Math.max(152, Math.min(250, tone + 10));
      const gr = Math.max(136, Math.min(238, tone - 2));
      const b = Math.max(108, Math.min(212, tone - 22));
      g.save();
      g.translate(fx, fy);
      g.rotate(ang);
      // Clip to tile bounds via drawing slightly inside or clipping
      if (fx > ox + 28 && fx < ox + S - 28 && fy > oy + 28 && fy < oy + S - 28) {
        g.fillStyle = `rgba(${r},${gr},${b},0.82)`;
        g.fillRect(-fw * 0.5, -fh * 0.5, fw, fh);
        g.strokeStyle = "rgba(92,62,28,0.22)";
        g.lineWidth = 1;
        g.strokeRect(-fw * 0.5, -fh * 0.5, fw, fh);
      }
      g.restore();
    }
    // Fill border margin flakes cleanly without bleeding into neighboring atlas tiles
    for (let i = 0; i < 280; i++) {
      const edge = i % 4;
      const fx = edge === 0 ? ox + rnd()*32 : (edge === 1 ? ox + S - 14 - rnd()*28 : ox + rnd()*(S - 14));
      const fy = edge === 2 ? oy + rnd()*32 : (edge === 3 ? oy + S - 32 - rnd()*16 : oy + rnd()*(S - 32));
      const fw = 6 + rnd() * 8, fh = 14 + rnd() * 18;
      const tone = Math.round(196 + (rnd() - 0.45) * 52);
      g.fillStyle = `rgba(${Math.min(248, tone+8)},${Math.min(236, tone-2)},${Math.max(115, tone-20)},0.80)`;
      g.fillRect(Math.max(ox, Math.min(ox + S - fw, fx)), Math.max(oy, Math.min(oy + S - fh, fy)), fw, fh);
    }
    // Subtle factory-printed blue-grey 16"/24" O.C. APA nailing reference lines (faint realistic mill ink)
    g.fillStyle = "rgba(45,78,118,0.24)";
    g.fillRect(ox + 170, oy, 2, S);
    g.fillRect(ox + 341, oy, 2, S);
  }

  return c;
}

// ============================================================================
// WebGL1 Shaders w/ Hardware Architectural Section Planes + Section Poché!
// ============================================================================
const COMMON_VS_PROJ = `
  uniform vec3 uCamPos, uRight, uUp, uFwd;
  uniform vec4 uProj;
  uniform float uOrtho;
  vec4 projectWorld(vec3 worldPos) {
    vec3 d = worldPos - uCamPos;
    float vx = dot(d, uRight);
    float vy = dot(d, uUp);
    float vz = dot(d, uFwd);
    if (uOrtho > 0.5) {
      float cz = (2.0 * vz - (uProj.w + uProj.z)) / (uProj.w - uProj.z);
      return vec4(vx * uProj.x, vy * uProj.y, cz, 1.0);
    } else {
      float n = uProj.z, f = uProj.w;
      float cz = vz * ((f + n) / (f - n)) - (2.0 * f * n) / (f - n);
      return vec4(vx * uProj.x, vy * uProj.y, cz, vz);
    }
  }
`;

// Shared Hardware Section-Cut Logic (Supports Global or Scoped Horizontal Z-Cut + Vertical Cross-Section!)
const COMMON_SECTION_CLIP = `
  uniform float uCutZ;       // Horizontal section plane elevation in feet (e.g. +4.67' for 4' AFF Plan!)
  uniform vec4 uCutBox;      // [minX, maxX, minY, maxY] bounding box for Scoped Building Cuts
  uniform float uSecMode;    // 0.0 = none, 1.0 = E-W Cross-Section (clips y < uSecVal), 2.0 = N-S Cross-Section (clips x > uSecVal)
  uniform float uSecVal;

  bool isSectionClipped(vec3 wp) {
    bool inBox = (wp.x >= uCutBox.x && wp.x <= uCutBox.y && wp.y >= uCutBox.z && wp.y <= uCutBox.w);
    if (!inBox) return false;
    if (wp.z > uCutZ) return true;
    if (uSecMode > 0.5 && uSecMode < 1.5 && wp.y < uSecVal) return true;
    if (uSecMode > 1.5 && wp.x > uSecVal) return true;
    return false;
  }
`;

const SHADOW_VS = `
  attribute vec3 aPos;
  attribute vec3 aDelta;
  uniform float uExplodeT;
  uniform vec3 uSunCenter, uSunRight, uSunUp, uSunFwd;
  uniform float uSunHalfExt;
  varying float vDepth;
  varying vec3 vWorldPos;
  void main() {
    vec3 wp = aPos + aDelta * uExplodeT;
    vWorldPos = wp;
    vec3 d = wp - uSunCenter;
    float sx = dot(d, uSunRight) / uSunHalfExt;
    float sy = dot(d, uSunUp) / uSunHalfExt;
    float sz = (dot(d, uSunFwd) + 650.0) / 1300.0;
    vDepth = clamp(sz, 0.0, 1.0);
    gl_Position = vec4(sx, sy, vDepth * 2.0 - 1.0, 1.0);
  }
`;

const SHADOW_FS = `
  precision highp float;
  varying float vDepth;
  varying vec3 vWorldPos;
  ${COMMON_SECTION_CLIP}
  void main() {
    if (isSectionClipped(vWorldPos)) discard;
    vec3 pack = fract(vec3(1.0, 255.0, 65025.0) * vDepth);
    pack.xy -= pack.yz / 255.0;
    gl_FragColor = vec4(pack, 1.0);
  }
`;

const SKY_VS = `
  attribute vec2 aQuad;
  varying vec2 vNDC;
  void main() {
    vNDC = aQuad;
    gl_Position = vec4(aQuad, 0.999, 1.0);
  }
`;

const SKY_FS = `
  precision mediump float;
  varying vec2 vNDC;
  uniform vec3 uRight, uUp, uFwd, uSunDir, uSunCol, uSkyZenith, uSkyHorizon;
  uniform vec2 uFovScale;
  uniform float uOrtho;
  void main() {
    vec3 dir = uOrtho > 0.5 ? normalize(uFwd) : normalize(uFwd + vNDC.x * uFovScale.x * uRight + vNDC.y * uFovScale.y * uUp);
    float up = clamp(dir.z, 0.0001, 1.0);
    vec3 sky = mix(uSkyHorizon, uSkyZenith, pow(up, 0.55));
    float sunDot = max(dot(dir, uSunDir), 0.0001);
    sky += uSunCol * (0.28 * pow(sunDot, 12.0) + 0.95 * smoothstep(0.9988, 0.9997, sunDot));
    if (dir.z < 0.0) {
      float dn = clamp(-dir.z * 6.0, 0.0, 1.0);
      sky = mix(uSkyHorizon * 0.92, vec3(0.18, 0.27, 0.17), dn);
    }
    gl_FragColor = vec4(sky, 1.0);
  }
`;

const COMMON_FS_SHADOW = `
  uniform sampler2D uShadowMap;
  uniform vec3 uSunCenter, uSunRight, uSunUp, uSunFwd;
  uniform float uSunHalfExt, uPhotoreal, uShadowStrength;

  float unpackDepth(vec4 c) {
    return dot(c.rgb, vec3(1.0, 1.0/255.0, 1.0/65025.0));
  }
  float computeShadow(vec3 worldPos, float ndotl) {
    if (uPhotoreal < 0.5) return 1.0;
    vec3 d = worldPos - uSunCenter;
    vec2 suv = vec2(dot(d, uSunRight), dot(d, uSunUp)) / (uSunHalfExt * 2.0) + 0.5;
    if (suv.x < 0.01 || suv.x > 0.99 || suv.y < 0.01 || suv.y > 0.99) return 1.0;
    float curZ = clamp((dot(d, uSunFwd) + 650.0) / 1300.0, 0.0, 1.0);
    float bias = 0.0018 + 0.0028 * (1.0 - ndotl);
    float texel = 1.0 / 2048.0;
    float lit = 0.0;
    lit += (curZ - bias <= unpackDepth(texture2D(uShadowMap, suv))) ? 1.0 : 0.0;
    lit += (curZ - bias <= unpackDepth(texture2D(uShadowMap, suv + vec2( texel,  texel)))) ? 1.0 : 0.0;
    lit += (curZ - bias <= unpackDepth(texture2D(uShadowMap, suv + vec2(-texel,  texel)))) ? 1.0 : 0.0;
    lit += (curZ - bias <= unpackDepth(texture2D(uShadowMap, suv + vec2( texel, -texel)))) ? 1.0 : 0.0;
    lit += (curZ - bias <= unpackDepth(texture2D(uShadowMap, suv + vec2(-texel, -texel)))) ? 1.0 : 0.0;
    return mix(1.0, mix(0.32, 1.0, lit * 0.2), uShadowStrength);
  }
`;

const TRI_TEX_VS = `
  attribute vec3 aPos;
  attribute vec3 aDelta;
  attribute vec3 aNorm;
  attribute vec4 aCol;
  attribute vec3 aUVM;
  uniform float uExplodeT;
  varying vec3 vWorldPos;
  varying vec3 vNorm;
  varying vec4 vCol;
  varying vec3 vUVM;
  ${COMMON_VS_PROJ}
  void main() {
    vec3 wp = aPos + aDelta * uExplodeT;
    gl_Position = projectWorld(wp);
    vWorldPos = wp;
    vNorm = aNorm;
    vCol = aCol;
    vUVM = aUVM;
  }
`;

const TRI_TEX_FS = `
  precision highp float;
  varying vec3 vWorldPos;
  varying vec3 vNorm;
  varying vec4 vCol;
  varying vec3 vUVM;
  uniform sampler2D uAtlas;
  uniform vec3 uCamPos, uSunDir, uSunCol, uSkyZenith, uSkyHorizon;
  uniform float uInteriorGlow;
  ${COMMON_SECTION_CLIP}
  ${COMMON_FS_SHADOW}

  void main() {
    if (isSectionClipped(vWorldPos)) discard;

    // Architectural Section Poché Band right along active cut planes!
    bool inBox = (vWorldPos.x >= uCutBox.x && vWorldPos.x <= uCutBox.y && vWorldPos.y >= uCutBox.z && vWorldPos.y <= uCutBox.w);
    if (inBox && vCol.a > 0.85) {
      bool nearZCut = (uCutZ < 29.0 && abs(vNorm.z) < 0.45 && (uCutZ - vWorldPos.z) < 0.20);
      bool nearYCut = (uSecMode > 0.5 && uSecMode < 1.5 && (vWorldPos.y - uSecVal) < 0.22);
      bool nearXCut = (uSecMode > 1.5 && (uSecVal - vWorldPos.x) < 0.22);
      if (nearZCut || nearYCut || nearXCut) {
        gl_FragColor = vec4(uPhotoreal > 0.5 ? vec3(0.22, 0.18, 0.15) : vec3(0.96, 0.62, 0.08), 1.0);
        return;
      }
    }

    float m = floor(vUVM.z + 0.5);
    float col = mod(m, 4.0);
    float row = floor(m / 4.0);
    vec2 localUV = clamp(fract(vUVM.xy), 0.006, 0.994);
    vec2 atlasUV = vec2((col + localUV.x) * 0.25, (row + localUV.y) * 0.125);
    vec3 tex = texture2D(uAtlas, atlasUV).rgb;
    vec3 baseAlb = vCol.rgb * (tex / 0.92);

    vec3 N = normalize(vNorm);
    float h0 = dot(tex, vec3(0.333));
    float hU = dot(texture2D(uAtlas, atlasUV + vec2(0.0007, 0.0)).rgb, vec3(0.333));
    float hV = dot(texture2D(uAtlas, atlasUV + vec2(0.0, 0.00035)).rgb, vec3(0.333));
    vec3 T = abs(N.z) > 0.9 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 0.0, 1.0), N));
    vec3 B = cross(N, T);

    if (uPhotoreal < 0.5) {
      bool isMetalHw = (m > 15.5 && m < 18.5);
      bool isRubber  = (m > 18.5 && m < 19.5) || (m > 20.5 && m < 23.5);
      if (isMetalHw || isRubber || (m > 3.5 && m < 5.5)) {
        N = normalize(N + (T * (h0 - hU) + B * (h0 - hV)) * (isMetalHw ? 3.2 : 1.8));
      }
      vec3 s1 = normalize(vec3(0.50, -0.46, 0.73));
      vec3 s2 = normalize(vec3(-0.48, 0.58, 0.65));
      float l = 0.44 + 0.40 * max(dot(N, s1), 0.0) + 0.15 * max(dot(N, s2), 0.0) + 0.08 * (N.z * 0.5 + 0.5);
      vec3 studioSpec = vec3(0.0);
      if (isMetalHw || (m > 3.5 && m < 5.5)) {
        vec3 Vb = normalize(uCamPos - vWorldPos);
        vec3 Hb = normalize(s1 + Vb);
        float spPow = isMetalHw ? 54.0 : 32.0;
        float spAmp = isMetalHw ? 0.48 : 0.16;
        studioSpec = vec3(0.96, 0.98, 1.0) * pow(max(dot(N, Hb), 0.0001), spPow) * spAmp;
      }
      gl_FragColor = vec4(baseAlb * l + studioSpec, vCol.a);
      return;
    }

    N = normalize(N + (T * (h0 - hU) + B * (h0 - hV)) * 2.8);

    float ndotl = max(dot(N, uSunDir), 0.0);
    float shadow = computeShadow(vWorldPos, ndotl);
    float hemi = N.z * 0.5 + 0.5;
    float ao = smoothstep(-2.5, 4.0, vWorldPos.z) * 0.10 + 0.90;

    vec3 skyAmb = mix(uSkyHorizon * 0.42, uSkyZenith * 0.55 + vec3(0.18), hemi) * ao;
    vec3 direct = uSunCol * ndotl * shadow * 0.88;

    vec3 warmInt = vec3(0.0);
    if (vWorldPos.x > -234.0 && vWorldPos.x < -134.0 && vWorldPos.y > 570.0 && vWorldPos.y < 656.0 && vWorldPos.z < 9.2) {
      vec3 lp1 = vec3(-152.0, 595.0, 8.2) - vWorldPos;
      vec3 lp2 = vec3(-180.0, 599.0, 7.6) - vWorldPos;
      vec3 lp3 = vec3(-164.0, 601.0, 8.2) - vWorldPos;
      vec3 lp4 = vec3(-150.5, 616.0, 8.2) - vWorldPos;
      float att = 1.0 / (1.0 + 0.012 * dot(lp1, lp1))
                + 1.0 / (1.0 + 0.012 * dot(lp2, lp2))
                + 0.8 / (1.0 + 0.015 * dot(lp3, lp3))
                + 0.9 / (1.0 + 0.014 * dot(lp4, lp4));
      warmInt = vec3(1.05, 0.84, 0.62) * att * uInteriorGlow * 0.52;
    }

    float specStr = 0.08; float shininess = 16.0;
    if (m > 3.5 && m < 5.5) { specStr = 0.42; shininess = 44.0; }
    else if (m > 8.5 && m < 9.5) { specStr = 0.28; shininess = 34.0; }
    else if (m > 10.5 && m < 11.5) { specStr = 0.34; shininess = 52.0; }
    else if (m > 13.5 && m < 14.5) { specStr = 0.24; shininess = 28.0; }
    else if (m > 15.5 && m < 18.5) { specStr = 0.65; shininess = 72.0; }
    else if (m > 18.5 && m < 19.5) { specStr = 0.05; shininess = 10.0; }
    if (vCol.a < 0.55) { specStr = 0.85; shininess = 96.0; }

    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 H = normalize(uSunDir + V);
    float spec = pow(max(dot(N, H), 0.0001), shininess) * specStr * shadow;
    float fres = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 4.0) * specStr * 0.35;

    vec3 lit = baseAlb * (skyAmb + direct + warmInt) + uSunCol * spec + uSkyHorizon * fres;
    float camDist = length(vWorldPos - uCamPos);
    float fog = clamp((camDist - 650.0) / 3800.0, 0.0, 0.55);
    lit = mix(lit, uSkyHorizon * 0.92, fog);
    lit = lit / (1.0 + lit * 0.16) * 1.12;
    gl_FragColor = vec4(lit, vCol.a);
  }
`;

const GROUND_VS = `
  attribute vec3 aPos;
  attribute vec2 aUV;
  varying vec3 vWorldPos;
  varying vec2 vUV;
  ${COMMON_VS_PROJ}
  void main() {
    gl_Position = projectWorld(aPos);
    vWorldPos = aPos;
    vUV = aUV;
  }
`;

const GROUND_FS = `
  precision highp float;
  varying vec3 vWorldPos;
  varying vec2 vUV;
  uniform sampler2D uTex;
  uniform sampler2D uAtlas;
  uniform float uGroundAlpha;
  uniform float uSatMix;
  uniform vec4 uExplodeCutBox;
  uniform vec3 uCamPos, uSunDir, uSunCol, uSkyZenith, uSkyHorizon;
  ${COMMON_SECTION_CLIP}
  ${COMMON_FS_SHADOW}
  void main() {
    // Excavated House Full-Basement Footprint (Inverse-Rotated -3.8° CCW to Local House Frame!)
    vec2 dH = vWorldPos.xy - vec2(-158.6, 609.6);
    vec2 hLoc = vec2(-170.0 + dH.x * 0.9978015 + dH.y * 0.0662739, 617.5 - dH.x * 0.0662739 + dH.y * 0.9978015);
    if (hLoc.x >= -182.8 && hLoc.x <= -158.0 && hLoc.y >= 597.5 && hLoc.y <= 642.5) discard;
    if (isSectionClipped(vWorldPos)) discard;

    // Active Exploded-Building Excavation Cutout + Crisp EL. 0'-0" Grade Rim!
    if (vWorldPos.x >= uExplodeCutBox.x && vWorldPos.x <= uExplodeCutBox.y &&
        vWorldPos.y >= uExplodeCutBox.z && vWorldPos.y <= uExplodeCutBox.w) {
      float edgeDist = min(min(vWorldPos.x - uExplodeCutBox.x, uExplodeCutBox.y - vWorldPos.x),
                           min(vWorldPos.y - uExplodeCutBox.z, uExplodeCutBox.w - vWorldPos.y));
      if (edgeDist < 0.48) {
        gl_FragColor = vec4(0.06, 0.78, 0.56, 0.96);
        return;
      }
      discard;
    }

    vec3 satCol = texture2D(uTex, vUV).rgb * 0.96;
    // Sample Tile 20 (MAT.TURF_GRASS: col=0, row=5) at fine & medium spatial scales so close-up ground is crisp!
    vec2 gUV1 = clamp(fract(vWorldPos.xy * 0.16), 0.008, 0.992);
    vec2 gUV2 = clamp(fract(vWorldPos.xy * 0.028), 0.008, 0.992);
    vec3 turf1 = texture2D(uAtlas, vec2(gUV1.x * 0.25, (5.0 + gUV1.y) * 0.125)).rgb;
    vec3 turf2 = texture2D(uAtlas, vec2(gUV2.x * 0.25, (5.0 + gUV2.y) * 0.125)).rgb;
    vec3 turfCol = mix(turf1, turf2, 0.42);

    float camDist = length(vWorldPos - uCamPos);
    float closeFade = 1.0 - smoothstep(35.0, 340.0, camDist);
    vec3 c = mix(turfCol, satCol, uSatMix);
    // Modulate close-up ground with crisp grass/soil micro-detail + subtle 10-ft elevation perception grid
    float grain = dot(turf1, vec3(0.333)) - 0.42;
    c = clamp(c + vec3(grain * 0.28 * closeFade), 0.04, 1.0);
    if (uPhotoreal < 0.5 && closeFade > 0.05) {
      vec2 gf = abs(fract(vWorldPos.xy * 0.10 + 0.5) - 0.5);
      float gLine = 1.0 - smoothstep(0.0, 0.012, min(gf.x, gf.y));
      c = mix(c, c * 0.80 + vec3(0.03, 0.09, 0.08), gLine * 0.35 * closeFade);
    }

    if (uPhotoreal > 0.5) {
      float ndotl = max(uSunDir.z, 0.0);
      float sh = computeShadow(vWorldPos, ndotl);
      vec3 amb = uSkyZenith * 0.32 + vec3(0.22);
      c = c * (amb + uSunCol * ndotl * sh * 0.85);
      float fog = clamp((camDist - 700.0) / 3600.0, 0.0, 0.60);
      c = mix(c, uSkyHorizon * 0.92, fog);
      c = c / (1.0 + c * 0.14) * 1.10;
    }
    gl_FragColor = vec4(c, uGroundAlpha);
  }
`;

const LINE_VS = `
  attribute vec3 aPos;
  attribute vec3 aDelta;
  attribute vec4 aCol;
  uniform float uDepthBias;
  uniform float uExplodeT;
  varying vec4 vCol;
  varying vec3 vWorldPos;
  ${COMMON_VS_PROJ}
  void main() {
    vec3 wp = aPos + aDelta * uExplodeT;
    vWorldPos = wp;
    vec4 clip = projectWorld(wp);
    clip.z -= uDepthBias * clip.w;
    gl_Position = clip;
    vCol = aCol;
  }
`;

const LINE_FS = `
  precision highp float;
  varying vec4 vCol;
  varying vec3 vWorldPos;
  ${COMMON_SECTION_CLIP}
  void main() {
    if (isSectionClipped(vWorldPos)) discard;
    gl_FragColor = vCol;
  }
`;

// ============================================================================
// Zero-GC TypedArray Geometry Arena & Hardware-Normalized Vertex Streams
//   • Positions / Deltas / UVM: Float32Array (zero-copy subarray upload)
//   • Normals: Int8Array stride 4 (DXGI_FORMAT_R8G8B8A8_SNORM — 3× RAM cut)
//   • Colors:  Uint8Array stride 4 (DXGI_FORMAT_R8G8B8A8_UNORM — 4× RAM cut)
//   • In-Place Streaming Delta Capture: computes exact per-vertex aDelta for
//     real-time 60–120 FPS GPU Explode with ZERO rebuilds during slider drag!
// ============================================================================
const HEX_RGB_CACHE = new Map();
function hexToRgba(hex, a = 1.0) {
  let rgb = HEX_RGB_CACHE.get(hex);
  if (!rgb) {
    const s = hex.charCodeAt(0) === 35 ? hex.slice(1) : hex;
    const n = parseInt(s, 16);
    rgb = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    HEX_RGB_CACHE.set(hex, rgb);
  }
  return [rgb[0], rgb[1], rgb[2], a];
}

const FAST_COS4 = [1.0, 0.0, -1.0, 0.0];
const FAST_SIN4 = [0.0, 1.0, 0.0, -1.0];
const FAST_COS6 = [1.0, 0.5, -0.5, -1.0, -0.5, 0.5];
const FAST_SIN6 = [0.0, 0.8660254, 0.8660254, 0.0, -0.8660254, -0.8660254];
const FAST_COS8 = [1.0, 0.7071068, 0.0, -0.7071068, -1.0, -0.7071068, 0.0, 0.7071068];
const FAST_SIN8 = [0.0, 0.7071068, 1.0, 0.7071068, 0.0, -0.7071068, -1.0, -0.7071068];
const DEFAULT_EDGE_RGBA = [0.09, 0.13, 0.19, 0.45];

function _makeTriStream(initCap) {
  return {
    P: new Float32Array(initCap * 3),
    D: new Float32Array(0),
    N: new Int8Array(initCap * 4),
    C: new Uint8Array(initCap * 4),
    U: new Float32Array(initCap * 3),
    cap: initCap,
    count: 0
  };
}
function _growTriStream(s, minVerts, withDelta) {
  let newCap = s.cap || 4096;
  while (newCap < minVerts) newCap = Math.floor(newCap * 1.75) + 4096;
  const nP = new Float32Array(newCap * 3); nP.set(s.P.subarray(0, s.count * 3)); s.P = nP;
  const nN = new Int8Array(newCap * 4);    nN.set(s.N.subarray(0, s.count * 4)); s.N = nN;
  const nC = new Uint8Array(newCap * 4);   nC.set(s.C.subarray(0, s.count * 4)); s.C = nC;
  const nU = new Float32Array(newCap * 3); nU.set(s.U.subarray(0, s.count * 3)); s.U = nU;
  if (withDelta || s.D.length > 0) {
    const nD = new Float32Array(newCap * 3);
    if (s.D.length > 0) nD.set(s.D.subarray(0, Math.min(s.D.length, s.count * 3)));
    s.D = nD;
  }
  s.cap = newCap;
}
function _ensureTriDelta(s) {
  if (s.D.length < s.count * 3) {
    const nD = new Float32Array(s.cap * 3);
    if (s.D.length > 0) nD.set(s.D.subarray(0, Math.min(s.D.length, s.cap * 3)));
    s.D = nD;
  }
}

function _makeLineStream(initCap) {
  return {
    P: new Float32Array(initCap * 3),
    D: new Float32Array(0),
    C: new Uint8Array(initCap * 4),
    cap: initCap,
    count: 0
  };
}
function _growLineStream(s, minVerts, withDelta) {
  let newCap = s.cap || 4096;
  while (newCap < minVerts) newCap = Math.floor(newCap * 1.75) + 4096;
  const nP = new Float32Array(newCap * 3); nP.set(s.P.subarray(0, s.count * 3)); s.P = nP;
  const nC = new Uint8Array(newCap * 4);   nC.set(s.C.subarray(0, s.count * 4)); s.C = nC;
  if (withDelta || s.D.length > 0) {
    const nD = new Float32Array(newCap * 3);
    if (s.D.length > 0) nD.set(s.D.subarray(0, Math.min(s.D.length, s.count * 3)));
    s.D = nD;
  }
  s.cap = newCap;
}
function _ensureLineDelta(s) {
  if (s.D.length < s.count * 3) {
    const nD = new Float32Array(s.cap * 3);
    if (s.D.length > 0) nD.set(s.D.subarray(0, Math.min(s.D.length, s.cap * 3)));
    s.D = nD;
  }
}

const MESH_ARENA = {
  opaque: _makeTriStream(262144),
  trans:  _makeTriStream(16384),
  cad:    _makeLineStream(262144),
  phys:   _makeLineStream(32768),
  fast: {
    data:   new Float32Array(4096 * 8),
    origin: new Float32Array(4096 * 3),
    delta:  new Float32Array(4096 * 3),
    cap: 4096,
    count: 0
  },
  sheetRibs: new Int16Array(4096),
  sheetCount: 0
};

function _growFastStream(f, minCount) {
  let newCap = f.cap || 2048;
  while (newCap < minCount) newCap = newCap * 2;
  const nD = new Float32Array(newCap * 8); nD.set(f.data.subarray(0, f.count * 8));   f.data = nD;
  const nO = new Float32Array(newCap * 3); nO.set(f.origin.subarray(0, f.count * 3)); f.origin = nO;
  const nL = new Float32Array(newCap * 3); nL.set(f.delta.subarray(0, f.count * 3));  f.delta = nL;
  f.cap = newCap;
}

class MeshBuilder {
  constructor(pickBoxes, partPicks = [], _unusedFast = null, fastGroups = [], isoOpts = null) {
    this.pickBoxes = pickBoxes;
    this.partPicks = partPicks;
    this.fastGroups = fastGroups;
    this.isoPartId = isoOpts ? isoOpts.isoPartId : null;
    this.isoRelId  = isoOpts ? isoOpts.isoRelId  : null;
    this.hlCat     = isoOpts ? isoOpts.hlCat     : null;
    this.hiddenSet = (isoOpts && isoOpts.hiddenSet && isoOpts.hiddenSet.size > 0) ? isoOpts.hiddenSet : null;
    this.isoSet    = (isoOpts && isoOpts.isoSet && isoOpts.isoSet.size > 0) ? isoOpts.isoSet : null;
    this.hasIndFastHide = !!(isoOpts && isoOpts.hasIndFastHide);
    this.hasIndFastIso  = !!(isoOpts && isoOpts.hasIndFastIso);
    this.isoGhostAlpha  = (isoOpts && isoOpts.isoGhostAlpha !== undefined) ? isoOpts.isoGhostAlpha : 0.11;
    this.catalogOnly    = !!(isoOpts && isoOpts.catalogOnly);
    this.catMap         = this.catalogOnly ? new Map() : null;
    this.catFastCoords  = this.catalogOnly ? [] : null;
    this.catObbs        = this.catalogOnly ? [] : null;  // [{ pid, cx,cy,cz, ux,uy,uz, hu, vx,vy,vz, hv, wx,wy,wz, hw }]
    this.catOpenings    = this.catalogOnly ? [] : null;  // Door / window / cased / pass-through wall openings (world OBBs)
    this.xf        = null;
    this.deltaPass = false;
    this.t0        = 0.0;
    this.invDt     = 1.0;
    this.partCursor  = 0;
    this.sheetCursor = 0;
    this.dynMarks    = null;
    if (!this.catalogOnly) {
      MESH_ARENA.opaque.count = 0;
      MESH_ARENA.trans.count  = 0;
      MESH_ARENA.cad.count    = 0;
      MESH_ARENA.phys.count   = 0;
      MESH_ARENA.fast.count   = 0;
      MESH_ARENA.sheetCount   = 0;
    }
  }
  markDynamicStart(t0) {
    this.t0 = t0;
    this.deltaPass = false;
    this.dynMarks = {
      opaque: MESH_ARENA.opaque.count,
      trans:  MESH_ARENA.trans.count,
      cad:    MESH_ARENA.cad.count,
      phys:   MESH_ARENA.phys.count,
      fast:   MESH_ARENA.fast.count,
      part:   this.partPicks.length,
      sheet:  MESH_ARENA.sheetCount
    };
    // Static geometry emitted before markDynamicStart has zero explode delta
    const f = MESH_ARENA.fast;
    for (let i = 0; i < f.count; i++) {
      f.origin[i*3]   = f.data[i*8];
      f.origin[i*3+1] = f.data[i*8+1];
      f.origin[i*3+2] = f.data[i*8+2];
      f.delta[i*3] = 0; f.delta[i*3+1] = 0; f.delta[i*3+2] = 0;
    }
    for (let i = 0; i < this.partPicks.length; i++) {
      const b = this.partPicks[i];
      b.cxBase = b.cx; b.cyBase = b.cy; b.czBase = b.cz;
      b.dcx = 0; b.dcy = 0; b.dcz = 0;
      b.huBase = b.hu; b.hvBase = b.hv; b.hwBase = b.hw;
      b.dhu = 0; b.dhv = 0; b.dhw = 0;
      b.visHuBase = b.visHu; b.visHvBase = b.visHv; b.visHwBase = b.visHw;
      b.dvisHu = 0; b.dvisHv = 0; b.dvisHw = 0;
    }
  }
  beginDeltaPass(t0, t1) {
    this.t0 = t0;
    this.invDt = 1.0 / (t1 - t0);
    this.deltaPass = true;
    const m = this.dynMarks;
    this.endCounts = {
      opaque: MESH_ARENA.opaque.count,
      trans:  MESH_ARENA.trans.count,
      cad:    MESH_ARENA.cad.count,
      phys:   MESH_ARENA.phys.count,
      fast:   MESH_ARENA.fast.count,
      part:   this.partPicks.length
    };
    _ensureTriDelta(MESH_ARENA.opaque);
    _ensureTriDelta(MESH_ARENA.trans);
    _ensureLineDelta(MESH_ARENA.cad);
    _ensureLineDelta(MESH_ARENA.phys);
    if (m.opaque > 0) MESH_ARENA.opaque.D.fill(0, 0, m.opaque * 3);
    if (m.trans  > 0) MESH_ARENA.trans.D.fill(0, 0, m.trans * 3);
    if (m.cad    > 0) MESH_ARENA.cad.D.fill(0, 0, m.cad * 3);
    if (m.phys   > 0) MESH_ARENA.phys.D.fill(0, 0, m.phys * 3);
    MESH_ARENA.opaque.count = m.opaque;
    MESH_ARENA.trans.count  = m.trans;
    MESH_ARENA.cad.count    = m.cad;
    MESH_ARENA.phys.count   = m.phys;
    MESH_ARENA.fast.count   = m.fast;
    this.partCursor  = m.part;
    this.sheetCursor = m.sheet;
  }
  finishDeltaPass() {
    this.deltaPass = false;
    const e = this.endCounts;
    const ok = (
      MESH_ARENA.opaque.count === e.opaque &&
      MESH_ARENA.trans.count  === e.trans  &&
      MESH_ARENA.cad.count    === e.cad    &&
      MESH_ARENA.phys.count   === e.phys   &&
      MESH_ARENA.fast.count   === e.fast   &&
      this.partCursor         === e.part
    );
    if (!ok) {
      console.warn("Delta parity mismatch:", {
        got: [MESH_ARENA.opaque.count, MESH_ARENA.trans.count, MESH_ARENA.cad.count, MESH_ARENA.phys.count, MESH_ARENA.fast.count, this.partCursor],
        exp: [e.opaque, e.trans, e.cad, e.phys, e.fast, e.part]
      });
    }
    return ok;
  }
  getFastenerSubarray() {
    return MESH_ARENA.fast.data.subarray(0, MESH_ARENA.fast.count * 8);
  }
  setRigidTransform(xf) { this.xf = xf || null; }
  _xfPt(p) {
    const xf = this.xf;
    if (!xf) return p;
    const dx = p[0] - xf.x0, dy = p[1] - xf.y0;
    return [xf.x1 + dx * xf.co - dy * xf.si, xf.y1 + dx * xf.si + dy * xf.co, p[2]];
  }
  _pushPick(pb) {
    if (this.deltaPass || this.catalogOnly) return;
    if (pb.id && this.isItemHidden(pb.id)) return;
    if (this.xf) {
      const dx = pb.cx - this.xf.x0, dy = pb.cy - this.xf.y0;
      pb.cx = this.xf.x1 + dx * this.xf.co - dy * this.xf.si;
      pb.cy = this.xf.y1 + dx * this.xf.si + dy * this.xf.co;
      pb.rad = (pb.rad || 0) + this.xf.rad;
    }
    this.pickBoxes.push(pb);
  }
  _pushFastener(hx, hy, hz, nx, ny, nz, groupIdx, seqIdx) {
    if (this.xf) {
      const dx = hx - this.xf.x0, dy = hy - this.xf.y0;
      hx = this.xf.x1 + dx * this.xf.co - dy * this.xf.si;
      hy = this.xf.y1 + dx * this.xf.si + dy * this.xf.co;
      const rnx = nx * this.xf.co - ny * this.xf.si;
      const rny = nx * this.xf.si + ny * this.xf.co;
      nx = rnx; ny = rny;
    }
    if (this.catalogOnly) {
      this.catFastCoords.push(hx, hy, hz, groupIdx, seqIdx);
      return;
    }
    const f = MESH_ARENA.fast;
    if (this.deltaPass) {
      const k = f.count++;
      const i8 = k * 8, i3 = k * 3;
      const dhx = (hx - f.data[i8])   * this.invDt;
      const dhy = (hy - f.data[i8+1]) * this.invDt;
      const dhz = (hz - f.data[i8+2]) * this.invDt;
      f.delta[i3]   = dhx;
      f.delta[i3+1] = dhy;
      f.delta[i3+2] = dhz;
      f.origin[i3]   = f.data[i8]   - this.t0 * dhx;
      f.origin[i3+1] = f.data[i8+1] - this.t0 * dhy;
      f.origin[i3+2] = f.data[i8+2] - this.t0 * dhz;
      return;
    }
    if (f.count + 1 > f.cap) _growFastStream(f, f.count + 1);
    const k = f.count++;
    const i8 = k * 8, i3 = k * 3;
    f.data[i8]   = hx; f.data[i8+1] = hy; f.data[i8+2] = hz;
    f.data[i8+3] = nx; f.data[i8+4] = ny; f.data[i8+5] = nz;
    f.data[i8+6] = groupIdx; f.data[i8+7] = seqIdx;
    f.origin[i3] = hx; f.origin[i3+1] = hy; f.origin[i3+2] = hz;
    f.delta[i3]  = 0;  f.delta[i3+1]  = 0;  f.delta[i3+2]  = 0;
  }
  isItemHidden(itemId) {
    if (this.catalogOnly || !itemId || !this.hiddenSet) return false;
    const hs = this.hiddenSet;
    if (hs.has("ITEM:" + itemId) || hs.has("STRUCT:" + itemId)) return true;
    if (itemId.startsWith("RM-") && hs.has("STRUCT:HOUSE")) return true;
    return false;
  }
  effItemAlpha(alpha, itemId) {
    if (this.catalogOnly) return alpha;
    if (itemId && this.isItemHidden(itemId)) return 0.0;
    if (this.isoSet || this.isoPartId) {
      if (itemId && this.isoSet && (this.isoSet.has("ITEM:" + itemId) || this.isoSet.has("STRUCT:" + itemId) || (itemId.startsWith("RM-") && this.isoSet.has("STRUCT:HOUSE")))) {
        return alpha;
      }
      return Math.min(alpha, Math.max(0.14, this.isoGhostAlpha));
    }
    return alpha;
  }
  isPartHidden(partId, relId = null, parentId = null, cat = null) {
    if (this.catalogOnly || !this.hiddenSet) return false;
    const hs = this.hiddenSet;
    if (partId && hs.has(partId)) return true;
    if (relId && hs.has(relId)) return true;
    if (cat && hs.has("CAT:" + cat)) return true;
    if (parentId) {
      if (hs.has("ITEM:" + parentId) || hs.has("STRUCT:" + parentId)) return true;
      if (parentId.startsWith("RM-") && hs.has("STRUCT:HOUSE")) return true;
    }
    return false;
  }
  isFastenerHidden(parentId, relPanelId, cat, seqIdx) {
    if (this.catalogOnly || !this.hiddenSet) return false;
    const hs = this.hiddenSet;
    if (relPanelId && (hs.has(relPanelId) || hs.has("FGRP:" + relPanelId))) return true;
    if (cat && hs.has("CAT:" + cat)) return true;
    if (parentId) {
      if (hs.has("ITEM:" + parentId) || hs.has("STRUCT:" + parentId)) return true;
      if (parentId.startsWith("RM-") && hs.has("STRUCT:HOUSE")) return true;
    }
    if (this.hasIndFastHide && relPanelId && hs.has(`${relPanelId}::F-${seqIdx}`)) return true;
    return false;
  }
  effPartAlpha(alpha, partId, cat, relId = null, parentId = null) {
    if (this.catalogOnly) return alpha;
    if (this.isPartHidden(partId, relId, parentId, cat)) return 0.0;
    if (this.isoSet) {
      const is = this.isoSet;
      if ((partId && is.has(partId)) ||
          (relId && is.has(relId)) ||
          (this.isoRelId && partId === this.isoRelId) ||
          (cat && is.has("CAT:" + cat)) ||
          (parentId && (is.has("ITEM:" + parentId) || is.has("STRUCT:" + parentId) || (parentId.startsWith("RM-") && is.has("STRUCT:HOUSE"))))) {
        return alpha;
      }
      return Math.min(alpha, this.isoGhostAlpha);
    }
    if (this.isoPartId) {
      if (partId === this.isoPartId || (relId && relId === this.isoPartId) || (this.isoRelId && partId === this.isoRelId)) return alpha;
      return Math.min(alpha, this.isoGhostAlpha);
    }
    if (this.hlCat) {
      return (cat === this.hlCat) ? alpha : Math.min(alpha, 0.15);
    }
    return alpha;
  }
  effFastenerAlpha(alpha, parentId, relPanelId, cat, seqIdx) {
    if (this.catalogOnly) return alpha;
    if (this.isFastenerHidden(parentId, relPanelId, cat, seqIdx)) return 0.0;
    if (this.isoSet) {
      const is = this.isoSet;
      if ((relPanelId && (is.has(relPanelId) || is.has("FGRP:" + relPanelId))) ||
          (cat && is.has("CAT:" + cat)) ||
          (parentId && (is.has("ITEM:" + parentId) || is.has("STRUCT:" + parentId) || (parentId.startsWith("RM-") && is.has("STRUCT:HOUSE")))) ||
          (this.hasIndFastIso && relPanelId && is.has(`${relPanelId}::F-${seqIdx}`))) {
        return alpha;
      }
      return Math.min(alpha, this.isoGhostAlpha);
    }
    if (this.isoPartId) {
      const fid = relPanelId ? `${relPanelId}::F-${seqIdx}` : null;
      if (fid === this.isoPartId || (relPanelId && relPanelId === this.isoPartId)) return alpha;
      return Math.min(alpha, this.isoGhostAlpha);
    }
    if (this.hlCat) {
      return (cat === this.hlCat) ? alpha : Math.min(alpha, 0.15);
    }
    return alpha;
  }
  addPartOBB(meta, cx, cy, cz, ux, uy, uz, hu, vx, vy, vz, hv, wx, wy, wz, hw, prio = 8) {
    if (!this.catalogOnly && meta && this.isPartHidden(meta.partId, meta.relId, meta.parentId, meta.cat)) return;
    if (this.xf) {
      const co = this.xf.co, si = this.xf.si;
      const dx = cx - this.xf.x0, dy = cy - this.xf.y0;
      cx = this.xf.x1 + dx * co - dy * si;
      cy = this.xf.y1 + dx * si + dy * co;
      const ux2 = ux * co - uy * si, uy2 = ux * si + uy * co; ux = ux2; uy = uy2;
      const vx2 = vx * co - vy * si, vy2 = vx * si + vy * co; vx = vx2; vy = vy2;
      const wx2 = wx * co - wy * si, wy2 = wx * si + wy * co; wx = wx2; wy = wy2;
    }
    const eHu = Math.max(0.06, hu), eHv = Math.max(0.06, hv), eHw = Math.max(0.09, hw);
    if (this.catalogOnly) {
      if (!meta || !meta.partId) return;
      this.catObbs.push({
        pid: meta.partId, cx, cy, cz,
        ux, uy, uz, hu: Math.max(0.01, hu),
        vx, vy, vz, hv: Math.max(0.01, hv),
        wx, wy, wz, hw: Math.max(0.01, hw)
      });
      const r = Math.hypot(eHu, eHv, eHw);
      const ex = this.catMap.get(meta.partId);
      if (!ex) {
        this.catMap.set(meta.partId, {
          partId: meta.partId,
          parentId: meta.parentId || "SITE-CIVIL",
          relId: meta.relId || null,
          cat: meta.cat || "HARDWARE",
          name: meta.name || meta.partId,
          code: meta.code || "",
          dims: meta.dims || "",
          mat: meta.mat || "",
          fasteners: meta.fasteners || "",
          cx, cy, cz, r, n: 1
        });
      } else {
        const n1 = ex.n + 1;
        const d = Math.hypot(cx - ex.cx, cy - ex.cy, cz - ex.cz);
        ex.cx = (ex.cx * ex.n + cx) / n1;
        ex.cy = (ex.cy * ex.n + cy) / n1;
        ex.cz = (ex.cz * ex.n + cz) / n1;
        ex.r = Math.max(ex.r, d * 0.5 + r);
        ex.n = n1;
      }
      return;
    }
    const vHu = hu, vHv = hv, vHw = Math.max(0.02, hw);
    if (this.deltaPass) {
      const b = this.partPicks[this.partCursor++];
      if (!b) return;
      const invDt = this.invDt, t0 = this.t0;
      b.dcx = (cx - b.cx) * invDt; b.dcy = (cy - b.cy) * invDt; b.dcz = (cz - b.cz) * invDt;
      b.cxBase = b.cx - t0 * b.dcx; b.cyBase = b.cy - t0 * b.dcy; b.czBase = b.cz - t0 * b.dcz;
      b.dhu = (eHu - b.hu) * invDt; b.dhv = (eHv - b.hv) * invDt; b.dhw = (eHw - b.hw) * invDt;
      b.huBase = b.hu - t0 * b.dhu; b.hvBase = b.hv - t0 * b.dhv; b.hwBase = b.hw - t0 * b.dhw;
      b.dvisHu = (vHu - b.visHu) * invDt; b.dvisHv = (vHv - b.visHv) * invDt; b.dvisHw = (vHw - b.visHw) * invDt;
      b.visHuBase = b.visHu - t0 * b.dvisHu; b.visHvBase = b.visHv - t0 * b.dvisHv; b.visHwBase = b.visHw - t0 * b.dvisHw;
      return;
    }
    const r2 = eHu*eHu + eHv*eHv + eHw*eHw;
    this.partPicks.push({
      meta, cx, cy, cz,
      cxBase: cx, cyBase: cy, czBase: cz, dcx: 0, dcy: 0, dcz: 0,
      ux, uy, uz, hu: eHu, huBase: eHu, dhu: 0,
      vx, vy, vz, hv: eHv, hvBase: eHv, dhv: 0,
      wx, wy, wz, hw: eHw, hwBase: eHw, dhw: 0,
      visHu: vHu, visHv: vHv, visHw: vHw,
      visHuBase: vHu, visHvBase: vHv, visHwBase: vHw, dvisHu: 0, dvisHv: 0, dvisHw: 0,
      boundR2: r2, boundR: Math.sqrt(r2),
      prio
    });
  }
  // Catalog-only: register a wall opening (door / window / cased / pass-through) as a world-space OBB for clash detection
  registerOpening(info, wA, nA, wB, nB, s0, s1, zBot, zTop, thk) {
    if (!this.catalogOnly) return;
    const xA = -wA, yA = nA, xB = -wB, yB = nB;
    const L = Math.hypot(xB - xA, yB - yA);
    if (L < 0.05 || s1 <= s0 || zTop <= zBot) return;
    let ux = (xB - xA) / L, uy = (yB - yA) / L;
    const sMid = 0.5 * (s0 + s1);
    let cx = xA + ux * sMid, cy = yA + uy * sMid;
    if (this.xf) {
      const co = this.xf.co, si = this.xf.si;
      const dx = cx - this.xf.x0, dy = cy - this.xf.y0;
      cx = this.xf.x1 + dx * co - dy * si;
      cy = this.xf.y1 + dx * si + dy * co;
      const ux2 = ux * co - uy * si, uy2 = ux * si + uy * co; ux = ux2; uy = uy2;
    }
    this.catOpenings.push(Object.assign({}, info, {
      cx, cy, cz: 0.5 * (zBot + zTop),
      ux, uy, uz: 0, hu: 0.5 * (s1 - s0),
      vx: -uy, vy: ux, vz: 0, hv: Math.max(0.12, 0.5 * thk),
      wx: 0, wy: 0, wz: 1, hw: 0.5 * (zTop - zBot),
      zBot, zTop
    }));
  }
  addRotBoxPartWN(meta, cw, cn, lenX, lenY, z1, z2, degCCW, hex, alpha = 1.0, edgeAlpha = 0.50, matId = MAT.FLAT, uvScale = 0.18, prio = 8) {
    const pId = meta ? meta.partId : null, pCat = meta ? meta.cat : null, rId = meta ? meta.relId : null, parId = meta ? meta.parentId : null;
    const ea = this.effPartAlpha(alpha, pId, pCat, rId, parId);
    if (!this.catalogOnly && ea <= 0.002) return;
    if (!this.catalogOnly) this.addRotBoxWN(cw, cn, lenX, lenY, z1, z2, degCCW, hex, ea, ea < 0.25 ? 0.12 : edgeAlpha, null, 3, matId, uvScale);
    const rad = degCCW * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    this.addPartOBB(meta, -cw, cn, 0.5*(z1+z2), co, si, 0, lenX*0.5, -si, co, 0, lenY*0.5, 0, 0, 1, 0.5*Math.abs(z2-z1), prio);
  }
  // True 3D Double-Sided Pitched Sheet (with 4 solid perimeter edges, optional 3D 3/4" standing ribs, & exact pitched 3D OBB!)
  addPitchedSheet3D(meta, p0, p1, p2, p3, nx, ny, nz, thick, uUV, vUV, matId, topHex, backHex = "#cbd5e1", ribPitchFt = 0, prio = 9) {
    const pId = meta ? meta.partId : null, pCat = meta ? meta.cat : null, rId = meta ? meta.relId : null, parId = meta ? meta.parentId : null;
    const ea = this.effPartAlpha(1.0, pId, pCat, rId, parId);
    if (!this.catalogOnly && ea <= 0.002) return;
    const uVecX = p1[0]-p0[0], uVecY = p1[1]-p0[1], uVecZ = p1[2]-p0[2];
    const sheetW = Math.hypot(uVecX, uVecY, uVecZ) || 1.0;
    if (!this.catalogOnly) {
      const tc = hexToRgba(topHex, ea), bc = hexToRgba(backHex, ea);
      const ec = ea < 0.25 ? [0.08, 0.12, 0.18, 0.08] : [0.07, 0.11, 0.17, 0.72];
      const t0x = p0[0] + nx*thick, t0y = p0[1] + ny*thick, t0z = p0[2] + nz*thick;
      const t1x = p1[0] + nx*thick, t1y = p1[1] + ny*thick, t1z = p1[2] + nz*thick;
      const t2x = p2[0] + nx*thick, t2y = p2[1] + ny*thick, t2z = p2[2] + nz*thick;
      const t3x = p3[0] + nx*thick, t3y = p3[1] + ny*thick, t3z = p3[2] + nz*thick;

      this._emitQuadScalar(t0x,t0y,t0z, t1x,t1y,t1z, t2x,t2y,t2z, t3x,t3y,t3z, 0,vUV, uUV,vUV, uUV,0, 0,0, matId, tc, ec);
      this._emitQuadScalar(p0[0],p0[1],p0[2], p3[0],p3[1],p3[2], p2[0],p2[1],p2[2], p1[0],p1[1],p1[2], 0,0.2, 0.2,0.2, 0.2,0, 0,0, MAT.FLAT, bc, null);
      this._emitQuadScalar(p0[0],p0[1],p0[2], p1[0],p1[1],p1[2], t1x,t1y,t1z, t0x,t0y,t0z, 0,0, 1,0, 1,1, 0,1, MAT.FLAT, tc, null);
      this._emitQuadScalar(p1[0],p1[1],p1[2], p2[0],p2[1],p2[2], t2x,t2y,t2z, t1x,t1y,t1z, 0,0, 1,0, 1,1, 0,1, MAT.FLAT, tc, null);
      this._emitQuadScalar(p2[0],p2[1],p2[2], p3[0],p3[1],p3[2], t3x,t3y,t3z, t2x,t2y,t2z, 0,0, 1,0, 1,1, 0,1, MAT.FLAT, tc, null);
      this._emitQuadScalar(p3[0],p3[1],p3[2], p0[0],p0[1],p0[2], t0x,t0y,t0z, t3x,t3y,t3z, 0,0, 1,0, 1,1, 0,1, MAT.FLAT, tc, null);

      // Physical 3D 3/4" (0.75") Standing Trapezoidal Ribs across 29-Ga Steel Panels!
      if (ribPitchFt > 0.05 && ea > 0.25) {
        let nRibs;
        if (this.deltaPass) {
          nRibs = MESH_ARENA.sheetRibs[this.sheetCursor++];
        } else {
          nRibs = Math.floor((sheetW + 0.14) / ribPitchFt);
          if (MESH_ARENA.sheetCount + 1 > MESH_ARENA.sheetRibs.length) {
            const nr = new Int16Array(MESH_ARENA.sheetRibs.length * 2);
            nr.set(MESH_ARENA.sheetRibs);
            MESH_ARENA.sheetRibs = nr;
          }
          MESH_ARENA.sheetRibs[MESH_ARENA.sheetCount++] = nRibs;
        }
        const ribH = STD.STEEL_RIB_H, topH = thick + ribH;
        const ribCol = [Math.min(1, tc[0]*1.06), Math.min(1, tc[1]*1.06), Math.min(1, tc[2]*1.06), ea];
        const ribLine = [0.14, 0.19, 0.27, 0.55 * ea];
        const d32x = p2[0]-p3[0], d32y = p2[1]-p3[1], d32z = p2[2]-p3[2];
        for (let r = 0; r <= nRibs; r++) {
          const f = Math.min(1.0, (r * ribPitchFt) / sheetW);
          const fL = Math.max(0.0, f - IN(0.55) / sheetW), fR = Math.min(1.0, f + IN(0.55) / sheetW);
          const bAx = p0[0] + uVecX*f + nx*topH, bAy = p0[1] + uVecY*f + ny*topH, bAz = p0[2] + uVecZ*f + nz*topH;
          const bBx = p3[0] + d32x*f  + nx*topH, bBy = p3[1] + d32y*f  + ny*topH, bBz = p3[2] + d32z*f  + nz*topH;
          const lAx = p0[0] + uVecX*fL + nx*thick, lAy = p0[1] + uVecY*fL + ny*thick, lAz = p0[2] + uVecZ*fL + nz*thick;
          const rAx = p0[0] + uVecX*fR + nx*thick, rAy = p0[1] + uVecY*fR + ny*thick, rAz = p0[2] + uVecZ*fR + nz*thick;
          const rBx = p3[0] + d32x*fR  + nx*thick, rBy = p3[1] + d32y*fR  + ny*thick, rBz = p3[2] + d32z*fR  + nz*thick;
          const lBx = p3[0] + d32x*fL  + nx*thick, lBy = p3[1] + d32y*fL  + ny*thick, lBz = p3[2] + d32z*fL  + nz*thick;
          this._emitQuadScalar(lAx,lAy,lAz, rAx,rAy,rAz, rBx,rBy,rBz, lBx,lBy,lBz, 0,0, 1,0, 1,1, 0,1, MAT.FLAT, ribCol, null);
          this._emitLineScalar(MESH_ARENA.phys, bAx,bAy,bAz, bBx,bBy,bBz, ribLine, false);
        }
      }
    }

    // Compute Exact Pitched 3D OBB from Panel Corners
    const cx = 0.25*(p0[0]+p1[0]+p2[0]+p3[0]) + nx*thick*0.5;
    const cy = 0.25*(p0[1]+p1[1]+p2[1]+p3[1]) + ny*thick*0.5;
    const cz = 0.25*(p0[2]+p1[2]+p2[2]+p3[2]) + nz*thick*0.5;
    const ux = uVecX / sheetW, uy = uVecY / sheetW, uz = uVecZ / sheetW;
    const vDx = 0.5*(p3[0]+p2[0] - p0[0]-p1[0]), vDy = 0.5*(p3[1]+p2[1] - p0[1]-p1[1]), vDz = 0.5*(p3[2]+p2[2] - p0[2]-p1[2]);
    const sheetL = Math.hypot(vDx, vDy, vDz) || 1.0;
    let vx = ny*uz - nz*uy, vy = nz*ux - nx*uz, vz = nx*uy - ny*ux;
    const vl = Math.hypot(vx, vy, vz) || 1.0; vx/=vl; vy/=vl; vz/=vl;
    let maxV = sheetL * 0.5;
    const v0p = Math.abs((p0[0]-cx)*vx + (p0[1]-cy)*vy + (p0[2]-cz)*vz); if (v0p > maxV) maxV = v0p;
    const v1p = Math.abs((p1[0]-cx)*vx + (p1[1]-cy)*vy + (p1[2]-cz)*vz); if (v1p > maxV) maxV = v1p;
    const v2p = Math.abs((p2[0]-cx)*vx + (p2[1]-cy)*vy + (p2[2]-cz)*vz); if (v2p > maxV) maxV = v2p;
    const v3p = Math.abs((p3[0]-cx)*vx + (p3[1]-cy)*vy + (p3[2]-cz)*vz); if (v3p > maxV) maxV = v3p;
    this.addPartOBB(meta, cx, cy, cz, ux, uy, uz, sheetW*0.5, vx, vy, vz, maxV, nx, ny, nz, Math.max(thick*0.5 + STD.STEEL_RIB_H*0.5, 0.08), prio);
  }
  // True 1:1 Individual Metric Architectural Laminated Shingle (39-3/8" × 13-1/4") or Starter Strip (39-3/8" × 7-3/4")
  addSingleArchShingle3D(meta, p0, p1, p2, p3, nx, ny, nz, rawW, fullW, isStarter, topHex, variantIdx = 0, prio = 10) {
    const pId = meta ? meta.partId : null, pCat = meta ? meta.cat : null, rId = meta ? meta.relId : null, parId = meta ? meta.parentId : null;
    const ea = this.effPartAlpha(1.0, pId, pCat, rId, parId);
    if (!this.catalogOnly && ea <= 0.002) return;
    const baseThk = IN(0.14), lamThk = IN(0.13);
    const p0x = p0[0], p0y = p0[1], p0z = p0[2];
    const p1x = p1[0], p1y = p1[1], p1z = p1[2];
    const p2x = p2[0], p2y = p2[1], p2z = p2[2];
    const p3x = p3[0], p3y = p3[1], p3z = p3[2];
    const d01x = p1x - p0x, d01y = p1y - p0y, d01z = p1z - p0z;
    const d32x = p2x - p3x, d32y = p2y - p3y, d32z = p2z - p3z;

    if (!this.catalogOnly) {
      const tc = hexToRgba(topHex, ea);
      const tabCol = [Math.min(1, tc[0]*1.05), Math.min(1, tc[1]*1.05), Math.min(1, tc[2]*1.06), ea];
      const backCol = hexToRgba("#18181b", ea);
      const sideCol = [tc[0]*0.52, tc[1]*0.54, tc[2]*0.58, ea];
      const ec = ea < 0.25 ? [0.08, 0.12, 0.18, 0.08] : [0.07, 0.10, 0.15, 0.68];

      const t0x = p0x + nx*baseThk, t0y = p0y + ny*baseThk, t0z = p0z + nz*baseThk;
      const t1x = p1x + nx*baseThk, t1y = p1y + ny*baseThk, t1z = p1z + nz*baseThk;
      const t2x = p2x + nx*baseThk, t2y = p2y + ny*baseThk, t2z = p2z + nz*baseThk;
      const t3x = p3x + nx*baseThk, t3y = p3y + ny*baseThk, t3z = p3z + nz*baseThk;

      const uRatio = Math.max(0.08, Math.min(1.0, rawW / fullW));
      const flip = (variantIdx & 1) === 1;
      const u0 = flip ? 0.992 : 0.008;
      const u1 = flip ? (0.992 - uRatio * 0.984) : (0.008 + uRatio * 0.984);
      const vTop = isStarter ? 0.18 : 0.008;
      const vBot = isStarter ? 0.58 : 0.992;

      this._emitQuadScalar(t0x,t0y,t0z, t1x,t1y,t1z, t2x,t2y,t2z, t3x,t3y,t3z, u0,vBot, u1,vBot, u1,vTop, u0,vTop, MAT.SINGLE_SHINGLE, tc, ec);
      this._emitQuadScalar(p0x,p0y,p0z, p3x,p3y,p3z, p2x,p2y,p2z, p1x,p1y,p1z, 0,0.4, 0.4,0.4, 0.4,0, 0,0, MAT.EPDM_RUBBER, backCol, null);
      this._emitQuadScalar(p0x,p0y,p0z, p1x,p1y,p1z, t1x,t1y,t1z, t0x,t0y,t0z, 0,0, 1,0, 1,1, 0,1, MAT.FLAT, sideCol, null);
      this._emitQuadScalar(p1x,p1y,p1z, p2x,p2y,p2z, t2x,t2y,t2z, t1x,t1y,t1z, 0,0, 1,0, 1,1, 0,1, MAT.FLAT, sideCol, null);
      this._emitQuadScalar(p2x,p2y,p2z, p3x,p3y,p3z, t3x,t3y,t3z, t2x,t2y,t2z, 0,0, 1,0, 1,1, 0,1, MAT.FLAT, sideCol, null);
      this._emitQuadScalar(p3x,p3y,p3z, p0x,p0y,p0z, t0x,t0y,t0z, t3x,t3y,t3z, 0,0, 1,0, 1,1, 0,1, MAT.FLAT, sideCol, null);

      // Physical 3D Double-Layer Laminated Dragon-Tooth Appliqué Tabs on the 5-5/8" (42.5%) Weather Exposure!
      if (!isStarter && ea > 0.22) {
        const fExp = 0.424;
        const hTop = baseThk + lamThk;
        const tabEdge = [0.06, 0.09, 0.14, 0.52 * ea];
        const tA0 = 0.000, tB0 = flip ? 0.121 : 0.168;
        const tA1 = flip ? 0.223 : 0.277, tB1 = flip ? 0.402 : 0.465;
        const tA2 = flip ? 0.535 : 0.598, tB2 = flip ? 0.723 : 0.777;
        const tA3 = flip ? 0.832 : 0.879, tB3 = 1.000;
        for (let ti = 0; ti < 4; ti++) {
          const rawA = ti === 0 ? tA0 : (ti === 1 ? tA1 : (ti === 2 ? tA2 : tA3));
          const rawB = ti === 0 ? tB0 : (ti === 1 ? tB1 : (ti === 2 ? tB2 : tB3));
          const a = rawA > 0.0 ? rawA : 0.0, b = rawB < uRatio ? rawB : uRatio;
          if (b - a < 0.035) continue;
          const ua = a / uRatio, ub = b / uRatio;
          const uaTop = Math.min(ub - 0.01, ua + (a > 0.001 ? 0.012 / uRatio : 0.0));
          const ubTop = Math.max(uaTop + 0.01, ub - (b < uRatio - 0.001 ? 0.012 / uRatio : 0.0));

          const b0x = p0x + d01x * ua, b0y = p0y + d01y * ua, b0z = p0z + d01z * ua;
          const b1x = p0x + d01x * ub, b1y = p0y + d01y * ub, b1z = p0z + d01z * ub;
          const m2x = (p0x + d01x * ubTop) * (1 - fExp) + (p3x + d32x * ubTop) * fExp;
          const m2y = (p0y + d01y * ubTop) * (1 - fExp) + (p3y + d32y * ubTop) * fExp;
          const m2z = (p0z + d01z * ubTop) * (1 - fExp) + (p3z + d32z * ubTop) * fExp;
          const m3x = (p0x + d01x * uaTop) * (1 - fExp) + (p3x + d32x * uaTop) * fExp;
          const m3y = (p0y + d01y * uaTop) * (1 - fExp) + (p3y + d32y * uaTop) * fExp;
          const m3z = (p0z + d01z * uaTop) * (1 - fExp) + (p3z + d32z * uaTop) * fExp;

          const q0x = b0x + nx*hTop,    q0y = b0y + ny*hTop,    q0z = b0z + nz*hTop;
          const q1x = b1x + nx*hTop,    q1y = b1y + ny*hTop,    q1z = b1z + nz*hTop;
          const q2x = m2x + nx*hTop,    q2y = m2y + ny*hTop,    q2z = m2z + nz*hTop;
          const q3x = m3x + nx*hTop,    q3y = m3y + ny*hTop,    q3z = m3z + nz*hTop;
          const d0x = b0x + nx*baseThk, d0y = b0y + ny*baseThk, d0z = b0z + nz*baseThk;
          const d1x = b1x + nx*baseThk, d1y = b1y + ny*baseThk, d1z = b1z + nz*baseThk;
          const d2x = m2x + nx*baseThk, d2y = m2y + ny*baseThk, d2z = m2z + nz*baseThk;
          const d3x = m3x + nx*baseThk, d3y = m3y + ny*baseThk, d3z = m3z + nz*baseThk;

          const tuvA = flip ? (0.992 - a * 0.984) : (0.008 + a * 0.984);
          const tuvB = flip ? (0.992 - b * 0.984) : (0.008 + b * 0.984);
          this._emitQuadScalar(q0x,q0y,q0z, q1x,q1y,q1z, q2x,q2y,q2z, q3x,q3y,q3z, tuvA,0.992, tuvB,0.992, tuvB,0.585, tuvA,0.585, MAT.SINGLE_SHINGLE, tabCol, tabEdge);
          this._emitQuadScalar(d0x,d0y,d0z, d1x,d1y,d1z, q1x,q1y,q1z, q0x,q0y,q0z, 0,0, 1,0, 1,1, 0,1, MAT.FLAT, sideCol, null);
          this._emitQuadScalar(d2x,d2y,d2z, d3x,d3y,d3z, q3x,q3y,q3z, q2x,q2y,q2z, 0,0, 1,0, 1,1, 0,1, MAT.FLAT, sideCol, null);
          this._emitQuadScalar(d1x,d1y,d1z, d2x,d2y,d2z, q2x,q2y,q2z, q1x,q1y,q1z, 0,0, 1,0, 1,1, 0,1, MAT.FLAT, sideCol, null);
          this._emitQuadScalar(d3x,d3y,d3z, d0x,d0y,d0z, q0x,q0y,q0z, q3x,q3y,q3z, 0,0, 1,0, 1,1, 0,1, MAT.FLAT, sideCol, null);
        }
      }
    }

    const shW = Math.hypot(d01x, d01y, d01z) || 1.0;
    const ux = d01x / shW, uy = d01y / shW, uz = d01z / shW;
    const shH = Math.hypot(0.5*(p3x+p2x - p0x-p1x), 0.5*(p3y+p2y - p0y-p1y), 0.5*(p3z+p2z - p0z-p1z)) || 0.5;
    let vx = ny*uz - nz*uy, vy = nz*ux - nx*uz, vz = nx*uy - ny*ux;
    const vl = Math.hypot(vx, vy, vz) || 1.0; vx/=vl; vy/=vl; vz/=vl;
    const cx = 0.25*(p0x+p1x+p2x+p3x) + nx*baseThk;
    const cy = 0.25*(p0y+p1y+p2y+p3y) + ny*baseThk;
    const cz = 0.25*(p0z+p1z+p2z+p3z) + nz*baseThk;
    this.addPartOBB(meta, cx, cy, cz, ux, uy, uz, shW*0.5, vx, vy, vz, shH*0.5, nx, ny, nz, IN(0.32), prio);
  }
  // Fast Zero-GC 3D Oriented Cylinder / Frustum / Hex-Prism along arbitrary orthonormal basis
  addOrientedPrism(cx, cy, cz, ax, ay, az, tx, ty, tz, bx, by, bz, rBot, rTop, h0, h1, sides, rgba, matId = MAT.BRUSHED_STEEL, vScale = 1.0, capTop = false, capBot = false) {
    const cs = sides === 8 ? FAST_COS8 : (sides === 6 ? FAST_COS6 : FAST_COS4);
    const ss = sides === 8 ? FAST_SIN8 : (sides === 6 ? FAST_SIN6 : FAST_SIN4);
    const n = cs.length, invN = 1.0 / n;
    const c0x = cx + ax*h0, c0y = cy + ay*h0, c0z = cz + az*h0;
    const c1x = cx + ax*h1, c1y = cy + ay*h1, c1z = cz + az*h1;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) === n ? 0 : (i + 1);
      const ci = cs[i], si = ss[i], cj = cs[j], sj = ss[j];
      const dx0 = tx*ci + bx*si, dy0 = ty*ci + by*si, dz0 = tz*ci + bz*si;
      const dx1 = tx*cj + bx*sj, dy1 = ty*cj + by*sj, dz1 = tz*cj + bz*sj;
      const p0x = c0x + dx0*rBot, p0y = c0y + dy0*rBot, p0z = c0z + dz0*rBot;
      const p1x = c0x + dx1*rBot, p1y = c0y + dy1*rBot, p1z = c0z + dz1*rBot;
      const p2x = c1x + dx1*rTop, p2y = c1y + dy1*rTop, p2z = c1z + dz1*rTop;
      const p3x = c1x + dx0*rTop, p3y = c1y + dy0*rTop, p3z = c1z + dz0*rTop;
      if (rBot < 1e-4) {
        this._emitTriScalar(p3x,p3y,p3z, p2x,p2y,p2z, c0x,c0y,c0z, vScale, matId, rgba, null);
      } else if (rTop < 1e-4) {
        this._emitTriScalar(p0x,p0y,p0z, p1x,p1y,p1z, c1x,c1y,c1z, vScale, matId, rgba, null);
      } else {
        const uA = i * invN, uB = (i + 1) * invN;
        this._emitQuadScalar(p0x,p0y,p0z, p1x,p1y,p1z, p2x,p2y,p2z, p3x,p3y,p3z, uA,vScale, uB,vScale, uB,0, uA,0, matId, rgba, null);
      }
    }
    if (capTop && rTop >= 1e-4) {
      const pAx = c1x + tx*rTop, pAy = c1y + ty*rTop, pAz = c1z + tz*rTop;
      for (let i = 1; i < n - 1; i++) {
        const ci = cs[i], si = ss[i], cj = cs[i+1], sj = ss[i+1];
        const pBx = c1x + (tx*ci + bx*si)*rTop, pBy = c1y + (ty*ci + by*si)*rTop, pBz = c1z + (tz*ci + bz*si)*rTop;
        const pCx = c1x + (tx*cj + bx*sj)*rTop, pCy = c1y + (ty*cj + by*sj)*rTop, pCz = c1z + (tz*cj + bz*sj)*rTop;
        this._emitTriScalar(pAx,pAy,pAz, pBx,pBy,pBz, pCx,pCy,pCz, 0.5, matId, rgba, null);
      }
    }
    if (capBot && rBot >= 1e-4) {
      const pAx = c0x + tx*rBot, pAy = c0y + ty*rBot, pAz = c0z + tz*rBot;
      for (let i = 1; i < n - 1; i++) {
        const ci = cs[i+1], si = ss[i+1], cj = cs[i], sj = ss[i];
        const pBx = c0x + (tx*ci + bx*si)*rBot, pBy = c0y + (ty*ci + by*si)*rBot, pBz = c0z + (tz*ci + bz*si)*rBot;
        const pCx = c0x + (tx*cj + bx*sj)*rBot, pCy = c0y + (ty*cj + by*sj)*rBot, pCz = c0z + (tz*cj + bz*sj)*rBot;
        this._emitTriScalar(pAx,pAy,pAz, pBx,pBy,pBz, pCx,pCy,pCz, 0.5, matId, rgba, null);
      }
    }
  }

  // Photorealistic 3D Rubber-Washered #10-14 × 1-1/2" EPDM Post-Frame Screw & 8d Ring-Shank Nail!
  // Includes: (1) Sharp Type-17 Self-Drilling Point, (2) Helical-Threaded Galvanized Shank,
  //           (3) Compressed Black Vulcanized EPDM Neoprene Rubber Gasket, (4) Cupped Steel Washer Umbrella,
  //           (5) True 6-Sided 1/4" Color-Matched Painted Hex Wrench Head w/ Cold-Headed Top Dish!
  addFastener3D(groupIdx, seqIdx, parentId, relPanelId, cat, px, py, pz, nx, ny, nz, tx, ty, tz, isScrew = true, headHex = "#cbd5e1") {
    const ea = this.effFastenerAlpha(1.0, parentId, relPanelId, cat, seqIdx);
    if (!this.catalogOnly && ea <= 0.002) return;
    const totalL = isScrew ? IN(1.62) : IN(1.48);
    const hx = px + nx * totalL, hy = py + ny * totalL, hz = pz + nz * totalL;
    if (this.catalogOnly) {
      this._pushFastener(hx, hy, hz, nx, ny, nz, groupIdx, seqIdx);
      return;
    }
    const bx = ny*tz - nz*ty, by = nz*tx - nx*tz, bz = nx*ty - ny*tx;
    if (isScrew) {
      const zincC = [0.83, 0.87, 0.92, ea];
      // 1. 3D Self-Drilling Point + Helical-Threaded Galvanized Zinc Shank
      this.addOrientedPrism(px, py, pz, nx, ny, nz, tx, ty, tz, bx, by, bz, 0.0, IN(0.105), 0.0, IN(0.28), 4, zincC, MAT.SCREW_THREAD, 1.2, false, false);
      this.addOrientedPrism(px, py, pz, nx, ny, nz, tx, ty, tz, bx, by, bz, IN(0.105), IN(0.105), IN(0.28), IN(1.25), 4, zincC, MAT.SCREW_THREAD, 3.5, false, false);
      if (ea > 0.14) {
        // 2. Black Vulcanized EPDM Neoprene Rubber Sealing Washer (bulges slightly beyond metal cupped skirt!)
        const epdmC = [0.10, 0.11, 0.13, ea];
        this.addOrientedPrism(px, py, pz, nx, ny, nz, tx, ty, tz, bx, by, bz, IN(0.33), IN(0.35), IN(1.24), IN(1.36), 6, epdmC, MAT.EPDM_RUBBER, 0.6, true, true);
        // 3. Cupped Baked-Enamel Steel Washer Flange (color-matched to panel!)
        const hc = hexToRgba(headHex || "#cbd5e1", ea);
        const washC = [Math.min(1, hc[0]*0.96 + 0.04), Math.min(1, hc[1]*0.96 + 0.04), Math.min(1, hc[2]*0.96 + 0.04), ea];
        this.addOrientedPrism(px, py, pz, nx, ny, nz, tx, ty, tz, bx, by, bz, IN(0.31), IN(0.20), IN(1.35), IN(1.44), 6, washC, MAT.BRUSHED_STEEL, 0.5, false, false);
        // 4. True 6-Sided 1/4" Hexagonal Wrench Drive Head + Recessed Stamped Top Dish
        this.addOrientedPrism(px, py, pz, nx, ny, nz, tx, ty, tz, bx, by, bz, IN(0.195), IN(0.185), IN(1.44), totalL, 6, hc, MAT.BRUSHED_STEEL, 0.5, true, false);
        const dishC = [hc[0]*0.76, hc[1]*0.76, hc[2]*0.76, ea];
        const rD = IN(0.10), hD = totalL + IN(0.008);
        const dcx = px + nx*hD, dcy = py + ny*hD, dcz = pz + nz*hD;
        this._emitQuadScalar(
          dcx - tx*rD - bx*rD, dcy - ty*rD - by*rD, dcz - tz*rD - bz*rD,
          dcx + tx*rD - bx*rD, dcy + ty*rD - by*rD, dcz + tz*rD - bz*rD,
          dcx + tx*rD + bx*rD, dcy + ty*rD + by*rD, dcz + tz*rD + bz*rD,
          dcx - tx*rD + bx*rD, dcy - ty*rD + by*rD, dcz - tz*rD + bz*rD,
          0, 0.4, 0.4, 0.4, 0.4, 0, 0, 0, MAT.BRUSHED_STEEL, dishC, null
        );
      }
      this._pushFastener(hx, hy, hz, nx, ny, nz, groupIdx, seqIdx);
    } else {
      // Photorealistic 3D 8d Hot-Dip Galvanized Ring-Shank Nail (Diamond Point + Ring-Shank + Flat Checkered Round Head)
      const hdgC = [0.80, 0.85, 0.90, ea];
      const capC = [0.88, 0.91, 0.95, ea];
      this.addOrientedPrism(px, py, pz, nx, ny, nz, tx, ty, tz, bx, by, bz, 0.0, IN(0.072), 0.0, IN(0.24), 4, hdgC, MAT.BRUSHED_STEEL, 1.0, false, false);
      this.addOrientedPrism(px, py, pz, nx, ny, nz, tx, ty, tz, bx, by, bz, IN(0.072), IN(0.072), IN(0.24), IN(1.41), 4, hdgC, MAT.SCREW_THREAD, 4.0, false, false);
      if (ea > 0.14) {
        this.addOrientedPrism(px, py, pz, nx, ny, nz, tx, ty, tz, bx, by, bz, IN(0.21), IN(0.21), IN(1.41), totalL, 6, capC, MAT.GALV_STAMP, 0.5, true, true);
      }
      this._pushFastener(hx, hy, hz, nx, ny, nz, groupIdx, seqIdx);
    }
  }

  // Photorealistic 3D 11-Ga (0.120") × 1-1/4" Hot-Dip Galvanized Asphalt Roofing Nail w/ Wide 3/8" Flat Clout Head!
  addRoofingNail3D(groupIdx, seqIdx, parentId, relShingleId, px, py, pz, nx, ny, nz, tx, ty, tz) {
    const ea = this.effFastenerAlpha(1.0, parentId, relShingleId, "ROOF_NAIL", seqIdx);
    if (!this.catalogOnly && ea <= 0.002) return;
    const totalL = IN(1.25);
    const hx = px + nx * totalL, hy = py + ny * totalL, hz = pz + nz * totalL;
    if (this.catalogOnly) {
      this._pushFastener(hx, hy, hz, nx, ny, nz, groupIdx, seqIdx);
      return;
    }
    const bx = ny*tz - nz*ty, by = nz*tx - nx*tz, bz = nx*ty - ny*tx;
    const hdgC = [0.80, 0.85, 0.90, ea];
    const headC = [0.90, 0.93, 0.97, ea];
    // 1. Sharp Diamond Point + 11-Ga (0.120") Barbed/Annular Shank
    this.addOrientedPrism(px, py, pz, nx, ny, nz, tx, ty, tz, bx, by, bz, 0.0, IN(0.062), 0.0, IN(0.20), 4, hdgC, MAT.BRUSHED_STEEL, 1.0, false, false);
    this.addOrientedPrism(px, py, pz, nx, ny, nz, tx, ty, tz, bx, by, bz, IN(0.062), IN(0.062), IN(0.20), IN(1.19), 4, hdgC, MAT.SCREW_THREAD, 3.2, false, false);
    if (ea > 0.14) {
      // 2. Wide 3/8" (0.375" Dia = 0.19" Radius) Flat Circular Galvanized Clout Head (IRC R905.2.5)
      this.addOrientedPrism(px, py, pz, nx, ny, nz, tx, ty, tz, bx, by, bz, IN(0.195), IN(0.195), IN(1.19), totalL, 6, headC, MAT.GALV_STAMP, 0.5, true, true);
    }
    this._pushFastener(hx, hy, hz, nx, ny, nz, groupIdx, seqIdx);
  }

  // Photorealistic 4.5" × 4.5" Five-Knuckle Ball-Bearing Butt Hinge (Splayed Leaves + 5-Knuckle Barrel + 8 Countersunk Screws)
  addButtHinge3D(meta, cw, cn, hz, degCCW, outSignV = 1, prio = 12) {
    const ea = this.effPartAlpha(1.0, meta.partId, meta.cat, meta.relId, meta.parentId);
    if (!this.catalogOnly && ea <= 0.002) return;
    const rad = degCCW * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const cx = -cw, cy = cn, sV = outSignV >= 0 ? 1 : -1;
    const ux = co, uy = si, vx = -si * sV, vy = co * sV;
    if (!this.catalogOnly) {
    const stCol = hexToRgba("#cbd5e1", ea), dkCol = hexToRgba("#334155", ea), scrCol = hexToRgba("#94a3b8", ea);
    // Door Leaf & Slightly Splayed Jamb Leaf
    const lw = IN(2.15), lh = IN(4.50), th = IN(0.15);
    this.addRotBoxWN(-(cx + ux*lw*0.52 + vx*IN(0.18)), cy + uy*lw*0.52 + vy*IN(0.18), lw, th, hz - lh*0.5, hz + lh*0.5, degCCW, "#cbd5e1", ea, 0.35, null, 3, MAT.BRUSHED_STEEL, 0.8);
    this.addRotBoxWN(-(cx - ux*lw*0.48 - vx*IN(0.10)), cy - uy*lw*0.48 - vy*IN(0.10), lw, th, hz - lh*0.5, hz + lh*0.5, degCCW + sV*16, "#b8c4d4", ea, 0.35, null, 3, MAT.BRUSHED_STEEL, 0.8);
    // Central 5-Knuckle Vertical Pin Barrel + 4 Dark Ball-Bearing Race Seams + Button Caps
    const bx = cx + vx*IN(0.36), by = cy + vy*IN(0.36);
    this.addOrientedPrism(bx, by, hz, 0, 0, 1, ux, uy, 0, vx, vy, 0, IN(0.36), IN(0.36), -lh*0.52, lh*0.52, 8, stCol, MAT.BRUSHED_STEEL, 1.5, true, true);
    [-1.35, -0.45, 0.45, 1.35].forEach(kz => {
      this.addOrientedPrism(bx, by, hz + IN(kz), 0, 0, 1, ux, uy, 0, vx, vy, 0, IN(0.38), IN(0.38), -IN(0.08), IN(0.08), 8, dkCol, MAT.EPDM_RUBBER, 0.5, false, false);
    });
      // 8 Countersunk #12 Screw Heads (4 per leaf)
      if (ea > 0.25) {
        [-1.55, -0.52, 0.52, 1.55].forEach((sz, idx) => {
          const stag = (idx % 2 === 0) ? IN(0.85) : IN(1.45);
          this.addOrientedPrism(cx + ux*stag + vx*IN(0.28), cy + uy*stag + vy*IN(0.28), hz + IN(sz), vx, vy, 0, ux, uy, 0, 0, 0, 1, IN(0.20), IN(0.20), 0, IN(0.05), 6, scrCol, MAT.BRUSHED_STEEL, 0.5, true, false);
        });
      }
    }
    this.addPartOBB(meta, cx, cy, hz, ux, uy, 0, IN(2.4), -si, co, 0, IN(0.9), 0, 0, 1, IN(2.4), prio);
  }

  // Photorealistic Grade-1 Commercial Cylindrical Lever Lockset + Single-Cylinder Deadbolt + Edge Latch
  addLeverLockset3D(meta, cw, cn, hz, degCCW, prio = 12) {
    const ea = this.effPartAlpha(1.0, meta.partId, meta.cat, meta.relId, meta.parentId);
    if (!this.catalogOnly && ea <= 0.002) return;
    const rad = degCCW * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const cx = -cw, cy = cn, ux = co, uy = si, vx = -si, vy = co;
    if (!this.catalogOnly) {
    const chCol = hexToRgba("#e2e8f0", ea), brCol = hexToRgba("#d4af37", ea), dkCol = hexToRgba("#334155", ea);
    // Twin 3-1/2" Circular Rose Escutcheons + Central Spindle
    this.addOrientedPrism(cx, cy, hz, vx, vy, 0, ux, uy, 0, 0, 0, 1, IN(1.75), IN(1.75), -IN(1.25), IN(1.25), 8, chCol, MAT.BRUSHED_STEEL, 1.0, true, true);
    // Exterior & Interior Contoured ADA Return Levers (4-3/4" long returning toward door face)
    [-1, 1].forEach(s => {
      this.addOrientedPrism(cx, cy, hz, vx, vy, 0, ux, uy, 0, 0, 0, 1, IN(0.55), IN(0.48), s*IN(1.20), s*IN(2.35), 6, chCol, MAT.BRUSHED_STEEL, 0.8, true, false);
      const lx = cx + vx*s*IN(2.15) - ux*IN(2.1), ly = cy + vy*s*IN(2.15) - uy*IN(2.1);
      this.addRotBoxWN(-lx, ly, IN(4.75), IN(0.55), hz - IN(0.42), hz + IN(0.42), degCCW, "#e2e8f0", ea, 0.3, null, 3, MAT.BRUSHED_STEEL, 0.8);
    });
    // Upper Deadbolt Cylinder (hz + 5.5") w/ Brass Keyway & Latchbolts on Door Edge
    this.addOrientedPrism(cx, cy, hz + IN(5.5), vx, vy, 0, ux, uy, 0, 0, 0, 1, IN(1.30), IN(1.30), -IN(1.25), IN(1.25), 8, chCol, MAT.BRUSHED_STEEL, 1.0, true, true);
    this.addOrientedPrism(cx, cy, hz + IN(5.5), vx, vy, 0, ux, uy, 0, 0, 0, 1, IN(0.55), IN(0.55), IN(1.25), IN(1.42), 6, brCol, MAT.BRUSHED_STEEL, 0.5, true, false);
      this.addRotBoxWN(-(cx + ux*IN(2.6)), cy + uy*IN(2.6), IN(0.85), IN(1.1), hz - IN(0.5), hz + IN(0.5), degCCW, "#cbd5e1", ea, 0.4, null, 3, MAT.BRUSHED_STEEL, 0.5);
      this.addOrientedPrism(cx, cy, hz + IN(5.5), ux, uy, 0, vx, vy, 0, 0, 0, 1, IN(0.45), IN(0.45), IN(2.0), IN(3.1), 6, dkCol, MAT.BRUSHED_STEEL, 0.5, true, false);
    }
    this.addPartOBB(meta, cx, cy, hz + IN(2.5), ux, uy, 0, IN(4.5), vx, vy, 0, IN(2.8), 0, 0, 1, IN(4.8), prio);
  }

  // Photorealistic 14-Ga DASMA Overhead Sectional Door Hinge + 2" Nylon 10-Ball Track Roller on Steel Stem!
  addOverheadRollerHinge3D(meta, cw, cn, hz, degCCW, isEndRoller = false, rollerDirU = 1, inSignV = 1, prio = 12) {
    const ea = this.effPartAlpha(1.0, meta.partId, meta.cat, meta.relId, meta.parentId);
    if (!this.catalogOnly && ea <= 0.002) return;
    const rad = degCCW * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const cx = -cw, cy = cn, ux = co, uy = si, vx = -si * inSignV, vy = co * inSignV;
    if (!this.catalogOnly) {
    const galvC = hexToRgba("#cbd5e1", ea), stemC = hexToRgba("#94a3b8", ea), nylonC = hexToRgba("#f8fafc", ea), hubC = hexToRgba("#1e293b", ea);
    // Upper & Lower Embossed 14-Ga Galvanized Strap Flanges + Side Cheek Gussets
    this.addRotBoxWN(-cx, cy, IN(3.1), IN(0.22), hz - IN(3.5), hz + IN(3.5), degCCW, "#cbd5e1", ea, 0.4, null, 3, MAT.GALV_STAMP, 0.9);
    [-IN(1.2), IN(1.2)].forEach(du => {
      const gx = cx + ux*du + vx*IN(0.85), gy = cy + uy*du + vy*IN(0.85);
      this.addRotBoxWN(-gx, gy, IN(0.18), IN(1.7), hz - IN(1.4), hz + IN(1.4), degCCW, "#b8c4d4", ea, 0.35, null, 3, MAT.BRUSHED_STEEL, 0.8);
    });
    // Tubular Hinge Pivot Barrel + 4 Hex Tek Fastener Heads
    this.addOrientedPrism(cx + vx*IN(1.45), cy + vy*IN(1.45), hz, ux, uy, 0, vx, vy, 0, 0, 0, 1, IN(0.38), IN(0.38), -IN(1.6), IN(1.6), 6, galvC, MAT.BRUSHED_STEEL, 1.0, true, true);
    if (isEndRoller) {
      // 7/16" Hardened Steel Axle Stem + 2.0" O.D. Molded Nylon 10-Ball Track Roller Wheel!
      const rDir = rollerDirU >= 0 ? 1 : -1;
      const rx = cx + vx*IN(1.65), ry = cy + vy*IN(1.65);
      this.addOrientedPrism(rx, ry, hz, ux*rDir, uy*rDir, 0, vx, vy, 0, 0, 0, 1, IN(0.22), IN(0.22), 0, IN(3.9), 6, stemC, MAT.BRUSHED_STEEL, 1.0, true, false);
      this.addOrientedPrism(rx, ry, hz, ux*rDir, uy*rDir, 0, vx, vy, 0, 0, 0, 1, IN(1.05), IN(1.05), IN(3.2), IN(4.1), 8, nylonC, MAT.EPDM_RUBBER, 0.8, true, true);
        this.addOrientedPrism(rx, ry, hz, ux*rDir, uy*rDir, 0, vx, vy, 0, 0, 0, 1, IN(0.48), IN(0.48), IN(3.15), IN(4.18), 6, hubC, MAT.BRUSHED_STEEL, 0.6, true, true);
      }
    }
    this.addPartOBB(meta, cx + vx*IN(0.9), cy + vy*IN(0.9), hz, ux, uy, 0, isEndRoller ? IN(4.2) : IN(1.9), -si, co, 0, IN(2.0), 0, 0, 1, IN(3.7), prio);
  }

  // Photorealistic Overhead Door 1" Tubular Torsion Shaft + Coiled Oil-Tempered Springs + Winding Cones + Cable Drums!
  addTorsionSpringShaft3D(meta, cw, cn, hz, degCCW, shaftLen, prio = 12) {
    const ea = this.effPartAlpha(1.0, meta.partId, meta.cat, meta.relId, meta.parentId);
    if (!this.catalogOnly && ea <= 0.002) return;
    const rad = degCCW * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const cx = -cw, cy = cn, ux = co, uy = si, vx = -si, vy = co, hL = shaftLen * 0.5;
    if (!this.catalogOnly) {
    const shCol = hexToRgba("#cbd5e1", ea), spCol = hexToRgba("#1e293b", ea), redCone = hexToRgba("#dc2626", ea), drumCol = hexToRgba("#94a3b8", ea);
    // 1.0" Solid Tubular Steel Torsion Shaft
    this.addOrientedPrism(cx, cy, hz, ux, uy, 0, vx, vy, 0, 0, 0, 1, IN(0.55), IN(0.55), -hL, hL, 8, shCol, MAT.BRUSHED_STEEL, 2.0, true, true);
    // Center Steel Anchor Bracket
    this.addRotBoxWN(-cx, cy, IN(3.5), IN(4.2), hz - IN(2.4), hz + IN(2.4), degCCW, "#475569", ea, 0.5, null, 3, MAT.GALV_STAMP, 0.6);
    // Left & Right Coiled Black Oil-Tempered Helical Torsion Springs + Red Winding Cones
    const spLen = Math.min(2.4, shaftLen * 0.24);
    [-1, 1].forEach(s => {
      const s0 = s * IN(3.0), s1 = s * (IN(3.0) + spLen);
      this.addOrientedPrism(cx, cy, hz, ux, uy, 0, vx, vy, 0, 0, 0, 1, IN(1.35), IN(1.35), Math.min(s0, s1), Math.max(s0, s1), 8, spCol, MAT.SCREW_THREAD, 7.0, true, true);
      this.addOrientedPrism(cx, cy, hz, ux, uy, 0, vx, vy, 0, 0, 0, 1, IN(1.45), IN(1.45), s1 - s*IN(1.2), s1 + s*IN(0.8), 6, redCone, MAT.BRUSHED_STEEL, 0.6, true, true);
      // Grooved Cast-Aluminum End Lift-Cable Drums
        const dPos = s * (hL - IN(3.2));
        this.addOrientedPrism(cx, cy, hz, ux, uy, 0, vx, vy, 0, 0, 0, 1, IN(2.15), IN(2.15), dPos - IN(2.0), dPos + IN(2.0), 8, drumCol, MAT.CORRUGATED, 1.5, true, true);
      });
    }
    this.addPartOBB(meta, cx, cy, hz, ux, uy, 0, hL, vx, vy, 0, IN(2.5), 0, 0, 1, IN(2.5), prio);
  }

  // Photorealistic 1/2"-13 × 7-1/2" Structural Hex Through-Bolt + Two 2.0" Round Flat Washers + Heavy Hex Nut & Threads!
  addHexThroughBolt3D(meta, cw, cn, hz, degCCW, boltLenV = IN(7.5), prio = 12) {
    const ea = this.effPartAlpha(1.0, meta.partId, meta.cat, meta.relId, meta.parentId);
    if (!this.catalogOnly && ea <= 0.002) return;
    const rad = degCCW * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const cx = -cw, cy = cn, ux = co, uy = si, vx = -si, vy = co, hL = boltLenV * 0.5;
    if (!this.catalogOnly) {
    const hdgC = hexToRgba("#dce4ee", ea), wshC = hexToRgba("#cbd5e1", ea), thrC = hexToRgba("#94a3b8", ea);
    // 1/2" Shank + Helical Threaded Tail
    this.addOrientedPrism(cx, cy, hz, vx, vy, 0, ux, uy, 0, 0, 0, 1, IN(0.28), IN(0.28), -hL - IN(0.85), hL, 6, thrC, MAT.SCREW_THREAD, 4.5, true, true);
    // Outer 2.0" Round HDG Washer + 6-Sided Hex Bolt Head (+V side)
    this.addOrientedPrism(cx, cy, hz, vx, vy, 0, ux, uy, 0, 0, 0, 1, IN(1.05), IN(1.05), hL - IN(0.16), hL, 8, wshC, MAT.BRUSHED_STEEL, 0.6, true, true);
    this.addOrientedPrism(cx, cy, hz, vx, vy, 0, ux, uy, 0, 0, 0, 1, IN(0.52), IN(0.52), hL, hL + IN(0.38), 6, hdgC, MAT.BRUSHED_STEEL, 0.5, true, false);
    // Inner 2.0" Round HDG Washer + 6-Sided Heavy Hex Nut (-V side)
    this.addOrientedPrism(cx, cy, hz, vx, vy, 0, ux, uy, 0, 0, 0, 1, IN(1.05), IN(1.05), -hL, -hL + IN(0.16), 8, wshC, MAT.BRUSHED_STEEL, 0.6, true, true);
      this.addOrientedPrism(cx, cy, hz, vx, vy, 0, ux, uy, 0, 0, 0, 1, IN(0.54), IN(0.54), -hL - IN(0.45), -hL, 6, hdgC, MAT.BRUSHED_STEEL, 0.5, true, true);
    }
    this.addPartOBB(meta, cx, cy, hz, ux, uy, 0, IN(1.2), vx, vy, 0, hL + IN(1.0), 0, 0, 1, IN(1.2), prio);
  }

  // Photorealistic 1/2" × 10" Hot-Dip Galvanized J-Bolt Foundation Sill Anchor + 2"×2" Plate Washer & Hex Nut!
  addAnchorBolt3D(meta, cw, cn, zNut, degCCW = 0, prio = 12) {
    const ea = this.effPartAlpha(1.0, meta.partId, meta.cat, meta.relId, meta.parentId);
    if (!this.catalogOnly && ea <= 0.002) return;
    const rad = degCCW * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const cx = -cw, cy = cn, ux = co, uy = si, vx = -si, vy = co;
    if (!this.catalogOnly) {
    const hdgC = hexToRgba("#dce4ee", ea), thrC = hexToRgba("#94a3b8", ea);
    // Vertical 1/2" Threaded J-Bolt Shank + Bottom Embedded J-Hook!
    this.addOrientedPrism(cx, cy, zNut, 0, 0, 1, ux, uy, 0, vx, vy, 0, IN(0.28), IN(0.28), -IN(8.2), IN(1.6), 6, thrC, MAT.SCREW_THREAD, 5.0, true, true);
    this.addOrientedPrism(cx, cy, zNut - IN(8.2), ux, uy, 0, vx, vy, 0, 0, 0, 1, IN(0.28), IN(0.28), 0, IN(2.4), 6, thrC, MAT.BRUSHED_STEEL, 1.0, true, false);
    this.addOrientedPrism(cx + ux*IN(2.2), cy + uy*IN(2.2), zNut - IN(8.2), 0, 0, 1, ux, uy, 0, vx, vy, 0, IN(0.28), IN(0.28), 0, IN(1.6), 6, thrC, MAT.BRUSHED_STEEL, 1.0, true, false);
    // 2"×2" × 3/16" Galvanized Bearing Plate Washer + 6-Sided Heavy Hex Nut
    this.addRotBoxWN(cw, cn, IN(2.2), IN(2.2), zNut - IN(0.22), zNut, degCCW, "#cbd5e1", ea, 0.45, null, 3, MAT.GALV_STAMP, 0.8);
      this.addOrientedPrism(cx, cy, zNut, 0, 0, 1, ux, uy, 0, vx, vy, 0, IN(0.54), IN(0.54), 0, IN(0.48), 6, hdgC, MAT.BRUSHED_STEEL, 0.5, true, false);
    }
    this.addPartOBB(meta, cx + ux*IN(0.5), cy + uy*IN(0.5), zNut - IN(3.2), ux, uy, 0, IN(1.9), vx, vy, 0, IN(1.3), 0, 0, 1, IN(5.2), prio);
  }

  // Photorealistic Dual-Face 20-Ga G90 Punched-Tooth Truss Connector Gusset Plates (Clamping Both Truss Faces!)
  addGussetPlate3D(meta, cw, cn, cz, degCCW, plateLenV, plateH_Z, chordThkU = STD.LUM_2X6_T, prio = 11) {
    const ea = this.effPartAlpha(1.0, meta.partId, meta.cat, meta.relId, meta.parentId);
    if (!this.catalogOnly && ea <= 0.002) return;
    const rad = degCCW * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const cx = -cw, cy = cn, ux = co, uy = si, vx = -si, vy = co;
    if (!this.catalogOnly) {
      [-1, 1].forEach(s => {
        const offU = s * (chordThkU * 0.5 + IN(0.10));
        const px = cx + ux * offU, py = cy + uy * offU;
        this.addRotBoxWN(-px, py, IN(0.12), plateLenV, cz - plateH_Z * 0.5, cz + plateH_Z * 0.5, degCCW, "#dce4ee", ea, 0.45, null, 3, MAT.GALV_STAMP, 1.4);
      });
    }
    this.addPartOBB(meta, cx, cy, cz, ux, uy, 0, chordThkU * 0.5 + IN(0.35), vx, vy, 0, plateLenV * 0.5, 0, 0, 1, plateH_Z * 0.5, prio);
  }

  // Photorealistic Simpson Strong-Tie H2.5A 18-Ga Twisted Galvanized Hurricane Uplift Tie + 10 Zinc Nail Heads!
  addHurricaneClip3D(meta, cw, cn, cz, degCCW, sideV = 1, prio = 11) {
    const ea = this.effPartAlpha(1.0, meta.partId, meta.cat, meta.relId, meta.parentId);
    if (!this.catalogOnly && ea <= 0.002) return;
    const rad = degCCW * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const cx = -cw, cy = cn, ux = co, uy = si, vx = -si * sideV, vy = co * sideV;
    if (!this.catalogOnly) {
    const scrC = hexToRgba("#f1f5f9", ea);
    // Lower Vertical Plate Flange (nailed into 2×10 carrier / double top plate)
    this.addRotBoxWN(-(cx + vx*IN(0.45)), cy + vy*IN(0.45), IN(1.5), IN(0.12), cz - IN(2.3), cz + IN(0.2), degCCW, "#cbd5e1", ea, 0.45, null, 3, MAT.GALV_STAMP, 1.5);
    // Twisted 90° Upper Truss Flange (nailed into side of 2×6 truss heel) + Diagonal Emboss Web
    this.addRotBoxWN(-(cx + ux*IN(0.85)), cy + uy*IN(0.85), IN(0.12), IN(1.6), cz - IN(0.1), cz + IN(2.4), degCCW, "#dce4ee", ea, 0.45, null, 3, MAT.GALV_STAMP, 1.5);
    this.addRotBoxWN(-(cx + ux*IN(0.42) + vx*IN(0.22)), cy + uy*IN(0.42) + vy*IN(0.22), IN(0.85), IN(0.55), cz - IN(0.3), cz + IN(0.3), degCCW + 35, "#b8c4d4", ea, 0.35, null, 3, MAT.BRUSHED_STEEL, 1.0);
    if (ea > 0.25) {
      [-IN(1.7), -IN(0.9)].forEach(nz => {
        this.addOrientedPrism(cx + vx*IN(0.55), cy + vy*IN(0.55), cz + nz, vx, vy, 0, ux, uy, 0, 0, 0, 1, IN(0.16), IN(0.16), 0, IN(0.06), 6, scrC, MAT.BRUSHED_STEEL, 0.5, true, false);
      });
        [IN(0.8), IN(1.7)].forEach(nz => {
          this.addOrientedPrism(cx + ux*IN(0.95), cy + uy*IN(0.95), cz + nz, ux, uy, 0, vx, vy, 0, 0, 0, 1, IN(0.16), IN(0.16), 0, IN(0.06), 6, scrC, MAT.BRUSHED_STEEL, 0.5, true, false);
        });
      }
    }
    this.addPartOBB(meta, cx + ux*IN(0.4), cy + uy*IN(0.4), cz, ux, uy, 0, IN(1.4), -si, co, 0, IN(1.4), 0, 0, 1, IN(2.5), prio);
  }

  // Photorealistic 4-Wheel Ball-Bearing Sliding Barn Door Box-Track Trolley Hanger + Threaded Pendant Bolt & Door Strap!
  addSlidingTrolley3D(meta, cw, cn, cz, degCCW, prio = 12) {
    const ea = this.effPartAlpha(1.0, meta.partId, meta.cat, meta.relId, meta.parentId);
    if (!this.catalogOnly && ea <= 0.002) return;
    const rad = degCCW * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const cx = -cw, cy = cn, ux = co, uy = si, vx = -si, vy = co;
    if (!this.catalogOnly) {
    const whlC = hexToRgba("#e2e8f0", ea), thrC = hexToRgba("#94a3b8", ea), nutC = hexToRgba("#cbd5e1", ea);
    // Tandem Forged Truck Bar + 4 Delrin/Steel Bearing Wheels (2 front/back pairs along V)
    this.addRotBoxWN(cw, cn, IN(1.1), IN(8.2), cz + IN(2.6), cz + IN(3.5), degCCW, "#475569", ea, 0.45, null, 3, MAT.BRUSHED_STEEL, 0.8);
    [-IN(2.8), IN(2.8)].forEach(dv => {
      const wx = cx + vx*dv, wy = cy + vy*dv;
      this.addOrientedPrism(wx, wy, cz + IN(3.1), ux, uy, 0, vx, vy, 0, 0, 0, 1, IN(1.05), IN(1.05), -IN(1.25), -IN(0.60), 8, whlC, MAT.BRUSHED_STEEL, 0.8, true, true);
      this.addOrientedPrism(wx, wy, cz + IN(3.1), ux, uy, 0, vx, vy, 0, 0, 0, 1, IN(1.05), IN(1.05),  IN(0.60),  IN(1.25), 8, whlC, MAT.BRUSHED_STEEL, 0.8, true, true);
    });
    // Vertical 1/2"-13 × 9" Threaded Adjusting Pendant Bolt + Double Leveling Hex Nuts + Door-Top U-Strap
    this.addOrientedPrism(cx, cy, cz, 0, 0, 1, ux, uy, 0, vx, vy, 0, IN(0.32), IN(0.32), -IN(3.2), IN(3.4), 6, thrC, MAT.SCREW_THREAD, 4.5, true, true);
    [-IN(0.8), IN(1.4)].forEach(nz => {
      this.addOrientedPrism(cx, cy, cz + nz, 0, 0, 1, ux, uy, 0, vx, vy, 0, IN(0.60), IN(0.60), 0, IN(0.45), 6, nutC, MAT.BRUSHED_STEEL, 0.5, true, true);
    });
      this.addRotBoxWN(cw, cn, IN(3.8), IN(6.0), cz - IN(4.2), cz - IN(1.2), degCCW, "#334155", ea, 0.5, null, 3, MAT.GALV_STAMP, 0.8);
    }
    this.addPartOBB(meta, cx, cy, cz, ux, uy, 0, IN(2.4), vx, vy, 0, IN(4.5), 0, 0, 1, IN(4.4), prio);
  }
  _emitLineScalar(s, ax, ay, az, bx, by, bz, rgba, alreadyXf) {
    if (this.catalogOnly) return;
    const xf = this.xf;
    if (xf && !alreadyXf) {
      const dax = ax - xf.x0, day = ay - xf.y0;
      ax = xf.x1 + dax * xf.co - day * xf.si; ay = xf.y1 + dax * xf.si + day * xf.co;
      const dbx = bx - xf.x0, dby = by - xf.y0;
      bx = xf.x1 + dbx * xf.co - dby * xf.si; by = xf.y1 + dbx * xf.si + dby * xf.co;
    }
    if (this.deltaPass) {
      const c3 = s.count * 3;
      s.count += 2;
      const P = s.P, D = s.D, invDt = this.invDt, t0 = this.t0;
      const dx0 = (ax - P[c3])   * invDt, dy0 = (ay - P[c3+1]) * invDt, dz0 = (az - P[c3+2]) * invDt;
      const dx1 = (bx - P[c3+3]) * invDt, dy1 = (by - P[c3+4]) * invDt, dz1 = (bz - P[c3+5]) * invDt;
      D[c3]   = dx0; D[c3+1] = dy0; D[c3+2] = dz0;
      D[c3+3] = dx1; D[c3+4] = dy1; D[c3+5] = dz1;
      P[c3]   -= t0 * dx0; P[c3+1] -= t0 * dy0; P[c3+2] -= t0 * dz0;
      P[c3+3] -= t0 * dx1; P[c3+4] -= t0 * dy1; P[c3+5] -= t0 * dz1;
      return;
    }
    if (s.count + 2 > s.cap) _growLineStream(s, s.count + 2, false);
    const c3 = s.count * 3, c4 = s.count * 4;
    s.count += 2;
    const P = s.P, C = s.C;
    P[c3]   = ax; P[c3+1] = ay; P[c3+2] = az;
    P[c3+3] = bx; P[c3+4] = by; P[c3+5] = bz;
    const r8 = Math.max(0, Math.min(255, (rgba[0] * 255 + 0.5) | 0));
    const g8 = Math.max(0, Math.min(255, (rgba[1] * 255 + 0.5) | 0));
    const b8 = Math.max(0, Math.min(255, (rgba[2] * 255 + 0.5) | 0));
    const a8 = Math.max(0, Math.min(255, (rgba[3] * 255 + 0.5) | 0));
    C[c4]   = r8; C[c4+1] = g8; C[c4+2] = b8; C[c4+3] = a8;
    C[c4+4] = r8; C[c4+5] = g8; C[c4+6] = b8; C[c4+7] = a8;
  }
  _emitQuadScalar(x0,y0,z0, x1,y1,z1, x2,y2,z2, x3,y3,z3, u0,v0, u1,v1, u2,v2, u3,v3, matId, rgba, edgeRgba) {
    if (this.catalogOnly) return;
    const xf = this.xf;
    if (xf) {
      let dx, dy;
      dx = x0 - xf.x0; dy = y0 - xf.y0; x0 = xf.x1 + dx * xf.co - dy * xf.si; y0 = xf.y1 + dx * xf.si + dy * xf.co;
      dx = x1 - xf.x0; dy = y1 - xf.y0; x1 = xf.x1 + dx * xf.co - dy * xf.si; y1 = xf.y1 + dx * xf.si + dy * xf.co;
      dx = x2 - xf.x0; dy = y2 - xf.y0; x2 = xf.x1 + dx * xf.co - dy * xf.si; y2 = xf.y1 + dx * xf.si + dy * xf.co;
      dx = x3 - xf.x0; dy = y3 - xf.y0; x3 = xf.x1 + dx * xf.co - dy * xf.si; y3 = xf.y1 + dx * xf.si + dy * xf.co;
    }
    const tr = rgba[3] < 0.99;
    const s = tr ? MESH_ARENA.trans : MESH_ARENA.opaque;
    if (this.deltaPass) {
      const c = s.count * 3;
      s.count += 6;
      const P = s.P, D = s.D, invDt = this.invDt, t0 = this.t0;
      let dx, dy, dz;
      dx = (x0 - P[c])    * invDt; dy = (y0 - P[c+1])  * invDt; dz = (z0 - P[c+2])  * invDt; D[c]    = dx; D[c+1]  = dy; D[c+2]  = dz; P[c]    -= t0*dx; P[c+1]  -= t0*dy; P[c+2]  -= t0*dz;
      dx = (x1 - P[c+3])  * invDt; dy = (y1 - P[c+4])  * invDt; dz = (z1 - P[c+5])  * invDt; D[c+3]  = dx; D[c+4]  = dy; D[c+5]  = dz; P[c+3]  -= t0*dx; P[c+4]  -= t0*dy; P[c+5]  -= t0*dz;
      dx = (x2 - P[c+6])  * invDt; dy = (y2 - P[c+7])  * invDt; dz = (z2 - P[c+8])  * invDt; D[c+6]  = dx; D[c+7]  = dy; D[c+8]  = dz; P[c+6]  -= t0*dx; P[c+7]  -= t0*dy; P[c+8]  -= t0*dz;
      D[c+9]  = D[c];   D[c+10] = D[c+1]; D[c+11] = D[c+2]; P[c+9]  = P[c];   P[c+10] = P[c+1]; P[c+11] = P[c+2];
      D[c+12] = D[c+6]; D[c+13] = D[c+7]; D[c+14] = D[c+8]; P[c+12] = P[c+6]; P[c+13] = P[c+7]; P[c+14] = P[c+8];
      dx = (x3 - P[c+15]) * invDt; dy = (y3 - P[c+16]) * invDt; dz = (z3 - P[c+17]) * invDt; D[c+15] = dx; D[c+16] = dy; D[c+17] = dz; P[c+15] -= t0*dx; P[c+16] -= t0*dy; P[c+17] -= t0*dz;
      if (edgeRgba) {
        const cad = MESH_ARENA.cad;
        this._emitLineScalar(cad, x0,y0,z0, x1,y1,z1, edgeRgba, true);
        this._emitLineScalar(cad, x1,y1,z1, x2,y2,z2, edgeRgba, true);
        this._emitLineScalar(cad, x2,y2,z2, x3,y3,z3, edgeRgba, true);
        this._emitLineScalar(cad, x3,y3,z3, x0,y0,z0, edgeRgba, true);
      }
      return;
    }
    if (s.count + 6 > s.cap) _growTriStream(s, s.count + 6, false);
    const ux = x1 - x0, uy = y1 - y0, uz = z1 - z0;
    const vx = x2 - x0, vy = y2 - y0, vz = z2 - z0;
    let nx = uy*vz - uz*vy, ny = uz*vx - ux*vz, nz = ux*vy - uy*vx;
    const nl = Math.hypot(nx, ny, nz) || 1.0;
    const nxi = Math.max(-127, Math.min(127, Math.round((nx / nl) * 127)));
    const nyi = Math.max(-127, Math.min(127, Math.round((ny / nl) * 127)));
    const nzi = Math.max(-127, Math.min(127, Math.round((nz / nl) * 127)));
    const r8 = Math.max(0, Math.min(255, (rgba[0] * 255 + 0.5) | 0));
    const g8 = Math.max(0, Math.min(255, (rgba[1] * 255 + 0.5) | 0));
    const b8 = Math.max(0, Math.min(255, (rgba[2] * 255 + 0.5) | 0));
    const a8 = Math.max(0, Math.min(255, (rgba[3] * 255 + 0.5) | 0));

    const c3 = s.count * 3, c4 = s.count * 4;
    s.count += 6;
    const P = s.P, N = s.N, C = s.C, U = s.U;
    P[c3]    = x0; P[c3+1]  = y0; P[c3+2]  = z0;
    P[c3+3]  = x1; P[c3+4]  = y1; P[c3+5]  = z1;
    P[c3+6]  = x2; P[c3+7]  = y2; P[c3+8]  = z2;
    P[c3+9]  = x0; P[c3+10] = y0; P[c3+11] = z0;
    P[c3+12] = x2; P[c3+13] = y2; P[c3+14] = z2;
    P[c3+15] = x3; P[c3+16] = y3; P[c3+17] = z3;

    U[c3]    = u0; U[c3+1]  = v0; U[c3+2]  = matId;
    U[c3+3]  = u1; U[c3+4]  = v1; U[c3+5]  = matId;
    U[c3+6]  = u2; U[c3+7]  = v2; U[c3+8]  = matId;
    U[c3+9]  = u0; U[c3+10] = v0; U[c3+11] = matId;
    U[c3+12] = u2; U[c3+13] = v2; U[c3+14] = matId;
    U[c3+15] = u3; U[c3+16] = v3; U[c3+17] = matId;

    for (let o = c4; o < c4 + 24; o += 4) {
      N[o] = nxi; N[o+1] = nyi; N[o+2] = nzi; N[o+3] = 0;
      C[o] = r8;  C[o+1] = g8;  C[o+2] = b8;  C[o+3] = a8;
    }
    if (edgeRgba) {
      const cad = MESH_ARENA.cad;
      this._emitLineScalar(cad, x0,y0,z0, x1,y1,z1, edgeRgba, true);
      this._emitLineScalar(cad, x1,y1,z1, x2,y2,z2, edgeRgba, true);
      this._emitLineScalar(cad, x2,y2,z2, x3,y3,z3, edgeRgba, true);
      this._emitLineScalar(cad, x3,y3,z3, x0,y0,z0, edgeRgba, true);
    }
  }
  _emitTriScalar(x0,y0,z0, x1,y1,z1, x2,y2,z2, uvScale, matId, rgba, edgeRgba) {
    if (this.catalogOnly) return;
    const xf = this.xf;
    if (xf) {
      let dx, dy;
      dx = x0 - xf.x0; dy = y0 - xf.y0; x0 = xf.x1 + dx * xf.co - dy * xf.si; y0 = xf.y1 + dx * xf.si + dy * xf.co;
      dx = x1 - xf.x0; dy = y1 - xf.y0; x1 = xf.x1 + dx * xf.co - dy * xf.si; y1 = xf.y1 + dx * xf.si + dy * xf.co;
      dx = x2 - xf.x0; dy = y2 - xf.y0; x2 = xf.x1 + dx * xf.co - dy * xf.si; y2 = xf.y1 + dx * xf.si + dy * xf.co;
    }
    const tr = rgba[3] < 0.99;
    const s = tr ? MESH_ARENA.trans : MESH_ARENA.opaque;
    if (this.deltaPass) {
      const c = s.count * 3;
      s.count += 3;
      const P = s.P, D = s.D, invDt = this.invDt, t0 = this.t0;
      let dx, dy, dz;
      dx = (x0 - P[c])   * invDt; dy = (y0 - P[c+1]) * invDt; dz = (z0 - P[c+2]) * invDt; D[c]   = dx; D[c+1] = dy; D[c+2] = dz; P[c]   -= t0*dx; P[c+1] -= t0*dy; P[c+2] -= t0*dz;
      dx = (x1 - P[c+3]) * invDt; dy = (y1 - P[c+4]) * invDt; dz = (z1 - P[c+5]) * invDt; D[c+3] = dx; D[c+4] = dy; D[c+5] = dz; P[c+3] -= t0*dx; P[c+4] -= t0*dy; P[c+5] -= t0*dz;
      dx = (x2 - P[c+6]) * invDt; dy = (y2 - P[c+7]) * invDt; dz = (z2 - P[c+8]) * invDt; D[c+6] = dx; D[c+7] = dy; D[c+8] = dz; P[c+6] -= t0*dx; P[c+7] -= t0*dy; P[c+8] -= t0*dz;
      if (edgeRgba) {
        const cad = MESH_ARENA.cad;
        this._emitLineScalar(cad, x0,y0,z0, x1,y1,z1, edgeRgba, true);
        this._emitLineScalar(cad, x1,y1,z1, x2,y2,z2, edgeRgba, true);
        this._emitLineScalar(cad, x2,y2,z2, x0,y0,z0, edgeRgba, true);
      }
      return;
    }
    if (s.count + 3 > s.cap) _growTriStream(s, s.count + 3, false);
    const ux = x1 - x0, uy = y1 - y0, uz = z1 - z0;
    const vx = x2 - x0, vy = y2 - y0, vz = z2 - z0;
    let nx = uy*vz - uz*vy, ny = uz*vx - ux*vz, nz = ux*vy - uy*vx;
    const nl = Math.hypot(nx, ny, nz) || 1.0;
    const nxi = Math.max(-127, Math.min(127, Math.round((nx / nl) * 127)));
    const nyi = Math.max(-127, Math.min(127, Math.round((ny / nl) * 127)));
    const nzi = Math.max(-127, Math.min(127, Math.round((nz / nl) * 127)));
    const r8 = Math.max(0, Math.min(255, (rgba[0] * 255 + 0.5) | 0));
    const g8 = Math.max(0, Math.min(255, (rgba[1] * 255 + 0.5) | 0));
    const b8 = Math.max(0, Math.min(255, (rgba[2] * 255 + 0.5) | 0));
    const a8 = Math.max(0, Math.min(255, (rgba[3] * 255 + 0.5) | 0));
    const uBase = Math.hypot(ux, uy, uz) * uvScale, hVal = Math.abs(z2 - z0) * uvScale;

    const c3 = s.count * 3, c4 = s.count * 4;
    s.count += 3;
    const P = s.P, N = s.N, C = s.C, U = s.U;
    P[c3]   = x0; P[c3+1] = y0; P[c3+2] = z0;
    P[c3+3] = x1; P[c3+4] = y1; P[c3+5] = z1;
    P[c3+6] = x2; P[c3+7] = y2; P[c3+8] = z2;
    U[c3]   = 0;          U[c3+1] = hVal; U[c3+2] = matId;
    U[c3+3] = uBase;      U[c3+4] = hVal; U[c3+5] = matId;
    U[c3+6] = uBase*0.5;  U[c3+7] = 0;    U[c3+8] = matId;
    for (let o = c4; o < c4 + 12; o += 4) {
      N[o] = nxi; N[o+1] = nyi; N[o+2] = nzi; N[o+3] = 0;
      C[o] = r8;  C[o+1] = g8;  C[o+2] = b8;  C[o+3] = a8;
    }
    if (edgeRgba) {
      const cad = MESH_ARENA.cad;
      this._emitLineScalar(cad, x0,y0,z0, x1,y1,z1, edgeRgba, true);
      this._emitLineScalar(cad, x1,y1,z1, x2,y2,z2, edgeRgba, true);
      this._emitLineScalar(cad, x2,y2,z2, x0,y0,z0, edgeRgba, true);
    }
  }
  _pushCadRaw(a, b, rgba) {
    this._emitLineScalar(MESH_ARENA.cad, a[0], a[1], a[2], b[0], b[1], b[2], rgba, true);
  }
  addCadLine(a, b, rgba) {
    this._emitLineScalar(MESH_ARENA.cad, a[0], a[1], a[2], b[0], b[1], b[2], rgba, false);
  }
  addLine(a, b, rgba) {
    this._emitLineScalar(MESH_ARENA.phys, a[0], a[1], a[2], b[0], b[1], b[2], rgba, false);
  }
  addQuadUV(p0, p1, p2, p3, uv0, uv1, uv2, uv3, matId, rgba, edgeRgba = DEFAULT_EDGE_RGBA) {
    this._emitQuadScalar(
      p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2],
      uv0[0], uv0[1], uv1[0], uv1[1], uv2[0], uv2[1], uv3[0], uv3[1], matId, rgba, edgeRgba
    );
  }
  addQuad(p0, p1, p2, p3, rgba, edgeRgba = DEFAULT_EDGE_RGBA, matId = MAT.FLAT, uvScale = 0.16) {
    const uLen = this.deltaPass ? 0 : Math.hypot(p1[0]-p0[0], p1[1]-p0[1], p1[2]-p0[2]) * uvScale;
    const vLen = this.deltaPass ? 0 : Math.hypot(p3[0]-p0[0], p3[1]-p0[1], p3[2]-p0[2]) * uvScale;
    this._emitQuadScalar(
      p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2],
      0, vLen, uLen, vLen, uLen, 0, 0, 0, matId, rgba, edgeRgba
    );
  }
  addTri(p0, p1, p2, rgba, edgeRgba = DEFAULT_EDGE_RGBA, matId = MAT.FLAT, uvScale = 0.16) {
    this._emitTriScalar(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], uvScale, matId, rgba, edgeRgba);
  }
  addRibbonWN(ptsWN, halfWidth, z, hex, alpha = 0.95, matId = MAT.ASPHALT_GRAV, uvScale = 0.08) {
    const c = hexToRgba(hex, alpha);
    for (let i = 0; i < ptsWN.length - 1; i++) {
      const xA = -ptsWN[i][0], yA = ptsWN[i][1], xB = -ptsWN[i+1][0], yB = ptsWN[i+1][1];
      const dx = xB - xA, dy = yB - yA, len = Math.hypot(dx, dy) || 1;
      const px = (-dy / len) * halfWidth, py = (dx / len) * halfWidth;
      this.addQuad([xA-px,yA-py,z], [xB-px,yB-py,z], [xB+px,yB+py,z], [xA+px,yA+py,z], c, null, matId, uvScale);
    }
  }
  addBoxWN(w1, w2, n1, n2, z1, z2, hex, alpha = 1.0, edgeAlpha = 0.45, hitId = null, prio = 2, matId = MAT.FLAT, uvScale = 0.18) {
    this.addRotBoxWN(0.5*(w1+w2), 0.5*(n1+n2), w2-w1, n2-n1, z1, z2, 0, hex, alpha, edgeAlpha, hitId, prio, matId, uvScale);
  }
  addRotBoxWN(cw, cn, lenX, lenY, z1, z2, degCCW, hex, alpha = 1.0, edgeAlpha = 0.45, hitId = null, prio = 3, matId = MAT.FLAT, uvScale = 0.18) {
    if (this.catalogOnly) return;
    if (hitId) {
      alpha = this.effItemAlpha(alpha, hitId);
      if (alpha <= 0.002) return;
    }
    const rad = degCCW * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const cx = -cw, cy = cn, hx = lenX * 0.5, hy = lenY * 0.5;
    const c = hexToRgba(hex, alpha);
    const ec = edgeAlpha > 0 ? [0.08, 0.12, 0.18, edgeAlpha * alpha] : null;
    const x0 = cx - hx*co + hy*si, y0 = cy - hx*si - hy*co;
    const x1 = cx + hx*co + hy*si, y1 = cy + hx*si - hy*co;
    const x2 = cx + hx*co - hy*si, y2 = cy + hx*si + hy*co;
    const x3 = cx - hx*co - hy*si, y3 = cy - hx*si + hy*co;
    const hUV = (z2 - z1) * uvScale, xUV = lenX * uvScale, yUV = lenY * uvScale;
    this._emitQuadScalar(x0,y0,z2, x1,y1,z2, x2,y2,z2, x3,y3,z2, 0,0, xUV,0, xUV,yUV, 0,yUV, matId, c, ec);
    this._emitQuadScalar(x0,y0,z1, x3,y3,z1, x2,y2,z1, x1,y1,z1, 0,xUV, yUV,xUV, yUV,0, 0,0, matId, c, null);
    this._emitQuadScalar(x0,y0,z1, x1,y1,z1, x1,y1,z2, x0,y0,z2, 0,hUV, xUV,hUV, xUV,0, 0,0, matId, c, ec);
    this._emitQuadScalar(x2,y2,z1, x3,y3,z1, x3,y3,z2, x2,y2,z2, 0,hUV, xUV,hUV, xUV,0, 0,0, matId, c, ec);
    this._emitQuadScalar(x1,y1,z1, x2,y2,z1, x2,y2,z2, x1,y1,z2, 0,hUV, yUV,hUV, yUV,0, 0,0, matId, c, ec);
    this._emitQuadScalar(x3,y3,z1, x0,y0,z1, x0,y0,z2, x3,y3,z2, 0,hUV, yUV,hUV, yUV,0, 0,0, matId, c, ec);
    if (hitId) this._pushPick({ id: hitId, cx, cy, hx, hy, rad, z0: z1, z1: z2, prio });
  }
  addRotGableRoofWN(cw, cn, lenX, lenY, eaveZ, ridgeZ, ridgeAlongX, degCCW, roofHex, gableHex, alpha = 1.0, overhang = 1.0, roofMat = MAT.STEEL_RIB, gableMat = MAT.STEEL_RIB, showSlopes = true) {
    const rad = degCCW * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const cx = -cw, cy = cn, hx = lenX * 0.5, hy = lenY * 0.5;
    const ohx = hx + overhang, ohy = hy + overhang;
    const xf = (lx, ly, lz) => [cx + lx*co - ly*si, cy + lx*si + ly*co, lz];
    const rc = hexToRgba(roofHex, alpha), gc = hexToRgba(gableHex, alpha);
    const ec = [0.08, 0.11, 0.16, 0.55 * alpha];
    const rUV = roofMat === MAT.STEEL_RIB ? STD.UV_STEEL_RIB : (roofMat === MAT.SHINGLE ? STD.UV_SHINGLE : 0.18);
    const gUV = gableMat === MAT.STEEL_RIB ? STD.UV_STEEL_RIB : (gableMat === MAT.LAP_WHITE ? STD.UV_LAP : (gableMat === MAT.PANEL_VERT ? STD.UV_T1_11 : 0.18));
    // True Constant-Pitch Roof Geometry: passes over wall line (±hy or ±hx) at eaveZ,
    // and projects outward by `overhang` at the exact same slope m = (ridgeZ - eaveZ) / halfSpan!
    if (ridgeAlongX) {
      const m = (ridgeZ - eaveZ) / Math.max(0.5, hy);
      const zDrip = eaveZ - m * overhang;
      if (showSlopes) {
        const slope = Math.hypot(ohy, ridgeZ - zDrip) * rUV, uL = (ohx * 2) * rUV;
        this.addQuadUV(xf(-ohx,-ohy,zDrip), xf(ohx,-ohy,zDrip), xf(ohx,0,ridgeZ), xf(-ohx,0,ridgeZ), [0,slope],[uL,slope],[uL,0],[0,0], roofMat, rc, ec);
        this.addQuadUV(xf(ohx,ohy,zDrip), xf(-ohx,ohy,zDrip), xf(-ohx,0,ridgeZ), xf(ohx,0,ridgeZ), [0,slope],[uL,slope],[uL,0],[0,0], roofMat, rc, ec);
        // 36.0" (3'-0") Standard Sheet-Metal Sidelap Seam Lines on Ribbed Steel Roofs
        if (roofMat === MAT.STEEL_RIB && alpha > 0.85) {
          const seamCol = [0.16, 0.20, 0.27, 0.34];
          for (let sx = -ohx + STD.STEEL_COV_W; sx < ohx - 0.1; sx += STD.STEEL_COV_W) {
            this.addCadLine(xf(sx, -ohy, zDrip + 0.01), xf(sx, 0, ridgeZ + 0.01), seamCol);
            this.addCadLine(xf(sx,  ohy, zDrip + 0.01), xf(sx, 0, ridgeZ + 0.01), seamCol);
          }
        }
        if (alpha > 0.9) this.addRotBoxWN(cw, cn, ohx*2, STD.RIDGE_CAP_LEG * 2, ridgeZ - IN(0.75), ridgeZ + IN(1.5), degCCW, roofHex, 1, 0.4, null, 2, MAT.FLAT);
      }
      this.addTri(xf(hx,-hy,eaveZ), xf(hx,hy,eaveZ), xf(hx,0,ridgeZ), gc, ec, gableMat, gUV);
      this.addTri(xf(-hx,hy,eaveZ), xf(-hx,-hy,eaveZ), xf(-hx,0,ridgeZ), gc, ec, gableMat, gUV);
    } else {
      const m = (ridgeZ - eaveZ) / Math.max(0.5, hx);
      const zDrip = eaveZ - m * overhang;
      if (showSlopes) {
        const slope = Math.hypot(ohx, ridgeZ - zDrip) * rUV, uL = (ohy * 2) * rUV;
        this.addQuadUV(xf(ohx,-ohy,zDrip), xf(ohx,ohy,zDrip), xf(0,ohy,ridgeZ), xf(0,-ohy,ridgeZ), [0,slope],[uL,slope],[uL,0],[0,0], roofMat, rc, ec);
        this.addQuadUV(xf(-ohx,ohy,zDrip), xf(-ohx,-ohy,zDrip), xf(0,-ohy,ridgeZ), xf(0,ohy,ridgeZ), [0,slope],[uL,slope],[uL,0],[0,0], roofMat, rc, ec);
        if (roofMat === MAT.STEEL_RIB && alpha > 0.85) {
          const seamCol = [0.16, 0.20, 0.27, 0.34];
          for (let sy = -ohy + STD.STEEL_COV_W; sy < ohy - 0.1; sy += STD.STEEL_COV_W) {
            this.addCadLine(xf( ohx, sy, zDrip + 0.01), xf(0, sy, ridgeZ + 0.01), seamCol);
            this.addCadLine(xf(-ohx, sy, zDrip + 0.01), xf(0, sy, ridgeZ + 0.01), seamCol);
          }
        }
        if (alpha > 0.9) this.addRotBoxWN(cw, cn, STD.RIDGE_CAP_LEG * 2, ohy*2, ridgeZ - IN(0.75), ridgeZ + IN(1.5), degCCW, roofHex, 1, 0.4, null, 2, MAT.FLAT);
      }
      this.addTri(xf(-hx,-hy,eaveZ), xf(hx,-hy,eaveZ), xf(0,-hy,ridgeZ), gc, ec, gableMat, gUV);
      this.addTri(xf(hx,hy,eaveZ), xf(-hx,hy,eaveZ), xf(0,hy,ridgeZ), gc, ec, gableMat, gUV);
    }
  }
  addGableRoofWN(w1, w2, n1, n2, eaveZ, ridgeZ, ridgeEW, roofHex, gableHex, alpha = 1.0, overhang = 1.0, roofMat = MAT.SHINGLE, gableMat = MAT.LAP_WHITE, showSlopes = true) {
    this.addRotGableRoofWN(0.5*(w1+w2), 0.5*(n1+n2), w2-w1, n2-n1, eaveZ, ridgeZ, ridgeEW, 0, roofHex, gableHex, alpha, overhang, roofMat, gableMat, showSlopes);
  }
  // Standards-Exact 3D Wood Fink Roof Truss Array:
  // Top chord is parallel to the constant-pitch roof plane and offset strictly by the
  // published physical stack-up (29-ga rib + 2×4 purlin + 1/2×2×6 chord on barns;
  // shingle + 1/2" OSB + 1/2×2×6 chord on IRC light-frame). Zero arbitrary offsets!
  addTrussArrayWN(cw, cn, lenX, lenY, eaveZ, ridgeZ, ridgeAlongX, degCCW, spacingFt, woodHex = "#d99b52", isPostFrame = false) {
    const rad = degCCW * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    const cx = -cw, cy = cn;
    const halfSpan = (ridgeAlongX ? lenY : lenX) * 0.5;
    const halfRun  = (ridgeAlongX ? lenX : lenY) * 0.5;
    const m = (ridgeZ - eaveZ) / Math.max(0.5, halfSpan);
    const cosT = 1.0 / Math.hypot(1.0, m);

    const aboveChord = isPostFrame ? ASM.BARN_ROOF_ABOVE_CHORD : ASM.IRC_ROOF_ABOVE_CHORD;
    const chordDepth = STD.LUM_2X6_W;
    const dzCenter   = (aboveChord + 0.5 * chordDepth) / cosT;
    const endInset   = isPostFrame
      ? (ASM.BARN_CLAD_GIRT + 0.5 * STD.LUM_2X6_T)
      : (STD.LAP_SIDING_PROJ + STD.OSB_WALL_7_16 + 0.5 * STD.LUM_2X4_W);
    const heelInset  = isPostFrame ? ASM.BARN_CLAD_GIRT : (STD.LAP_SIDING_PROJ + STD.OSB_WALL_7_16);

    const hRun  = Math.max(0.5, halfRun - endInset);
    const hSpan = Math.max(0.5, halfSpan - heelInset);
    const zR = ridgeZ - dzCenter;
    const zHeelTop = Math.max(eaveZ - chordDepth, zR - m * hSpan);
    const zBot = Math.min(zHeelTop, eaveZ - (isPostFrame ? 0.0 : STD.LUM_2X4_T * 0.5));
    const zMidTop = 0.5 * (zHeelTop + zR);

    const xf = (lx, ly, lz) => [cx + lx*co - ly*si, cy + lx*si + ly*co, lz];
    const tc = hexToRgba(woodHex, 0.95);
    const runSpan = hRun * 2.0;
    const count = Math.max(2, Math.round(runSpan / spacingFt));
    for (let i = 0; i <= count; i++) {
      const s = -hRun + (i / count) * runSpan;
      if (ridgeAlongX) {
        this.addLine(xf(s, -hSpan, zBot),     xf(s,  hSpan, zBot), tc);     // Bottom chord (B.O.T.)
        this.addLine(xf(s, -hSpan, zHeelTop), xf(s,  0,     zR),   tc);     // South 2×6 top chord
        this.addLine(xf(s,  hSpan, zHeelTop), xf(s,  0,     zR),   tc);     // North 2×6 top chord
        this.addLine(xf(s, -hSpan, zBot),     xf(s, -hSpan, zHeelTop), tc); // Heel seat
        this.addLine(xf(s,  hSpan, zBot),     xf(s,  hSpan, zHeelTop), tc); // Heel seat
        this.addLine(xf(s, -hSpan*0.5, zMidTop), xf(s, 0, zBot), tc);       // 2×4 Fink web
        this.addLine(xf(s,  hSpan*0.5, zMidTop), xf(s, 0, zBot), tc);       // 2×4 Fink web
        this.addLine(xf(s, -hSpan*0.5, zMidTop), xf(s, -hSpan*0.33, zBot), tc);
        this.addLine(xf(s,  hSpan*0.5, zMidTop), xf(s,  hSpan*0.33, zBot), tc);
        this.addLine(xf(s,  0, zBot),         xf(s,  0,     zR),   tc);     // King web
      } else {
        this.addLine(xf(-hSpan, s, zBot),     xf( hSpan, s, zBot), tc);
        this.addLine(xf(-hSpan, s, zHeelTop), xf( 0,     s, zR),   tc);
        this.addLine(xf( hSpan, s, zHeelTop), xf( 0,     s, zR),   tc);
        this.addLine(xf(-hSpan, s, zBot),     xf(-hSpan, s, zHeelTop), tc);
        this.addLine(xf( hSpan, s, zBot),     xf( hSpan, s, zHeelTop), tc);
        this.addLine(xf(-hSpan*0.5, s, zMidTop), xf(0, s, zBot), tc);
        this.addLine(xf( hSpan*0.5, s, zMidTop), xf(0, s, zBot), tc);
        this.addLine(xf(-hSpan*0.5, s, zMidTop), xf(-hSpan*0.33, s, zBot), tc);
        this.addLine(xf( hSpan*0.5, s, zMidTop), xf( hSpan*0.33, s, zBot), tc);
        this.addLine(xf( 0,     s, zBot),     xf( 0,     s, zR),   tc);
      }
    }
    if (ridgeAlongX) this.addLine(xf(-hRun, 0, zR), xf(hRun, 0, zR), tc);
    else this.addLine(xf(0, -hRun, zR), xf(0, hRun, zR), tc);
  }
  addCylinderWN(cw, cn, rBot, rTop, z1, z2, segs, hex, alpha = 1.0, matId = MAT.CORRUGATED, hitId = null, meta = null, prio = 7) {
    if (meta) {
      alpha = this.effPartAlpha(alpha, meta.partId, meta.cat, meta.relId, meta.parentId);
      if (!this.catalogOnly && alpha <= 0.002) return;
      const rM = Math.max(0.12, rBot, rTop);
      this.addPartOBB(meta, -cw, cn, 0.5*(z1+z2), 1, 0, 0, rM, 0, 1, 0, rM, 0, 0, 1, Math.max(0.12, 0.5*Math.abs(z2-z1)), prio);
      if (this.catalogOnly) return;
    } else if (hitId) {
      alpha = this.effItemAlpha(alpha, hitId);
      if (alpha <= 0.002) return;
    }
    if (this.catalogOnly) return;
    const cx = -cw, cy = cn, c = hexToRgba(hex, alpha);
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const b0 = [cx + rBot*c0, cy + rBot*s0, z1], b1 = [cx + rBot*c1, cy + rBot*s1, z1];
      const t1 = [cx + rTop*c1, cy + rTop*s1, z2], t0 = [cx + rTop*c0, cy + rTop*s0, z2];
      const u0 = (i / segs) * 4.0, u1 = ((i + 1) / segs) * 4.0, vH = Math.abs(z2 - z1) * 0.2;
      this.addQuadUV(b0, b1, t1, t0, [u0, vH], [u1, vH], [u1, 0], [u0, 0], matId, c, null);
      if (rTop > 0.05 && i % 2 === 0) this.addTri([cx, cy, z2], t0, t1, c, null, MAT.FLAT);
    }
    const rMax = Math.max(rBot, rTop);
    if (hitId) this._pushPick({ id: hitId, cx, cy, hx: rMax, hy: rMax, rad: 0, z0: Math.min(z1,z2), z1: Math.max(z1,z2), prio: 4 });
  }
  addHorizTankWN(cw, cn, lenEW, radius, centerZ, hex, hitId = "UTIL-LP", meta = null) {
    let al = 1.0;
    if (meta) {
      al = this.effPartAlpha(1.0, meta.partId, meta.cat, meta.relId, meta.parentId);
      if (!this.catalogOnly && al <= 0.002) return;
      this.addPartOBB(meta, -cw, cn, centerZ, 1, 0, 0, lenEW*0.5 + radius*0.45, 0, 1, 0, radius + 0.15, 0, 0, 1, centerZ * 0.5 + radius * 0.6, 9);
      if (this.catalogOnly) return;
    } else if (hitId) {
      al = this.effItemAlpha(1.0, hitId);
      if (al <= 0.002) return;
    }
    const cx = -cw, cy = cn, hx = lenEW * 0.5, segs = 12;
    const c = hexToRgba(hex, al);
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      const y0 = cy + radius * Math.cos(a0), z0 = centerZ + radius * Math.sin(a0);
      const y1 = cy + radius * Math.cos(a1), z1 = centerZ + radius * Math.sin(a1);
      this.addQuad([cx - hx, y0, z0], [cx + hx, y0, z0], [cx + hx, y1, z1], [cx - hx, y1, z1], c, null, MAT.FLAT);
      this.addTri([cx + hx + radius*0.45, cy, centerZ], [cx + hx, y0, z0], [cx + hx, y1, z1], c, null, MAT.FLAT);
      this.addTri([cx - hx - radius*0.45, cy, centerZ], [cx - hx, y1, z1], [cx - hx, y0, z0], c, null, MAT.FLAT);
    }
    this.addBoxWN(cw - hx*0.65 - 0.4, cw - hx*0.65 + 0.4, cn - radius*0.7, cn + radius*0.7, 0.02, centerZ - radius*0.6, "#94a3b8", al, 0.4, meta ? null : hitId, 5, MAT.CONCRETE);
    this.addBoxWN(cw + hx*0.65 - 0.4, cw + hx*0.65 + 0.4, cn - radius*0.7, cn + radius*0.7, 0.02, centerZ - radius*0.6, "#94a3b8", al, 0.4, meta ? null : hitId, 5, MAT.CONCRETE);
    this.addCylinderWN(cw, cn, 0.65, 0.55, centerZ + radius * 0.85, centerZ + radius + 0.55, 8, "#dc2626", al, MAT.FLAT, meta ? null : hitId);
    if (hitId) this._pushPick({ id: hitId, cx, cy, hx: hx + radius, hy: radius + 0.3, rad: 0, z0: 0, z1: centerZ + radius + 0.6, prio: 5 });
  }
  addCatenaryWire(pA, pB, sagFt, rgba, segs = 10, meta = null) {
    let al = rgba[3];
    if (meta) {
      al = this.effPartAlpha(rgba[3], meta.partId, meta.cat, meta.relId, meta.parentId);
      if (!this.catalogOnly && al <= 0.002) return;
      const dx = pB[0]-pA[0], dy = pB[1]-pA[1], dz = pB[2]-pA[2], len = Math.hypot(dx,dy,dz) || 1;
      const ax = dx/len, ay = dy/len, az = dz/len;
      let tx = -ay, ty = ax, tz = 0, tl = Math.hypot(tx,ty) || 1; tx/=tl; ty/=tl;
      this.addPartOBB(meta, 0.5*(pA[0]+pB[0]), 0.5*(pA[1]+pB[1]), 0.5*(pA[2]+pB[2]) - sagFt*0.5, ax, ay, az, len*0.5, tx, ty, tz, 0.4, 0, 0, 1, sagFt*0.6 + 0.35, 6);
      if (this.catalogOnly) return;
    }
    const cWire = al === rgba[3] ? rgba : [rgba[0], rgba[1], rgba[2], al];
    let prev = pA;
    for (let i = 1; i <= segs; i++) {
      const t = i / segs, sag = 4.0 * sagFt * t * (1.0 - t);
      const cur = [pA[0] + (pB[0]-pA[0])*t, pA[1] + (pB[1]-pA[1])*t, pA[2] + (pB[2]-pA[2])*t - sag];
      this.addLine(prev, cur, cWire);
      prev = cur;
    }
  }
  addArchWallPart(meta, wA, nA, wB, nB, z0, z1, thick, hex, alpha = 1.0, openings = [], matId = MAT.FLAT, uvScale = 0.18, prio = 7) {
    const ea = meta ? this.effPartAlpha(alpha, meta.partId, meta.cat, meta.relId, meta.parentId) : alpha;
    if (!this.catalogOnly && ea <= 0.002) return;
    const xA = -wA, yA = nA, xB = -wB, yB = nB, dx = xB - xA, dy = yB - yA, L = Math.hypot(dx, dy);
    if (L >= 0.05 && meta) {
      const ux = dx / L, uy = dy / L;
      this.addPartOBB(meta, 0.5*(xA+xB), 0.5*(yA+yB), 0.5*(z0+z1), ux, uy, 0, L*0.5, -uy, ux, 0, Math.max(0.18, thick*0.5), 0, 0, 1, 0.5*Math.abs(z1-z0), prio);
    }
    if (!this.catalogOnly) this.addArchWall(wA, nA, wB, nB, z0, z1, thick, hex, ea, openings, matId, uvScale);
  }
  addRibbonPartWN(meta, ptsWN, halfWidth, z, hex, alpha = 0.95, matId = MAT.ASPHALT_GRAV, uvScale = 0.08, prio = 3) {
    const ea = meta ? this.effPartAlpha(alpha, meta.partId, meta.cat, meta.relId, meta.parentId) : alpha;
    if (!this.catalogOnly && ea <= 0.002) return;
    if (meta) {
      for (let i = 0; i < ptsWN.length - 1; i++) {
        const xA = -ptsWN[i][0], yA = ptsWN[i][1], xB = -ptsWN[i+1][0], yB = ptsWN[i+1][1];
        const dx = xB - xA, dy = yB - yA, len = Math.hypot(dx, dy);
        if (len < 0.1) continue;
        const ux = dx / len, uy = dy / len;
        this.addPartOBB(meta, 0.5*(xA+xB), 0.5*(yA+yB), z + 0.08, ux, uy, 0, len*0.5, -uy, ux, 0, halfWidth, 0, 0, 1, 0.25, prio);
      }
    }
    if (!this.catalogOnly) this.addRibbonWN(ptsWN, halfWidth, z, hex, ea, matId, uvScale);
  }
  addArchWall(wA, nA, wB, nB, z0, z1, thick, hex, alpha = 1.0, openings = [], matId = MAT.FLAT, uvScale = 0.18) {
    const xA = -wA, yA = nA, xB = -wB, yB = nB;
    const dx = xB - xA, dy = yB - yA, L = Math.hypot(dx, dy);
    if (L < 0.05) return;
    const ux = dx / L, uy = dy / L;
    const nx = -uy * (thick * 0.5), ny = ux * (thick * 0.5);

    const pts = new Set([0, L]);
    openings.forEach(o => { pts.add(Math.max(0, Math.min(L, o.s0))); pts.add(Math.max(0, Math.min(L, o.s1))); });
    const sorted = Array.from(pts).sort((a, b) => a - b);
    const col = hexToRgba(hex, alpha);
    const ecol = [0.1, 0.14, 0.2, 0.45 * alpha];

    const emitSegBox = (sa, sb, za, zb, c, ec, mId) => {
      if (sb - sa < 0.02 || zb - za < 0.02) return;
      const ax = xA + ux * sa, ay = yA + uy * sa, bx = xA + ux * sb, by = yA + uy * sb;
      const p0 = [ax - nx, ay - ny, za], p1 = [bx - nx, by - ny, za], p2 = [bx + nx, by + ny, za], p3 = [ax + nx, ay + ny, za];
      const q0 = [ax - nx, ay - ny, zb], q1 = [bx - nx, by - ny, zb], q2 = [bx + nx, by + ny, zb], q3 = [ax + nx, ay + ny, zb];
      const u0 = sa * uvScale, u1 = sb * uvScale, v0 = (z1 - zb) * uvScale, v1 = (z1 - za) * uvScale;
      this.addQuad(q0, q1, q2, q3, c, ec, MAT.FLAT);
      this.addQuadUV(p0, p1, q1, q0, [u0,v1],[u1,v1],[u1,v0],[u0,v0], mId, c, ec);
      this.addQuadUV(p2, p3, q3, q2, [u0,v1],[u1,v1],[u1,v0],[u0,v0], mId, c, ec);
      this.addQuad(p1, p2, q2, q1, c, ec, MAT.FLAT);
      this.addQuad(p3, p0, q0, q3, c, ec, MAT.FLAT);
    };

    for (let i = 0; i < sorted.length - 1; i++) {
      const sa = sorted[i], sb = sorted[i + 1], mid = 0.5 * (sa + sb);
      const op = openings.find(o => mid > o.s0 && mid < o.s1);
      if (!op) {
        emitSegBox(sa, sb, z0, z1, col, ecol, matId);
      } else {
        if (op.zBot > z0) {
          emitSegBox(sa, sb, z0, op.zBot, col, ecol, matId);
          if (op.sill) {
            const ax = xA + ux * sa, ay = yA + uy * sa, bx = xA + ux * sb, by = yA + uy * sb;
            const snx = nx * 1.45, sny = ny * 1.45;
            this.addQuad([ax-snx,ay-sny,op.zBot+0.14],[bx-snx,by-sny,op.zBot+0.14],[bx+snx,by+sny,op.zBot+0.14],[ax+snx,ay+sny,op.zBot+0.14], hexToRgba("#ffffff", alpha), ecol, MAT.FLAT);
          }
        }
        if (op.zTop < z1) emitSegBox(sa, sb, op.zTop, z1, col, ecol, matId);
        if (op.glass) {
          emitSegBox(sa, sb, op.zBot, op.zTop, [0.58, 0.84, 0.98, 0.30 * alpha], null, MAT.FLAT);
          const sm = 0.5 * (sa + sb), zm = 0.5 * (op.zBot + op.zTop);
          const mx = xA + ux * sm, my = yA + uy * sm;
          this.addLine([mx, my, op.zBot], [mx, my, op.zTop], [0.96, 0.98, 1.0, 0.88 * alpha]);
          this.addLine([xA + ux*sa, yA + uy*sa, zm], [xA + ux*sb, yA + uy*sb, zm], [0.96, 0.98, 1.0, 0.88 * alpha]);
        } else if (op.doorHex) {
          const ax = xA + ux * sa, ay = yA + uy * sa, bx = xA + ux * sb, by = yA + uy * sb;
          const dc = hexToRgba(op.doorHex, alpha);
          this.addQuad([ax, ay, op.zBot], [bx, by, op.zBot], [bx, by, op.zTop], [ax, ay, op.zTop], dc, ecol, MAT.FLAT);
          this.addQuad([bx, by, op.zBot], [ax, ay, op.zBot], [ax, ay, op.zTop], [bx, by, op.zTop], dc, ecol, MAT.FLAT);
        }
      }
    }
  }
  addPipePath(ptsWNZ, radius, hex, hitId = null, meta = null) {
    let al = 0.96;
    if (meta) {
      al = this.effPartAlpha(0.96, meta.partId, meta.cat, meta.relId, meta.parentId);
      if (!this.catalogOnly && al <= 0.002) return;
    } else if (hitId) {
      al = this.effItemAlpha(0.96, hitId);
      if (al <= 0.002) return;
    }
    const c = hexToRgba(hex, al);
    for (let i = 0; i < ptsWNZ.length - 1; i++) {
      const [wA,nA,zA] = ptsWNZ[i], [wB,nB,zB] = ptsWNZ[i+1];
      const xA = -wA, yA = nA, xB = -wB, yB = nB;
      const dx = xB-xA, dy = yB-yA, dz = zB-zA, len = Math.hypot(dx, dy, dz);
      if (len < 0.05) continue;
      if (meta) {
        const ax = dx/len, ay = dy/len, az = dz/len;
        let tx = -ay, ty = ax, tz = 0, tl = Math.hypot(tx,ty);
        if (tl < 1e-4) { tx = 1; ty = 0; tl = 1; } else { tx/=tl; ty/=tl; }
        const bx = ay*tz - az*ty, by = az*tx - ax*tz, bz = ax*ty - ay*tx;
        this.addPartOBB(meta, 0.5*(xA+xB), 0.5*(yA+yB), 0.5*(zA+zB), ax, ay, az, len*0.5, tx, ty, tz, Math.max(0.35, radius*1.8), bx, by, bz, Math.max(0.35, radius*1.8), 6);
      }
      if (this.catalogOnly) continue;
      this.addCadLine([xA,yA,zA], [xB,yB,zB], c);
      if (Math.abs(dz) > Math.hypot(dx, dy)) {
        this.addBoxWN(wA-radius, wA+radius, nA-radius, nA+radius, Math.min(zA,zB), Math.max(zA,zB), hex, al, 0.3, meta ? null : hitId, 4, MAT.FLAT);
      } else {
        const px = (-dy / (Math.hypot(dx,dy)||1)) * radius, py = (dx / (Math.hypot(dx,dy)||1)) * radius;
        this.addQuad([xA-px,yA-py,zA+radius],[xB-px,yB-py,zB+radius],[xB+px,yB+py,zB+radius],[xA+px,yA+py,zA+radius], c, null, MAT.FLAT);
        if (hitId) this._pushPick({ id: hitId, cx: 0.5*(xA+xB), cy: 0.5*(yA+yB), hx: 0.5*Math.abs(xB-xA)+1.5, hy: 0.5*Math.abs(yB-yA)+1.5, rad: 0, z0: Math.min(zA,zB)-1, z1: Math.max(zA,zB)+1, prio: 3 });
      }
    }
  }
  addFenceRunWN(wA, nA, wB, nB, gateSpec = false, zFn = null, fenceMeta = null, gateMeta = null) {
    const xA = -wA, yA = nA, xB = -wB, yB = nB, L = Math.hypot(xB - xA, yB - yA);
    if (L < 2) return;
    const zAt = (w, n) => zFn ? zFn(w, n) : 0.0;
    const hasGate = gateSpec !== false && gateSpec !== null && L >= 18.0;
    const tGate = typeof gateSpec === "number" ? gateSpec : 0.5;
    const gHalf = Math.min(6.0 / L, 0.28);
    const g0 = Math.max(0.08, tGate - gHalf), g1 = Math.min(0.92, tGate + gHalf);
    const ux = (xB - xA) / L, uy = (yB - yA) / L;

    const fAl = fenceMeta ? this.effPartAlpha(0.96, fenceMeta.partId, fenceMeta.cat, fenceMeta.relId, fenceMeta.parentId) : 0.96;
    const gAl = (hasGate && gateMeta) ? this.effPartAlpha(0.94, gateMeta.partId, gateMeta.cat, gateMeta.relId, gateMeta.parentId) : fAl;

    if (fenceMeta && (this.catalogOnly || fAl > 0.002)) {
      const zMid = zAt(0.5*(wA+wB), 0.5*(nA+nB));
      this.addPartOBB(fenceMeta, 0.5*(xA+xB), 0.5*(yA+yB), zMid + 2.2, ux, uy, 0, L*0.5, -uy, ux, 0, 0.55, 0, 0, 1, 2.35, 6);
    }
    if (hasGate && gateMeta && (this.catalogOnly || gAl > 0.002)) {
      const wg0 = wA + (wB - wA)*g0, ng0 = nA + (nB - nA)*g0;
      const wg1 = wA + (wB - wA)*g1, ng1 = nA + (nB - nA)*g1;
      const gmW = 0.5*(wg0 + wg1), gmN = 0.5*(ng0 + ng1), zgM = zAt(gmW, gmN);
      this.addPartOBB(gateMeta, -gmW, gmN, zgM + 2.25, ux, uy, 0, 0.5*(g1-g0)*L, -uy, ux, 0, 0.65, 0, 0, 1, 1.65, 8);
    }
    if (this.catalogOnly || (fAl <= 0.002 && (!hasGate || gAl <= 0.002))) return;

    const steps = Math.max(2, Math.round(L / 16.0));
    const postTs = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      if (hasGate && t > g0 - 0.02 && t < g1 + 0.02) continue;
      postTs.push(t);
    }
    if (hasGate) postTs.push(g0, g1);
    postTs.sort((a, b) => a - b);

    if (fAl > 0.002) {
      for (let k = 0; k < postTs.length; k++) {
        const t = postTs[k], w = wA + (wB - wA) * t, n = nA + (nB - nA) * t, z0 = zAt(w, n);
        const isGatePost = hasGate && (Math.abs(t - g0) < 1e-4 || Math.abs(t - g1) < 1e-4);
        const isEndBrace = (k === 0 || k === postTs.length - 1 || (L > 30 && (k === 1 || k === postTs.length - 2)));
        const hw = (isGatePost || k === 0 || k === postTs.length - 1) ? 0.28 : (isEndBrace ? 0.24 : 0.18);
        const hex = (isGatePost || isEndBrace) ? "#78350f" : "#57534e";
        this.addBoxWN(w - hw, w + hw, n - hw, n + hw, z0 - 0.15, z0 + 4.45, hex, fAl, 0, null, 1, MAT.WOOD_RED);
      }
      if (L > 30 && postTs.length >= 4) {
        [[postTs[0], postTs[1]], [postTs[postTs.length - 2], postTs[postTs.length - 1]]].forEach(([ta, tb]) => {
          if (Math.abs(tb - ta) * L > 22) return;
          const wa = wA + (wB - wA)*ta, na = nA + (nB - nA)*ta, za = zAt(wa, na);
          const wb = wA + (wB - wA)*tb, nb = nA + (nB - nA)*tb, zb = zAt(wb, nb);
          this.addLine([-wa, na, za + 3.65], [-wb, nb, zb + 3.65], [0.52, 0.28, 0.10, 0.95 * fAl]);
          this.addLine([-wa, na, za + 3.60], [-wb, nb, zb + 0.65], [0.78, 0.82, 0.88, 0.72 * fAl]);
        });
      }
    }
    const emitWireSpan = (tStart, tEnd) => {
      if (fAl <= 0.002) return;
      const segs = Math.max(1, Math.round((tEnd - tStart) * L / 24.0));
      for (let s = 0; s < segs; s++) {
        const ta = tStart + (tEnd - tStart) * (s / segs), tb = tStart + (tEnd - tStart) * ((s + 1) / segs);
        const wa = wA + (wB - wA)*ta, na = nA + (nB - nA)*ta, za = zAt(wa, na);
        const wb = wA + (wB - wA)*tb, nb = nA + (nB - nA)*tb, zb = zAt(wb, nb);
        [0.9, 1.8, 2.7, 3.5].forEach(fz => this.addLine([-wa, na, za + fz], [-wb, nb, zb + fz], [0.76, 0.81, 0.87, 0.52 * fAl]));
        this.addLine([-wa, na, za + 4.18], [-wb, nb, zb + 4.18], [0.98, 0.76, 0.15, 0.84 * fAl]);
      }
    };
    if (hasGate) {
      if (g0 > 0.01) emitWireSpan(0, g0);
      if (g1 < 0.99) emitWireSpan(g1, 1);
      if (gAl > 0.002) {
        const wg0 = wA + (wB - wA)*g0, ng0 = nA + (nB - nA)*g0, zg0 = zAt(wg0, ng0);
        const wg1 = wA + (wB - wA)*g1, ng1 = nA + (nB - nA)*g1, zg1 = zAt(wg1, ng1);
        const gmW = 0.5*(wg0 + wg1), gmN = 0.5*(ng0 + ng1), zgM = 0.5*(zg0 + zg1);
        const gateCol = [0.86, 0.90, 0.95, 0.94 * gAl];
        [0.85, 1.55, 2.25, 2.95, 3.65].forEach(gz => this.addLine([-wg0, ng0, zg0 + gz], [-wg1, ng1, zg1 + gz], gateCol));
        this.addLine([-wg0, ng0, zg0 + 0.85], [-wg0, ng0, zg0 + 3.65], gateCol);
        this.addLine([-wg1, ng1, zg1 + 0.85], [-wg1, ng1, zg1 + 3.65], gateCol);
        this.addLine([-gmW, gmN, zgM + 0.85], [-gmW, gmN, zgM + 3.65], gateCol);
        this.addLine([-wg0, ng0, zg0 + 3.65], [-gmW, gmN, zgM + 0.85], gateCol);
      }
    } else {
      emitWireSpan(0, 1);
    }
  }
  addMatureRedPineWN(w, n, zBase, height, crownR, rotRad, hexLo, hexMid, hexTop, alpha = 1.0, meta = null) {
    if (meta) {
      alpha = this.effPartAlpha(alpha, meta.partId, meta.cat, meta.relId, meta.parentId);
      if (!this.catalogOnly && alpha <= 0.02) return;
      this.addPartOBB(meta, -w, n, zBase + height * 0.52, 1, 0, 0, crownR * 0.72, 0, 1, 0, crownR * 0.72, 0, 0, 1, height * 0.50, 4);
      if (this.catalogOnly) return;
    }
    if (alpha <= 0.02) return;
    const cx = -w, cy = n;
    const zTrunkTop = zBase + height * 0.58;
    const zC0 = zBase + height * 0.46;
    const zC1 = zBase + height * 0.68;
    const zC2 = zBase + height * 0.87;
    const zC3 = zBase + height;
    const r0 = crownR * 0.52, r1 = crownR * 0.98, r2 = crownR * 0.72;
    const cBark = hexToRgba("#78472a", alpha);
    const cUnder = hexToRgba("#102912", alpha);
    const cLo = hexToRgba(hexLo, alpha);
    const cMid = hexToRgba(hexMid, alpha);
    const cTop = hexToRgba(hexTop, alpha);

    // 1. Tall self-pruned straight Pinus resinosa reddish-bark trunk (5-sided)
    for (let i = 0; i < 5; i++) {
      const a0 = rotRad + (i / 5) * Math.PI * 2, a1 = rotRad + ((i + 1) / 5) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      this.addQuadUV(
        [cx + 0.72*c0, cy + 0.72*s0, zBase], [cx + 0.72*c1, cy + 0.72*s1, zBase],
        [cx + 0.46*c1, cy + 0.46*s1, zTrunkTop], [cx + 0.46*c0, cy + 0.46*s0, zTrunkTop],
        [i * 0.8, 6.0], [(i + 1) * 0.8, 6.0], [(i + 1) * 0.8, 0], [i * 0.8, 0], MAT.WOOD_RED, cBark, null
      );
    }
    // 2. Full 3-tier interlocking mature rounded Red Pine crown (7-sided, closed bottom & closed dome apex)
    const segs = 7;
    const apex = [cx, cy, zC3], underCtr = [cx, cy, zC0 + 0.6];
    for (let i = 0; i < segs; i++) {
      const a0 = rotRad + (i / segs) * Math.PI * 2, a1 = rotRad + ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const p0a = [cx + r0*c0, cy + r0*s0, zC0], p0b = [cx + r0*c1, cy + r0*s1, zC0];
      const p1a = [cx + r1*c0, cy + r1*s0, zC1], p1b = [cx + r1*c1, cy + r1*s1, zC1];
      const p2a = [cx + r2*c0, cy + r2*s0, zC2], p2b = [cx + r2*c1, cy + r2*s1, zC2];
      const u0 = i * 0.6, u1 = (i + 1) * 0.6;
      this.addTri(underCtr, p0b, p0a, cUnder, null, MAT.CARPET);
      this.addQuadUV(p0a, p0b, p1b, p1a, [u0, 2.2], [u1, 2.2], [u1, 0], [u0, 0], MAT.CARPET, cLo, null);
      this.addQuadUV(p1a, p1b, p2b, p2a, [u0, 2.0], [u1, 2.0], [u1, 0], [u0, 0], MAT.CARPET, cMid, null);
      this.addTri(p2a, p2b, apex, cTop, null, MAT.CARPET);
    }
  }
  addTreeWN(w, n, height, kind, alpha = 1.0, zBase = 0.0, meta = null) {
    if (kind === "pine") {
      this.addMatureRedPineWN(w, n, zBase, height, height * 0.175, (w * 0.37 + n * 0.19) % 6.28, "#163d1a", "#1e4d22", "#245828", alpha, meta);
    } else {
      if (meta) {
        alpha = this.effPartAlpha(alpha, meta.partId, meta.cat, meta.relId, meta.parentId);
        if (!this.catalogOnly && alpha <= 0.02) return;
        this.addPartOBB(meta, -w, n, zBase + height * 0.50, 1, 0, 0, height * 0.24, 0, 1, 0, height * 0.24, 0, 0, 1, height * 0.50, 4);
        if (this.catalogOnly) return;
      }
      if (alpha <= 0.02) return;
      const cx = -w, cy = n;
      this.addCylinderWN(w, n, 0.95, 0.55, zBase, zBase + height * 0.38, 6, "#5c4033", alpha, MAT.WOOD_RED);
      this.addCylinderWN(w, n, height * 0.28, height * 0.24, zBase + height * 0.30, zBase + height * 0.72, 8, "#2d5a27", alpha, MAT.CARPET);
      const z2 = zBase + height * 0.68, z3 = zBase + height, rB = height * 0.24, cT = hexToRgba("#3a6b33", alpha);
      for (let i = 0; i < 8; i++) {
        const a0 = (i / 8) * Math.PI * 2, a1 = ((i + 1) / 8) * Math.PI * 2;
        const b0 = [cx + rB*Math.cos(a0), cy + rB*Math.sin(a0), z2], b1 = [cx + rB*Math.cos(a1), cy + rB*Math.sin(a1), z2];
        this.addTri(b0, b1, [cx, cy, z3], cT, null, MAT.CARPET);
      }
    }
  }
}
