/* ==========================================================================
   BENZOPOLY — content pack
   An unofficial, unaffiliated parody. Mercedes-Benz and Monopoly belong to
   their owners. This file is just a showroom, some engine parts, and a very
   long service history.

   THEME
   -----
   The board is the inside of a Mercedes dealer. The properties are the engine
   parts on the shelves and in the bays. The pieces are 2000–2016 Mercedes
   models. "Chance" is MECHANIC'S SPECIAL. "Community Chest" is MB ISSUES.
   ========================================================================== */
window.BENZ = (function () {
  'use strict';

  /* Classic Monopoly money, so the printed board and the web game share a
     single, balanced economy. */
  const START_CASH = 1500;
  const GO_CASH = 200;
  const JAIL_FINE = 50;
  const JAIL_INDEX = 10;
  const FREE_INDEX = 20;

  const PLAYER_COLORS = ['#d9dee8', '#ff5a5f', '#4cc9f0', '#ffd166'];
  const PLAYER_COLOR_NAMES = ['Iridium Silver', 'Jupiter Red', 'Brilliant Blue', 'Designo Gold'];

  /* ------------------------------------------------------------------ */
  /*  Tokens: real models, 2000–2016. Shape drives the little SVG car.   */
  /* ------------------------------------------------------------------ */
  const TOKENS = [
    {
      id: 'w203', year: 2001, name: 'C-Class', chassis: 'W203', shape: 'sedan',
      blurb: 'The gateway drug.',
      good: 'RWD balance and Kompressor punch',
      bad: 'Early rust and the M272 balance-shaft lottery'
    },
    {
      id: 'w211', year: 2003, name: 'E55 AMG', chassis: 'W211', shape: 'sedan',
      blurb: 'A supercharged bank manager.',
      good: '476 hp, SBC brakes, Distronic',
      bad: 'SBC pump, AirMATIC, radiator/transmission soup'
    },
    {
      id: 'r171', year: 2004, name: 'SLK', chassis: 'R171', shape: 'roadster',
      blurb: 'Hardtop, short wheelbase, big attitude.',
      good: 'Folding hardtop and compact size',
      bad: 'Roof hydraulics, electrics, M272 wear'
    },
    {
      id: 'c199', year: 2005, name: 'SLR McLaren', chassis: 'C199', shape: 'gullwing',
      blurb: 'A supercar with a 200 mph argument.',
      good: 'Supercharged V8 and a carbon body',
      bad: 'Carbon brakes and specialist-only doors'
    },
    {
      id: 'w251', year: 2006, name: 'R63 AMG', chassis: 'W251', shape: 'wagon',
      blurb: 'A six-seat minivan with a 6.2L V8. Nobody asked.',
      good: '503 hp and room for the whole team',
      bad: 'Thirst, weight, and a face only a fleet buyer loves'
    },
    {
      id: 'w221', year: 2006, name: 'S-Class', chassis: 'W221', shape: 'sedan',
      blurb: 'A limousine with a service history.',
      good: 'Night vision, ABC, rear-seat opulence',
      bad: 'ABC leaks and COMAND tantrums'
    },
    {
      id: 'w164', year: 2008, name: 'ML63 AMG', chassis: 'W164', shape: 'suv',
      blurb: 'School run, but make it 500 hp.',
      good: '4MATIC traction and seven seats',
      bad: 'Balance shaft, AirMATIC, transfer case'
    },
    {
      id: 'c197', year: 2010, name: 'SLS AMG', chassis: 'C197', shape: 'gullwing',
      blurb: 'The gullwing returns, with a bill.',
      good: 'M159 V8 and doors that stop traffic',
      bad: 'Carbon brakes and dry-sump service'
    },
    {
      id: 'w204', year: 2011, name: 'C63 AMG', chassis: 'W204', shape: 'sedan',
      blurb: 'Head bolts and a soundtrack.',
      good: '6.2L V8, rear drive, zero subtlety',
      bad: 'Head bolts, tires, and fuel stations on speed dial'
    },
    {
      id: 'w463', year: 2013, name: 'G63 AMG', chassis: 'W463', shape: 'box',
      blurb: 'A refrigerator with three lockers.',
      good: 'Immortal cool and real off-road hardware',
      bad: 'Rust, thirst, and jewellery-priced parts'
    },
    {
      id: 'c190', year: 2014, name: 'AMG GT', chassis: 'C190', shape: 'gt',
      blurb: 'Long hood, short temper.',
      good: 'Twin-turbo V8 and 911 anxiety',
      bad: 'Consumables, tight cabin, options on options'
    },
    {
      id: 'c117', year: 2015, name: 'CLA 45 AMG', chassis: 'C117', shape: 'sedan',
      blurb: 'The baby AMG with a big wing.',
      good: '375 hp from a 2.0 and all-wheel drive',
      bad: 'Harsh ride, cramped rear, DSG clunk'
    }
  ];

  /* ------------------------------------------------------------------ */
  /*  Colour groups — each one is an engine system.                      */
  /* ------------------------------------------------------------------ */
  const GROUPS = {
    filters:  { name: 'FILTERS & FLUIDS',      color: '#a9714b', text: '#ffe6d2' },
    ignition: { name: 'IGNITION & AIR',        color: '#7fd8ff', text: '#062a38' },
    cooling:  { name: 'COOLING SYSTEM',        color: '#ff6fa5', text: '#3a0418' },
    fuel:     { name: 'FUEL & INTAKE',         color: '#ff9a3c', text: '#3a1a00' },
    brakes:   { name: 'BRAKES & DRIVELINE',    color: '#ff4d4d', text: '#3a0000' },
    trans:    { name: 'TRANSMISSION',          color: '#ffe14d', text: '#332b00' },
    boost:    { name: 'FORCED INDUCTION',      color: '#4ade80', text: '#052e14' },
    amg:      { name: 'AMG POWERPLANTS',       color: '#6f8cff', text: '#050d3a' }
  };

  const NETWORK_RENT = [0, 25, 50, 100, 200];

  const prop = (group, name, short, part, price, house, rent, benefit, issue) => ({
    type: 'prop', group, name, short, part, price, house, rent, benefit, issue
  });

  /* ------------------------------------------------------------------ */
  /*  The board: 40 spaces, classic order, clockwise from DELIVERY DAY.  */
  /* ------------------------------------------------------------------ */
  const SPACES = [
    {
      type: 'go', name: 'DELIVERY DAY', short: 'DELIVERY DAY', icon: '🔑',
      text: 'Collect $200. The customer shakes your hand and drives away.'
    },
    prop('filters', 'Oil Filter', 'OIL FILTER', 'A 271 180 00 09', 60, 50,
      [2, 10, 30, 90, 160, 250],
      'Cheap, plentiful, and the first thing anyone learns to change.',
      'Cross-threaded by a previous owner with an impact gun.'),
    { type: 'card', deck: 'mbissues', name: 'MB ISSUES', short: 'MB ISSUES', icon: '⚠️' },
    prop('filters', 'Cabin Air Filter', 'CABIN FILTER', 'A 211 830 02 18', 60, 50,
      [4, 20, 60, 180, 320, 450],
      'The one job that makes the whole interior smell new.',
      'Full of leaves, pollen, and a family of spiders.'),
    { type: 'tax', name: 'DOCUMENTATION FEE', short: 'DOC FEE', icon: '📄', amount: 200 },
    { type: 'network', name: 'PARTS COUNTER', short: 'PARTS COUNTER', icon: '📦', price: 200 },
    prop('ignition', 'Spark Plug', 'SPARK PLUG', 'A 004 159 19 03', 100, 50,
      [6, 30, 90, 270, 400, 550],
      'Fresh plugs wake up an old M113 like a new engine.',
      'Seized in the head. The extraction kit costs more than the car.'),
    { type: 'card', deck: 'mechanic', name: "MECHANIC'S SPECIAL", short: 'MECHANIC', icon: '🔧' },
    prop('ignition', 'Ignition Coil', 'COIL PACK', 'A 000 150 27 80', 100, 50,
      [6, 30, 90, 270, 400, 550],
      'One coil per cylinder means one very specific misfire.',
      'Cylinder 7 misfire. It is always cylinder 7.'),
    prop('ignition', 'Mass Air Flow Sensor', 'MAF SENSOR', 'A 028 021 12 11', 120, 50,
      [8, 40, 100, 300, 450, 600],
      'Fixes the rough idle everyone blamed on the transmission.',
      'Contaminated by an oiled filter and a hopeful owner.'),
    {
      type: 'jail', name: 'SERVICE BAY', short: 'SERVICE BAY', icon: '🔧',
      text: 'Just visiting — unless the advisor found “additional items.”'
    },
    prop('cooling', 'Thermostat', 'THERMOSTAT', 'A 112 203 02 75', 140, 100,
      [10, 50, 150, 450, 625, 750],
      'Stuck open in summer, stuck shut in traffic.',
      'Overheats in traffic and reads cold on the highway.'),
    { type: 'utility', name: 'XENTRY DIAGNOSTIC', short: 'XENTRY', icon: '💻', price: 150 },
    prop('cooling', 'Water Pump', 'WATER PUMP', 'A 112 200 15 01', 140, 100,
      [10, 50, 150, 450, 625, 750],
      'A $90 part that costs $900 in labour to reach.',
      'Weeps from the shaft and takes the belt with it.'),
    prop('cooling', 'Radiator', 'RADIATOR', 'A 211 500 01 03', 160, 100,
      [12, 60, 180, 500, 700, 900],
      'Keeps the whole system honest on a hot day.',
      'Plastic end tanks crack at 120,000 miles, like clockwork.'),
    { type: 'network', name: 'SERVICE DRIVE-THROUGH', short: 'SERVICE LANE', icon: '🛻', price: 200 },
    prop('fuel', 'Fuel Injector', 'INJECTOR', 'A 113 078 01 49', 180, 100,
      [14, 70, 200, 550, 750, 950],
      'A matched set transforms throttle response.',
      'Leaks down overnight and floods the cylinder.'),
    { type: 'card', deck: 'mbissues', name: 'MB ISSUES', short: 'MB ISSUES', icon: '⚠️' },
    prop('fuel', 'Fuel Pump', 'FUEL PUMP', 'A 211 470 09 94', 180, 100,
      [14, 70, 200, 550, 750, 950],
      'Whines quietly, then one day simply stops.',
      'Strands you in a car park with a quarter tank showing.'),
    prop('fuel', 'Intake Manifold', 'INTAKE', 'A 272 140 07 01', 200, 100,
      [16, 80, 220, 600, 800, 1000],
      'The swirl-flap job that pays for a technician’s holiday.',
      'Swirl flaps ingest themselves. The engine eats the pieces.'),
    {
      type: 'free', name: 'CUSTOMER LOUNGE', short: 'LOUNGE', icon: '☕',
      text: 'Collect the Loaner Fund. The espresso is still lukewarm.'
    },
    prop('brakes', 'Brake Rotor', 'BRAKE ROTOR', 'A 000 421 24 12', 220, 150,
      [18, 90, 250, 700, 875, 1050],
      'Cross-drilled, two-piece, and genuinely worth it.',
      'Warped after one track day by a very confident owner.'),
    { type: 'card', deck: 'mechanic', name: "MECHANIC'S SPECIAL", short: 'MECHANIC', icon: '🔧' },
    prop('brakes', 'Brake Caliper', 'CALIPER', 'A 000 420 19 83', 220, 150,
      [18, 90, 250, 700, 875, 1050],
      'Six pistons of stopping power and a lovely noise.',
      'Seized slide pin. The wheel is now a brake-shaped space heater.'),
    prop('brakes', 'Flex Disc', 'FLEX DISC', 'A 000 411 04 15', 240, 150,
      [20, 100, 300, 750, 925, 1100],
      'The rubber doughnut that quietly holds the driveline together.',
      'Perishes, thumps on take-up, and fails at the worst moment.'),
    { type: 'network', name: 'NEW CAR SHOWROOM', short: 'SHOWROOM', icon: '🏢', price: 200 },
    prop('trans', 'Torque Converter', 'TORQUE CONV.', 'A 722 250 10 02', 260, 150,
      [22, 110, 330, 800, 975, 1150],
      'The magic that lets an automatic feel like it means it.',
      'Judders at low speed and sheds material into the fluid.'),
    prop('trans', 'Valve Body', 'VALVE BODY', 'A 722 270 09 26', 260, 150,
      [22, 110, 330, 800, 975, 1150],
      'A conductor plate and fresh solenoids fix 90% of “gearbox” complaints.',
      'The conductor plate fails and the car picks its own gears.'),
    { type: 'utility', name: 'SHOP AIR COMPRESSOR', short: 'SHOP AIR', icon: '🌀', price: 150 },
    prop('trans', '7G-Tronic Gearbox', '7G-TRONIC', 'A 722 900 27 00', 280, 150,
      [24, 120, 360, 850, 1025, 1200],
      'Seven ratios, one very smooth highway cruise.',
      'Hunts, flares, and eventually needs a rebuild worth more than the car.'),
    {
      type: 'gotojail', name: 'FLAGGED', short: 'FLAGGED', icon: '🚨',
      text: 'The advisor says it needs “a few things.” Go to the SERVICE BAY.'
    },
    prop('boost', 'Intercooler', 'INTERCOOLER', 'A 204 500 04 00', 300, 200,
      [26, 130, 390, 900, 1100, 1275],
      'Cold, dense air and a measurable gain on a hot day.',
      'Stone through the core. Boost escapes, power does not.'),
    prop('boost', 'Kompressor', 'KOMPRESSOR', 'A 271 090 01 80', 300, 200,
      [26, 130, 390, 900, 1100, 1275],
      'The supercharger whine that sold a generation of C-Class.',
      'Clutch in the pulley lets go and the whine becomes a rattle.'),
    { type: 'card', deck: 'mbissues', name: 'MB ISSUES', short: 'MB ISSUES', icon: '⚠️' },
    prop('boost', 'Turbocharger', 'TURBO', 'A 642 090 09 80', 320, 200,
      [28, 150, 450, 1000, 1200, 1400],
      'Two turbos, no lag, and torque everywhere.',
      'Wastegate rattle, oil seals, and a whistle you cannot unhear.'),
    { type: 'network', name: 'AMG PERFORMANCE CENTER', short: 'AMG CENTER', icon: '🏁', price: 200 },
    { type: 'card', deck: 'mechanic', name: "MECHANIC'S SPECIAL", short: 'MECHANIC', icon: '🔧' },
    prop('amg', 'M156 6.2L V8', 'M156 V8', 'A 156 010 01 00', 350, 200,
      [35, 175, 500, 1100, 1300, 1500],
      'One engine, one signature, 6.2 litres of naturally aspirated spite.',
      'Head bolts stretch, and the repair is an engine-out job.'),
    { type: 'tax', name: 'MARKET ADJUSTMENT', short: 'MARKUP', icon: '💸', amount: 100 },
    prop('amg', 'M275 Biturbo V12', 'M275 V12', 'A 275 010 00 00', 400, 200,
      [50, 200, 600, 1400, 1700, 2000],
      'Twelve cylinders, two turbos, and total silence at 150 mph.',
      'Coil packs, coolant pipes, and a parts bill in another currency.')
  ];

  /* ------------------------------------------------------------------ */
  /*  MECHANIC'S SPECIAL — the "Chance" deck. Tools, tricks, flat rate.  */
  /* ------------------------------------------------------------------ */
  const MECHANIC = [
    { title: 'PDI SIGNED OFF', tag: 'benefit',
      text: 'The customer takes delivery and the spiff is yours. Advance to DELIVERY DAY and collect $200.',
      effect: { type: 'move', to: 0 } },
    { title: 'FLEX DISC JOB', tag: 'benefit',
      text: 'A flex disc lands on your bench. Advance to FLEX DISC. Collect $200 if you pass DELIVERY DAY.',
      effect: { type: 'move', to: 24 } },
    { title: 'COOLANT LEAK TRIAGE', tag: 'benefit',
      text: 'The pink slip says “smells sweet.” Advance to THERMOSTAT. Collect $200 if you pass DELIVERY DAY.',
      effect: { type: 'move', to: 11 } },
    { title: 'GUIDED TEST', tag: 'issue',
      text: 'XENTRY wants a guided test. Advance to the nearest DIAGNOSTIC TERMINAL. If it is owned, roll the dice and pay the owner 10× the roll.',
      effect: { type: 'nearestUtility' } },
    { title: 'PARTS RUN', tag: 'issue',
      text: 'Somebody has to go. Advance to the nearest PARTS ZONE and pay double rent if it is owned.',
      effect: { type: 'nearestNetwork' } },
    { title: 'PARTS RUN, AGAIN', tag: 'issue',
      text: 'The counter gave you the wrong side. Advance to the nearest PARTS ZONE and pay double rent if it is owned.',
      effect: { type: 'nearestNetwork' } },
    { title: 'BEAT THE BOOK TIME', tag: 'benefit',
      text: 'Flat rate pays you the difference. Collect $50.',
      effect: { type: 'money', amount: 50 } },
    { title: 'MASTER KEY', tag: 'benefit',
      text: 'The shop foreman hands you his key card. Keep this and use it to get out of the SERVICE BAY.',
      effect: { type: 'getOut' } },
    { title: 'WRONG PART IN THE BOX', tag: 'issue',
      text: 'The label said left. It is right. Go back three bays.',
      effect: { type: 'moveBy', steps: -3 } },
    { title: 'NO SAFETY GLASSES', tag: 'issue',
      text: 'Corporate walkthrough, and you are the example. Go to the SERVICE BAY.',
      effect: { type: 'jail' } },
    { title: 'COMEBACK REPAIRS', tag: 'issue',
      text: 'Everything you touched came back. Pay $25 per OEM upgrade and $100 per AMG build.',
      effect: { type: 'repairs', perHouse: 25, perHotel: 100 } },
    { title: 'TEST DRIVE TICKET', tag: 'issue',
      text: 'The customer “just wanted to hear it.” So did the camera. Pay $15.',
      effect: { type: 'money', amount: -15 } },
    { title: 'SENT TO THE SHOWROOM', tag: 'benefit',
      text: 'You are sent to grab a brochure. Advance to NEW CAR SHOWROOM. Collect $200 if you pass DELIVERY DAY.',
      effect: { type: 'move', to: 25 } },
    { title: 'KEYS TO THE V12', tag: 'benefit',
      text: 'Somebody left the M275 running. Advance to M275 BITURBO V12.',
      effect: { type: 'move', to: 39 } },
    { title: 'ELECTED SHOP FOREMAN', tag: 'issue',
      text: 'Congratulations. Now you buy the coffee. Pay each player $50.',
      effect: { type: 'payEach', amount: 50 } },
    { title: 'TOOL TRUCK CREDIT', tag: 'benefit',
      text: 'The tool truck account matures. Collect $150.',
      effect: { type: 'money', amount: 150 } }
  ];

  /* ------------------------------------------------------------------ */
  /*  MB ISSUES — the "Community Chest" deck. The service history.       */
  /* ------------------------------------------------------------------ */
  const MBISSUES = [
    { title: 'GOODWILL CLAIM APPROVED', tag: 'benefit',
      text: 'Head office covers the whole ticket and hands you a fresh set of keys. Advance to DELIVERY DAY and collect $200.',
      effect: { type: 'move', to: 0 } },
    { title: 'BILLED TWICE, REFUNDED ONCE', tag: 'benefit',
      text: 'The parts department charged you for the same filter twice and made it right. Collect $200.',
      effect: { type: 'money', amount: 200 } },
    { title: 'SECOND OPINION', tag: 'issue',
      text: 'You paid an independent shop to tell you what the dealer already said. Pay $50.',
      effect: { type: 'money', amount: -50 } },
    { title: 'SOLD THE SPARE WHEELS', tag: 'benefit',
      text: 'Your spare set of 19-inch AMG wheels goes to a guy on the forum. Collect $50.',
      effect: { type: 'money', amount: 50 } },
    { title: "FOREMAN'S FAVOUR", tag: 'benefit',
      text: 'The shop foreman owes you one. Keep this MASTER KEY and use it to leave the SERVICE BAY.',
      effect: { type: 'getOut' } },
    { title: 'SAFETY RECALL', tag: 'issue',
      text: 'Your VIN is on the list and the car is not leaving the shop. Go to the SERVICE BAY.',
      effect: { type: 'jail' } },
    { title: 'EXTENDED WARRANTY PAYS', tag: 'benefit',
      text: 'The fine print actually covers the transfer case. Collect $100.',
      effect: { type: 'money', amount: 100 } },
    { title: 'DOC FEE REFUND', tag: 'benefit',
      text: 'You overpaid the documentation fee and they cut you a cheque. Collect $20.',
      effect: { type: 'money', amount: 20 } },
    { title: 'BIRTHDAY HAT', tag: 'benefit',
      text: 'It is your birthday and the parts counter passes a hat around. Collect $10 from every player.',
      effect: { type: 'collectEach', amount: 10 } },
    { title: 'CPO CERTIFICATION', tag: 'benefit',
      text: 'The car is certified and worth more than you paid. Collect $100.',
      effect: { type: 'money', amount: 100 } },
    { title: 'M272 BALANCE SHAFT', tag: 'issue',
      text: 'The V6 eats its balance shaft and the engine has to come out. Pay $100.',
      effect: { type: 'money', amount: -100 } },
    { title: 'SBC BRAKE UNIT', tag: 'issue',
      text: 'The brake-by-wire pump fails. Mercedes extended the warranty once. You are not that lucky. Pay $50.',
      effect: { type: 'money', amount: -50 } },
    { title: 'PHONE DIAGNOSIS', tag: 'benefit',
      text: 'You diagnose a fault over the phone in ninety seconds and the advisor splits the fee. Collect $25.',
      effect: { type: 'money', amount: 25 } },
    { title: 'AIRMATIC SAGGING', tag: 'issue',
      text: 'One corner sits on the tire overnight. Pay $40 per OEM upgrade and $115 per AMG build.',
      effect: { type: 'repairs', perHouse: 40, perHotel: 115 } },
    { title: 'CONCOURS, SECOND PLACE', tag: 'benefit',
      text: 'Beaten by a garage queen. The trophy is a mug. Collect $10.',
      effect: { type: 'money', amount: 10 } },
    { title: 'W123 BEQUEST', tag: 'benefit',
      text: 'Your grandfather’s diesel finally gave up and the estate pays out. Collect $100.',
      effect: { type: 'money', amount: 100 } }
  ];

  const RULES = [
    'BENZOPOLY is a Monopoly-style game set inside a Mercedes dealer. You buy engine parts, collect rent, and discover the service history.',
    'Everyone starts with $1,500. Roll two dice, move clockwise, and buy the part you land on. Passing DELIVERY DAY pays $200.',
    'Own every part in a colour group (an engine system) to double the base rent and unlock OEM upgrades. Four upgrades become one AMG build.',
    'PARTS ZONES (Parts Counter, Service Lane, Showroom, AMG Center) pay $25 / $50 / $100 / $200 depending on how many you own.',
    'XENTRY and SHOP AIR pay 4× the dice if you own one, or 10× if you own both.',
    'MECHANIC’S SPECIAL is the Chance deck: flat rate, master keys, parts runs and comebacks. MB ISSUES is the Community Chest deck: recalls, balance shafts, SBC pumps and the occasional honest diagnosis.',
    'Taxes and fees go into the Loaner Fund. Land on CUSTOMER LOUNGE to collect it.',
    'Doubles give another roll. Three doubles in one turn sends you to the SERVICE BAY.',
    'In the SERVICE BAY, pay the $50 diagnostic, use a MASTER KEY, or roll doubles. Three failed rolls and you pay anyway.',
    'No auctions and no trading. The dealer does not negotiate.',
    'If you cannot cover a bill, the game sells upgrades and puts parts on the shelf (mortgages them) automatically. If that fails, you are out.',
    'Last solvent player wins the lot.'
  ];

  return {
    START_CASH: START_CASH,
    GO_CASH: GO_CASH,
    JAIL_FINE: JAIL_FINE,
    JAIL_INDEX: JAIL_INDEX,
    FREE_INDEX: FREE_INDEX,
    PLAYER_COLORS: PLAYER_COLORS,
    PLAYER_COLOR_NAMES: PLAYER_COLOR_NAMES,
    TOKENS: TOKENS,
    GROUPS: GROUPS,
    NETWORK_RENT: NETWORK_RENT,
    SPACES: SPACES,
    MECHANIC: MECHANIC,
    MBISSUES: MBISSUES,
    RULES: RULES
  };
})();
