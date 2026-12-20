import { formatPlayerDialogue } from './playerProfile.ts';

export type BodyBuild = 'slim' | 'average' | 'broad' | 'petite' | 'tall';

export type HairStyle =
  | 'swept'
  | 'short'
  | 'long'
  | 'bun'
  | 'bald'
  | 'silver_sides'
  | 'long_elder';

export type TopStyle =
  | 'trench_hoodie'
  | 'jacket'
  | 'tee'
  | 'collared'
  | 'suit_tie'
  | 'jersey'
  | 'sundress'
  | 'blouse'
  | 'tank';

export type BottomStyle = 'pants' | 'shorts' | 'skirt' | 'joggers';

export type ShoeStyle = 'boots' | 'sneakers' | 'dress' | 'sandals' | 'flats';

export type GreetingAnim = 'wave' | 'nod' | 'gesture';

export interface CharacterAppearance {
  build: BodyBuild;
  heightScale: number;
  skin: number;
  hair: number;
  hairStyle: HairStyle;
  topColor: number;
  topStyle: TopStyle;
  innerColor: number;
  bottomColor: number;
  bottomStyle: BottomStyle;
  shoeColor: number;
  shoeStyle: ShoeStyle;
  accentColor: number;
  glasses?: boolean;
  beard?: boolean;
  fingerlessGloves?: boolean;
  jerseyNumber?: string;
}

export type CharacterGender = 'male' | 'female';

export interface CharacterArchetype {
  id: string;
  name: string;
  role: string;
  gender: CharacterGender;
  mass: number;
  appearance: CharacterAppearance;
  greetingAnim: GreetingAnim;
  voicePitch: number;
  voiceRate: number;
  voiceSeed: number;
  lines: string[];
  bumpLines: string[];
}

export interface DialogueHudState {
  speakerName: string;
  speakerRole: string;
  text: string;
  accentHex: string;
  kind: 'talk' | 'bump';
  canAdvance: boolean;
  distanceMeters?: number;
  volumeRatio?: number;
}

// Protagonist modeled directly after the user's reference screenshot:
// Beige open trench coat, charcoal hoodie underneath, dark glasses, swept hair,
// fingerless gloves, dark cargo pants with silver chain, and brown lace-up combat boots.
export const HERO_CHARACTER: CharacterArchetype = {
  id: 'hero_aarav',
  name: 'Aarav',
  role: 'Protagonist',
  gender: 'male',
  mass: 1.12,
  greetingAnim: 'nod',
  voicePitch: 0.96,
  voiceRate: 1.0,
  voiceSeed: 0,
  lines: ['Ready to roll through Patna.', 'Nice view of the Ganga today.'],
  bumpLines: ['Excuse me!'],
  appearance: {
    build: 'average',
    heightScale: 1.02,
    skin: 0xe3b89c,
    hair: 0x1a1d22,
    hairStyle: 'swept',
    topColor: 0xc2b090, // Open beige/khaki trench coat
    topStyle: 'trench_hoodie',
    innerColor: 0x363b42, // Charcoal hoodie & tee
    bottomColor: 0x1d2026, // Slim dark cargo pants
    bottomStyle: 'pants',
    shoeColor: 0x3d2a20, // Dark brown combat boots
    shoeStyle: 'boots',
    accentColor: 0xbec5d0, // Silver chain / coat trim
    glasses: true,
    fingerlessGloves: true,
  },
};

// All 21 diverse street NPC archetypes inspired by the user's cast lineup (fully clothed & realistic)
export const CROWD_CHARACTERS: CharacterArchetype[] = [
  {
    id: 'kabir_denim',
    name: 'Kabir',
    role: 'Dock Mechanic',
    gender: 'male',
    mass: 1.18,
    greetingAnim: 'nod',
    voicePitch: 0.74,
    voiceRate: 0.93,
    voiceSeed: 1,
    lines: [
      'That gold Datsun 240K GT you brought? Pure classic.',
      'Engines love this evening breeze off JP Ganga Path.',
      'Mind the bridge expansion joints if you push past 90.',
    ],
    bumpLines: ['Easy there, brother!', 'Whoa, check your footing!'],
    appearance: {
      build: 'broad',
      heightScale: 1.02,
      skin: 0xd09e7e,
      hair: 0x4c3c30,
      hairStyle: 'short',
      topColor: 0x4d6b8a,
      topStyle: 'jacket',
      innerColor: 0x9aa2ab,
      bottomColor: 0x3f546d,
      bottomStyle: 'pants',
      shoeColor: 0x44423f,
      shoeStyle: 'boots',
      accentColor: 0xc2c8cf,
      beard: true,
    },
  },
  {
    id: 'mohan_casual',
    name: 'Mohan',
    role: 'Morning Walker',
    gender: 'male',
    mass: 1.0,
    greetingAnim: 'wave',
    voicePitch: 0.89,
    voiceRate: 0.86,
    voiceSeed: 2,
    lines: [
      'I walk the riverfront every morning before the traffic wakes up.',
      'You can see the snow peaks clearly from the plaza today!',
      'Keep your eyes open near the east bridge.',
    ],
    bumpLines: ['Oh! Careful, young man.', 'Mind the sidewalk, friend!'],
    appearance: {
      build: 'average',
      heightScale: 0.97,
      skin: 0xe3b89a,
      hair: 0xd7dbe0,
      hairStyle: 'short',
      topColor: 0xf1f3f5,
      topStyle: 'tee',
      innerColor: 0xf1f3f5,
      bottomColor: 0x616b80,
      bottomStyle: 'shorts',
      shoeColor: 0xecedef,
      shoeStyle: 'sneakers',
      accentColor: 0x9aa4b2,
    },
  },
  {
    id: 'prakash_elder',
    name: 'Prakash',
    role: 'Retired Teacher',
    gender: 'male',
    mass: 1.05,
    greetingAnim: 'nod',
    voicePitch: 0.68,
    voiceRate: 0.82,
    voiceSeed: 3,
    lines: [
      'Back when I taught here, there was only one road along the river.',
      'This promenade brought the whole city together.',
      'Good manners travel faster than a sports car.',
    ],
    bumpLines: ['Pardon me, slow down please.', 'Careful on the curb!'],
    appearance: {
      build: 'broad',
      heightScale: 0.98,
      skin: 0xd8aa8d,
      hair: 0xcbd0d6,
      hairStyle: 'bald',
      topColor: 0xefede8,
      topStyle: 'collared',
      innerColor: 0xffffff,
      bottomColor: 0x3b4049,
      bottomStyle: 'pants',
      shoeColor: 0x32302d,
      shoeStyle: 'flats',
      accentColor: 0xc2b8a8,
    },
  },
  {
    id: 'rohan_polo',
    name: 'Rohan',
    role: 'Harbor Inspector',
    gender: 'male',
    mass: 1.08,
    greetingAnim: 'wave',
    voicePitch: 0.8,
    voiceRate: 1.02,
    voiceSeed: 4,
    lines: [
      'Both bridges across the Ganga are clear for traffic today.',
      'Try driving over the south bank loop — gorgeous hills out there.',
      'Stop by the plaza fountain whenever you need a breather.',
    ],
    bumpLines: ['Hey, watch where you step!', 'Whoa — good thing I kept my balance.'],
    appearance: {
      build: 'average',
      heightScale: 1.03,
      skin: 0x6c4832,
      hair: 0x1a1718,
      hairStyle: 'short',
      topColor: 0x4f749c,
      topStyle: 'collared',
      innerColor: 0xdce4ee,
      bottomColor: 0x373c44,
      bottomStyle: 'pants',
      shoeColor: 0x4b3527,
      shoeStyle: 'dress',
      accentColor: 0x8ea9c6,
      beard: true,
    },
  },
  {
    id: 'vikram_burgundy',
    name: 'Vikram',
    role: 'Chai Stall Owner',
    gender: 'male',
    mass: 1.28,
    greetingAnim: 'gesture',
    voicePitch: 0.86,
    voiceRate: 1.06,
    voiceSeed: 5,
    lines: [
      'Best kulhad chai in Patna, right across from Patna Chai Co.!',
      'Tourists keep coming just to photograph those mountains.',
      'Don’t miss the red NO ENTRY walls past the highway!',
    ],
    bumpLines: ['Arey bhai, watch out!', 'Careful, you nearly spilled my tea!'],
    appearance: {
      build: 'broad',
      heightScale: 1.0,
      skin: 0xc48b66,
      hair: 0x1b1919,
      hairStyle: 'short',
      topColor: 0x842934,
      topStyle: 'tee',
      innerColor: 0x842934,
      bottomColor: 0x35496b,
      bottomStyle: 'pants',
      shoeColor: 0x99795b,
      shoeStyle: 'sneakers',
      accentColor: 0xd4a373,
    },
  },
  {
    id: 'verma_suit',
    name: 'R.K. Verma',
    role: 'Estate Broker',
    gender: 'male',
    mass: 1.22,
    greetingAnim: 'nod',
    voicePitch: 0.62,
    voiceRate: 0.89,
    voiceSeed: 6,
    lines: [
      'Every tower on JP Ganga Plaza doubled in value this year.',
      'Sharp coat, {PLAYER}. You look like someone who knows business.',
      'The view from the top floor spans right across to the foothills.',
    ],
    bumpLines: ['Watch the suit, please!', 'Excuse you — this blazer is custom.'],
    appearance: {
      build: 'broad',
      heightScale: 1.05,
      skin: 0xe6beaa,
      hair: 0xd6d9de,
      hairStyle: 'bald',
      topColor: 0x3a3e44,
      topStyle: 'suit_tie',
      innerColor: 0xf4f5f7,
      bottomColor: 0x2f333a,
      bottomStyle: 'pants',
      shoeColor: 0x1d1d21,
      shoeStyle: 'dress',
      accentColor: 0xc92a2a, // Signature red tie
    },
  },
  {
    id: 'dev_longhair',
    name: 'Dev',
    role: 'Street Musician',
    gender: 'male',
    mass: 0.98,
    greetingAnim: 'wave',
    voicePitch: 0.94,
    voiceRate: 0.95,
    voiceSeed: 7,
    lines: [
      'Heard the Sunset FM 104.5 track yet? Goes great with a sunset drive.',
      'People stop near the plaza just to catch the river echo.',
      'Take the west ring road if you want a peaceful cruise.',
    ],
    bumpLines: ['Easy, man, almost dropped my pick!', 'Whoa there, smooth moves.'],
    appearance: {
      build: 'slim',
      heightScale: 1.01,
      skin: 0xdab092,
      hair: 0x8d8983,
      hairStyle: 'long_elder',
      topColor: 0x3d4d61,
      topStyle: 'collared',
      innerColor: 0xbac2cb,
      bottomColor: 0x30363f,
      bottomStyle: 'pants',
      shoeColor: 0x5c3e2c,
      shoeStyle: 'boots',
      accentColor: 0xd4a373,
      beard: true,
    },
  },
  {
    id: 'arjun_jersey',
    name: 'Arjun',
    role: 'Street Baller',
    gender: 'male',
    mass: 1.08,
    greetingAnim: 'wave',
    voicePitch: 1.04,
    voiceRate: 1.12,
    voiceSeed: 8,
    lines: [
      'Yo! Catching a pickup game near Hotel Ganga later.',
      'Your trench coat and boots look straight out of a movie!',
      'Press Space while drifting that 240K GT — super clean.',
    ],
    bumpLines: ['Foul! Watch the lane, bro!', 'Yo, watch the kicks!'],
    appearance: {
      build: 'broad',
      heightScale: 1.03,
      skin: 0xdfb499,
      hair: 0x201d1b,
      hairStyle: 'short',
      topColor: 0x20273b, // Navy jersey
      topStyle: 'jersey',
      innerColor: 0x1b202f,
      bottomColor: 0x9f9174, // Khaki joggers
      bottomStyle: 'joggers',
      shoeColor: 0xf1f3f5,
      shoeStyle: 'sneakers',
      accentColor: 0xfacc15, // Gold #30 accent
      jerseyNumber: '30',
    },
  },
  {
    id: 'nikhil_olive',
    name: 'Nikhil',
    role: 'Tech Student',
    gender: 'male',
    mass: 0.94,
    greetingAnim: 'wave',
    voicePitch: 1.11,
    voiceRate: 1.09,
    voiceSeed: 9,
    lines: [
      'Mapping out the new south bank highway for my GPS project.',
      'The snow mountains look incredible against the afternoon sky.',
      'If you ever get lost, just follow the river north-south.',
    ],
    bumpLines: ['Oops, my bad!', 'Whoa, didn’t see you coming!'],
    appearance: {
      build: 'slim',
      heightScale: 1.0,
      skin: 0xdba988,
      hair: 0x1f1b1a,
      hairStyle: 'swept',
      topColor: 0x62634c,
      topStyle: 'tee',
      innerColor: 0x62634c,
      bottomColor: 0x385272,
      bottomStyle: 'pants',
      shoeColor: 0xe6e8eb,
      shoeStyle: 'sneakers',
      accentColor: 0xaab194,
    },
  },
  {
    id: 'suresh_green',
    name: 'Suresh',
    role: 'Archivist',
    gender: 'male',
    mass: 1.04,
    greetingAnim: 'nod',
    voicePitch: 0.77,
    voiceRate: 0.84,
    voiceSeed: 10,
    lines: [
      'The bridges link both shores faster than the old ferries ever did.',
      'A polite conversation brightens up a long walk.',
      'Do stay clear of the police patrols if you speed too much!',
    ],
    bumpLines: ['Excuse me, sir.', 'Slow down a touch, won’t you?'],
    appearance: {
      build: 'average',
      heightScale: 0.99,
      skin: 0xd9b095,
      hair: 0xc2c5cc,
      hairStyle: 'silver_sides',
      topColor: 0x2c563a,
      topStyle: 'collared',
      innerColor: 0x2c563a,
      bottomColor: 0x453528,
      bottomStyle: 'pants',
      shoeColor: 0x2a2420,
      shoeStyle: 'dress',
      accentColor: 0x688f73,
    },
  },
  {
    id: 'karan_runner',
    name: 'Karan',
    role: 'Riverfront Runner',
    gender: 'male',
    mass: 0.96,
    greetingAnim: 'wave',
    voicePitch: 1.0,
    voiceRate: 1.16,
    voiceSeed: 11,
    lines: [
      'Doing laps along the promenade and across the twin bridges!',
      'Stay hydrated — the afternoon sun gets warm out there.',
      'See you at the finish line by the south bank road!',
    ],
    bumpLines: ['Coming through — sorry!', 'Heads up, runner on your left!'],
    appearance: {
      build: 'slim',
      heightScale: 1.03,
      skin: 0xa77454,
      hair: 0x231d19,
      hairStyle: 'short',
      topColor: 0x273654,
      topStyle: 'tee',
      innerColor: 0x273654,
      bottomColor: 0x998e75,
      bottomStyle: 'shorts',
      shoeColor: 0x282b31,
      shoeStyle: 'sneakers',
      accentColor: 0x7dd3fc,
    },
  },
  {
    id: 'ananya_white',
    name: 'Ananya',
    role: 'Architect',
    gender: 'female',
    mass: 0.86,
    greetingAnim: 'wave',
    voicePitch: 1.32,
    voiceRate: 1.01,
    voiceSeed: 0,
    lines: [
      'I helped draft the promenade lighting right along the Ganga.',
      'Love how the Himalayan ridges frame the whole skyline!',
      'The Plaza reflecting pool is my favorite quiet spot.',
    ],
    bumpLines: ['Oh! Sorry about that.', 'Whoa, careful around the corner!'],
    appearance: {
      build: 'slim',
      heightScale: 0.96,
      skin: 0xe3b89a,
      hair: 0x26201c,
      hairStyle: 'bun',
      topColor: 0xf4f5f7,
      topStyle: 'blouse',
      innerColor: 0xf4f5f7,
      bottomColor: 0x3b587d,
      bottomStyle: 'pants',
      shoeColor: 0xf1f3f5,
      shoeStyle: 'sneakers',
      accentColor: 0x94a3b8,
    },
  },
  {
    id: 'sunita_coral',
    name: 'Sunita',
    role: 'Market Vendor',
    gender: 'female',
    mass: 0.92,
    greetingAnim: 'wave',
    voicePitch: 1.24,
    voiceRate: 1.08,
    voiceSeed: 1,
    lines: [
      'Fresh oranges and sugarcane juice down the next block!',
      'Everybody loves strolling out by the boardwalk today.',
      'Watch out for folks stepping off the crosswalk.',
    ],
    bumpLines: ['Oh goodness, watch out!', 'Careful now!'],
    appearance: {
      build: 'petite',
      heightScale: 0.92,
      skin: 0xc99672,
      hair: 0x262120,
      hairStyle: 'bun',
      topColor: 0xeb847f,
      topStyle: 'tee',
      innerColor: 0xeb847f,
      bottomColor: 0xcbd0d6,
      bottomStyle: 'shorts',
      shoeColor: 0xdcc4aa,
      shoeStyle: 'sandals',
      accentColor: 0xfde2e4,
    },
  },
  {
    id: 'meera_summer',
    name: 'Meera',
    role: 'Travel Blogger',
    gender: 'female',
    mass: 0.84,
    greetingAnim: 'wave',
    voicePitch: 1.42,
    voiceRate: 1.07,
    voiceSeed: 2,
    lines: [
      'Shooting a vlog about Patna’s new riverside skyline and bridges!',
      'Could you park the gold coupe by the plaza? It looks iconic.',
      'Wait till golden hour hits the mountain snow.',
    ],
    bumpLines: ['Oops! Almost dropped my camera.', 'Excuse me!'],
    appearance: {
      build: 'slim',
      heightScale: 0.95,
      skin: 0xd8a888,
      hair: 0x1b1716,
      hairStyle: 'long',
      topColor: 0xe67e6d, // Casual coral patterned summer top (fully clothed)
      topStyle: 'sundress',
      innerColor: 0xfce7d6,
      bottomColor: 0xc4b092,
      bottomStyle: 'shorts',
      shoeColor: 0xa68567,
      shoeStyle: 'sandals',
      accentColor: 0xf6c27f,
    },
  },
  {
    id: 'pooja_blonde',
    name: 'Pooja',
    role: 'Gallery Curator',
    gender: 'female',
    mass: 0.85,
    greetingAnim: 'nod',
    voicePitch: 1.18,
    voiceRate: 0.94,
    voiceSeed: 3,
    lines: [
      'Hosting an outdoor photography show near Ganga Heritage tonight.',
      'The contrast between the towers and green hills is unreal.',
      'Feel free to drop by anytime — free entry!',
    ],
    bumpLines: ['Oh! Sorry, didn’t see you.', 'Careful on the tiles!'],
    appearance: {
      build: 'slim',
      heightScale: 0.97,
      skin: 0xead0bc,
      hair: 0xc4a26a,
      hairStyle: 'long',
      topColor: 0x4b515c,
      topStyle: 'blouse',
      innerColor: 0x4b515c,
      bottomColor: 0x466287,
      bottomStyle: 'pants',
      shoeColor: 0xb18e73,
      shoeStyle: 'flats',
      accentColor: 0xd6d3d1,
    },
  },
  {
    id: 'kavita_olive',
    name: 'Kavita',
    role: 'City Planner',
    gender: 'female',
    mass: 0.88,
    greetingAnim: 'nod',
    voicePitch: 1.14,
    voiceRate: 0.99,
    voiceSeed: 4,
    lines: [
      'We widened the outer ring highways so traffic flows smoothly.',
      'Every NO ENTRY barrier at the foothills is newly repainted!',
      'Safe driving out there, {PLAYER}.',
    ],
    bumpLines: ['Whoa, pardon me!', 'Watch your step around the lights.'],
    appearance: {
      build: 'average',
      heightScale: 0.98,
      skin: 0xe3ba9d,
      hair: 0x8b7157,
      hairStyle: 'short',
      topColor: 0x526b48,
      topStyle: 'collared',
      innerColor: 0x526b48,
      bottomColor: 0x262930,
      bottomStyle: 'pants',
      shoeColor: 0xe6e8eb,
      shoeStyle: 'sneakers',
      accentColor: 0xa3b18a,
    },
  },
  {
    id: 'neha_slate',
    name: 'Neha',
    role: 'Reporter',
    gender: 'female',
    mass: 0.87,
    greetingAnim: 'gesture',
    voicePitch: 1.29,
    voiceRate: 1.13,
    voiceSeed: 5,
    lines: [
      'Covering the story on the new twin bridges across the Ganga!',
      'Word travels fast on JP Ganga Path — everyone knows your ride.',
      'Let me know if you spot anything unusual by the harbor.',
    ],
    bumpLines: ['Hey, easy!', 'Sorry — rushing to a deadline!'],
    appearance: {
      build: 'average',
      heightScale: 0.97,
      skin: 0xd8a88d,
      hair: 0x4b3b30,
      hairStyle: 'long',
      topColor: 0x555c67,
      topStyle: 'collared',
      innerColor: 0x3b4048,
      bottomColor: 0x2f333a,
      bottomStyle: 'pants',
      shoeColor: 0x3a2e28,
      shoeStyle: 'flats',
      accentColor: 0x7dd3fc,
    },
  },
  {
    id: 'priya_black',
    name: 'Priya',
    role: 'Cafe Barista',
    gender: 'female',
    mass: 0.84,
    greetingAnim: 'wave',
    voicePitch: 1.5,
    voiceRate: 1.04,
    voiceSeed: 6,
    lines: [
      'Cold coffee is ready whenever you swing by the corner cafe!',
      'I love how lively the streets feel with everyone out walking.',
      'Try chatting with folks — everybody has a story here.',
    ],
    bumpLines: ['Oh! Sorry!', 'Careful, almost bumped into me!'],
    appearance: {
      build: 'slim',
      heightScale: 0.96,
      skin: 0xe4bca3,
      hair: 0x16171b,
      hairStyle: 'long',
      topColor: 0x21242b,
      topStyle: 'tee',
      innerColor: 0x21242b,
      bottomColor: 0x3c587a,
      bottomStyle: 'pants',
      shoeColor: 0x747a82,
      shoeStyle: 'sneakers',
      accentColor: 0xf472b6,
    },
  },
  {
    id: 'diya_gold',
    name: 'Diya',
    role: 'Stylist',
    gender: 'female',
    mass: 0.86,
    greetingAnim: 'wave',
    voicePitch: 1.37,
    voiceRate: 0.97,
    voiceSeed: 7,
    lines: [
      'Digging the trench coat and glasses combo, {PLAYER}!',
      'Sunny yellow feels right at home on the Ganga promenade.',
      'Head across either bridge if you want a great skyline photo.',
    ],
    bumpLines: ['Hey, watch the boots!', 'Whoa — easy, tiger!'],
    appearance: {
      build: 'slim',
      heightScale: 0.98,
      skin: 0x623c28,
      hair: 0x181414,
      hairStyle: 'long',
      topColor: 0xeab308, // Casual sunny yellow athletic tank (fully clothed)
      topStyle: 'tank',
      innerColor: 0xfef08a,
      bottomColor: 0x3f5875, // Casual denim shorts
      bottomStyle: 'shorts',
      shoeColor: 0xd5d8de, // Stylish light boots
      shoeStyle: 'boots',
      accentColor: 0xfef08a,
    },
  },
  {
    id: 'kamla_floral',
    name: 'Kamla Devi',
    role: 'Bookshop Elder',
    gender: 'female',
    mass: 0.9,
    greetingAnim: 'nod',
    voicePitch: 1.06,
    voiceRate: 0.82,
    voiceSeed: 8,
    lines: [
      'I have watched this riverfront grow for forty wonderful years.',
      'Always be kind to the people sharing the road with you.',
      'The evening breeze off the water is a blessing.',
    ],
    bumpLines: ['Oh dear, please be careful!', 'Slow down a bit, beta.'],
    appearance: {
      build: 'petite',
      heightScale: 0.91,
      skin: 0xd6a98b,
      hair: 0xc2c6cc,
      hairStyle: 'bun',
      topColor: 0x2c303a,
      topStyle: 'blouse',
      innerColor: 0xd68c9a,
      bottomColor: 0x565e6d,
      bottomStyle: 'skirt',
      shoeColor: 0x6c584c,
      shoeStyle: 'flats',
      accentColor: 0xf9a8d4,
    },
  },
  {
    id: 'rekha_mustard',
    name: 'Rekha',
    role: 'Local Guide',
    gender: 'female',
    mass: 0.95,
    greetingAnim: 'gesture',
    voicePitch: 1.21,
    voiceRate: 0.92,
    voiceSeed: 9,
    lines: [
      'Welcome to JP Ganga Path! Follow the avenue south to reach the twin bridges.',
      'If you press T near anyone here, they will gladly chat with you.',
      'North takes you straight toward the snow-capped mountain range.',
    ],
    bumpLines: ['Oh! Easy there, friend.', 'Watch out on the pavement!'],
    appearance: {
      build: 'broad',
      heightScale: 0.94,
      skin: 0xc59370,
      hair: 0x222020,
      hairStyle: 'bun',
      topColor: 0x232933,
      topStyle: 'tank',
      innerColor: 0x232933,
      bottomColor: 0xd8a846,
      bottomStyle: 'shorts',
      shoeColor: 0x7a7d85,
      shoeStyle: 'sandals',
      accentColor: 0xfde047,
    },
  },
];

export const ALL_CHARACTERS: CharacterArchetype[] = [HERO_CHARACTER, ...CROWD_CHARACTERS];

export interface ActorPairCollisionResult {
  collided: boolean;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  normalX: number;
  normalZ: number;
  overlap: number;
}

/**
 * Resolves overlapping humanoid actors proportionally to their masses
 * so characters solidly bump and slide past one another without ghosting.
 */
export function resolveActorActorCollision(
  ax: number,
  az: number,
  aRadius: number,
  bx: number,
  bz: number,
  bRadius: number,
  aMass = 1,
  bMass = 1,
): ActorPairCollisionResult {
  const dx = bx - ax;
  const dz = bz - az;
  const minDist = aRadius + bRadius;
  const distSq = dx * dx + dz * dz;

  if (distSq >= minDist * minDist) {
    return { collided: false, ax, az, bx, bz, normalX: 0, normalZ: 0, overlap: 0 };
  }

  let nx = 1;
  let nz = 0;
  let dist = Math.sqrt(distSq);
  if (dist > 1e-5) {
    nx = dx / dist;
    nz = dz / dist;
  } else {
    dist = 0;
  }

  const overlap = minDist - dist;
  const invA = 1 / Math.max(0.2, aMass);
  const invB = 1 / Math.max(0.2, bMass);
  const totalInv = invA + invB;
  const pushA = overlap * (invA / totalInv);
  const pushB = overlap * (invB / totalInv);

  return {
    collided: true,
    ax: ax - nx * pushA,
    az: az - nz * pushA,
    bx: bx + nx * pushB,
    bz: bz + nz * pushB,
    normalX: nx,
    normalZ: nz,
    overlap,
  };
}

export interface TalkCandidate {
  id: string;
  x: number;
  z: number;
  canTalk: boolean;
}

export function findNearestTalkableNpc<T extends TalkCandidate>(
  playerX: number,
  playerZ: number,
  candidates: T[],
  maxDist = 4.2,
): T | null {
  let best: T | null = null;
  let bestDistSq = maxDist * maxDist;
  for (const c of candidates) {
    if (!c.canTalk) continue;
    const dx = c.x - playerX;
    const dz = c.z - playerZ;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = c;
    }
  }
  return best;
}

export function pickDialogueLine(
  archetype: CharacterArchetype,
  lineIndex: number,
  kind: 'talk' | 'bump',
  playerName?: string,
): { text: string; nextIndex: number; hud: DialogueHudState } {
  const pool = kind === 'bump' ? archetype.bumpLines : archetype.lines;
  const safeIdx = Math.abs(lineIndex) % pool.length;
  const rawText = pool[safeIdx];
  const text = playerName ? formatPlayerDialogue(rawText, playerName) : formatPlayerDialogue(rawText, 'Aarav');
  const accentHex = `#${archetype.appearance.topColor.toString(16).padStart(6, '0')}`;
  return {
    text,
    nextIndex: (safeIdx + 1) % pool.length,
    hud: {
      speakerName: archetype.name,
      speakerRole: archetype.role,
      text,
      accentHex,
      kind,
      canAdvance: kind === 'talk' && archetype.lines.length > 1,
      distanceMeters: 0,
      volumeRatio: 1,
    },
  };
}

export const DIALOGUE_FULL_HEAR_DIST = 3.0;
export const DIALOGUE_MAX_HEAR_DIST = 24.0;

/**
 * Smooth spatial distance attenuation for spoken NPC voices.
 * Returns 1.0 when close (<= 3m) and smoothly drops down to 0.0 at maxDist (24m).
 */
export function computeDialogueVolume(
  distanceMeters: number,
  maxHearDist = DIALOGUE_MAX_HEAR_DIST,
  fullHearDist = DIALOGUE_FULL_HEAR_DIST,
): number {
  if (!Number.isFinite(distanceMeters) || distanceMeters <= fullHearDist) return 1;
  if (distanceMeters >= maxHearDist) return 0;
  const linear = 1 - (distanceMeters - fullHearDist) / Math.max(0.01, maxHearDist - fullHearDist);
  // Perceptual inverse-ish curve so volume drops noticeably as you walk away
  return Math.max(0, Math.min(1, linear * linear));
}

export interface MinimalVoiceInfo {
  name: string;
  lang: string;
}

const FEMALE_VOICE_HINTS = [
  'female', 'samantha', 'victoria', 'karen', 'moira', 'tessa', 'zira', 'hazel',
  'susan', 'linda', 'veena', 'lekha', 'heera', 'neerja', 'kavya', 'priya',
  'aria', 'jenny', 'ava', 'emma', 'sonia', 'libby', 'fiona', 'allison', 'serena',
  'google uk english female', 'google us english',
];

const MALE_VOICE_HINTS = [
  'male', 'daniel', 'alex', 'fred', 'oliver', 'rishi', 'david', 'mark', 'george',
  'james', 'arthur', 'guy', 'ryan', 'thomas', 'william', 'prabhat', 'aaron',
  'google uk english male', 'gordon', 'lee', 'tom',
];

function scoreVoiceForGender(voice: MinimalVoiceInfo, gender: CharacterGender): number {
  const n = voice.name.toLowerCase();
  const l = voice.lang.toLowerCase();
  let score = l.startsWith('en') ? 4 : 0;
  if (l.includes('en-in')) score += 2;

  const isExplicitFemale = FEMALE_VOICE_HINTS.some((h) => n.includes(h)) && !n.includes(' male');
  const isExplicitMale = MALE_VOICE_HINTS.some((h) => n.includes(h)) && !n.includes('female');

  if (gender === 'female') {
    if (isExplicitFemale) score += 10;
    if (isExplicitMale) score -= 8;
  } else {
    if (isExplicitMale) score += 10;
    if (isExplicitFemale) score -= 8;
  }
  return score;
}

/**
 * Picks a distinct, gender-matched voice from the browser's installed voices
 * so male and female characters sound authentically different and spread across speakers.
 */
export function pickBestSystemVoice<T extends MinimalVoiceInfo>(
  voices: T[],
  gender: CharacterGender,
  seedIndex: number,
): T | null {
  if (!voices || voices.length === 0) return null;
  const scored = voices.map((v) => ({ v, score: scoreVoiceForGender(v, gender) }));
  scored.sort((a, b) => b.score - a.score);
  const topScore = scored[0].score;
  const matchedPool = scored.filter((item) => item.score >= Math.max(0, topScore - 4));
  const pool = matchedPool.length > 0 ? matchedPool : scored;
  return pool[Math.abs(seedIndex) % pool.length].v;
}

/**
 * Breaks spoken text into short phrase chunks so Web Speech API can re-evaluate
 * live distance volume between chunks while the player moves away.
 */
export function splitSpeechChunks(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const raw = trimmed
    .split(/(?<=[.!?,;—–])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (raw.length === 0) return [trimmed];
  return raw;
}

export const MARKET_CHARACTERS: CharacterArchetype[] = [
  {
    id: 'mkt_ramesh_chai',
    name: 'Ramesh',
    role: 'Chai Vendor',
    gender: 'male',
    mass: 1.0,
    greetingAnim: 'wave',
    voicePitch: 0.94,
    voiceRate: 1.04,
    voiceSeed: 22,
    lines: [
      'Fresh ginger kulhad chai boiling right here, {PLAYER}!',
      'Rush hour at Patna Bazaar is wild today—grab a cup!',
      'Samosa stall next door is pulling out a piping-hot batch.',
    ],
    bumpLines: ['Watch the hot kettle, boss!', 'Steady! Fresh chai coming through!'],
    appearance: {
      build: 'average', heightScale: 0.98, skin: 0xc28a63, hair: 0x1b1714, hairStyle: 'short',
      topColor: 0xea580c, topStyle: 'collared', innerColor: 0xfef3c7, bottomColor: 0x334155,
      bottomStyle: 'pants', shoeColor: 0x452b18, shoeStyle: 'sandals', accentColor: 0xfef08a, beard: true,
    },
  },
  {
    id: 'mkt_sunita_shopper',
    name: 'Sunita',
    role: 'Market Shopper',
    gender: 'female',
    mass: 0.88,
    greetingAnim: 'nod',
    voicePitch: 1.24,
    voiceRate: 1.06,
    voiceSeed: 23,
    lines: [
      'Mangoes and green sabzi are super fresh this morning!',
      'Trying to finish shopping before the evening rush hits.',
      'The silk stall near the east gate has gorgeous dupattas.',
    ],
    bumpLines: ['Excuse me, heavy grocery bags here!', 'Oh! Care to watch where you step?'],
    appearance: {
      build: 'average', heightScale: 0.95, skin: 0xd49c76, hair: 0x171412, hairStyle: 'bun',
      topColor: 0xdb2777, topStyle: 'blouse', innerColor: 0xfce7f3, bottomColor: 0x7c2d12,
      bottomStyle: 'skirt', shoeColor: 0x3d2415, shoeStyle: 'flats', accentColor: 0xfbbf24,
    },
  },
  {
    id: 'mkt_imran_spice',
    name: 'Imran',
    role: 'Spice Trader',
    gender: 'male',
    mass: 1.06,
    greetingAnim: 'gesture',
    voicePitch: 0.88,
    voiceRate: 0.98,
    voiceSeed: 24,
    lines: [
      'Haldi, mirch, garam masala—pure ground spices straight from the mill!',
      'That aroma down the aisle? You cannot fake real Patna spices, {PLAYER}.',
    ],
    bumpLines: ['Hey, do not spill the saffron sacks!', 'Easy there, friend!'],
    appearance: {
      build: 'broad', heightScale: 1.01, skin: 0xbd845e, hair: 0x1c1714, hairStyle: 'short',
      topColor: 0xb91c1c, topStyle: 'jacket', innerColor: 0xfde68a, bottomColor: 0x262930,
      bottomStyle: 'pants', shoeColor: 0x2f1d10, shoeStyle: 'dress', accentColor: 0xf59e0b, beard: true,
    },
  },
  {
    id: 'mkt_kavita_saree',
    name: 'Kavita',
    role: 'Textile Buyer',
    gender: 'female',
    mass: 0.85,
    greetingAnim: 'wave',
    voicePitch: 1.28,
    voiceRate: 1.02,
    voiceSeed: 25,
    lines: [
      'Bhagalpuri silk is always worth the trip to Patna Bazaar.',
      'Check out the pottery and marigold stands on the west side!',
    ],
    bumpLines: ['Sorry, trying to weave through this crowd!', 'Excuse me!'],
    appearance: {
      build: 'slim', heightScale: 0.97, skin: 0xd9a581, hair: 0x1d1612, hairStyle: 'long',
      topColor: 0x7c3aed, topStyle: 'sundress', innerColor: 0xfde047, bottomColor: 0x5b21b6,
      bottomStyle: 'skirt', shoeColor: 0x452b18, shoeStyle: 'sandals', accentColor: 0xfde047,
    },
  },
  {
    id: 'mkt_babloo_rush',
    name: 'Babloo',
    role: 'Express Courier',
    gender: 'male',
    mass: 0.96,
    greetingAnim: 'nod',
    voicePitch: 1.02,
    voiceRate: 1.18,
    voiceSeed: 26,
    lines: [
      'Out of the way—got five bazaar deliveries before sunset!',
      'West road outside the market gate is jammed bumper to bumper!',
    ],
    bumpLines: ['Comin’ through! Late for a drop!', 'Whoa—sorry, rushing!'],
    appearance: {
      build: 'slim', heightScale: 1.0, skin: 0xc58d68, hair: 0x161414, hairStyle: 'swept',
      topColor: 0x0284c7, topStyle: 'tee', innerColor: 0xe0f2fe, bottomColor: 0x1e293b,
      bottomStyle: 'joggers', shoeColor: 0xf8fafc, shoeStyle: 'sneakers', accentColor: 0x38bdf8,
    },
  },
  {
    id: 'mkt_neha_student',
    name: 'Neha',
    role: 'College Rush',
    gender: 'female',
    mass: 0.82,
    greetingAnim: 'wave',
    voicePitch: 1.32,
    voiceRate: 1.14,
    voiceSeed: 27,
    lines: [
      'Grabbing notebooks from the stationery stall and running to class!',
      'Have you tried the hot samosa plate yet? Best snack in town.',
    ],
    bumpLines: ['Ack, sorry—running late!', 'Excuse me, quick pass!'],
    appearance: {
      build: 'petite', heightScale: 0.93, skin: 0xdba884, hair: 0x191514, hairStyle: 'long',
      topColor: 0x14b8a6, topStyle: 'tee', innerColor: 0xffffff, bottomColor: 0x1d4ed8,
      bottomStyle: 'pants', shoeColor: 0xe2e8f0, shoeStyle: 'sneakers', accentColor: 0xfef08a, glasses: true,
    },
  },
  {
    id: 'mkt_gopal_halwai',
    name: 'Gopal',
    role: 'Sweet Maker',
    gender: 'male',
    mass: 1.12,
    greetingAnim: 'gesture',
    voicePitch: 0.84,
    voiceRate: 0.94,
    voiceSeed: 28,
    lines: [
      'Warm jalebi, saffron laddoo, fresh peda—every box packed with pride!',
      'Patna Bazaar never sleeps when festival orders roll in.',
    ],
    bumpLines: ['Watch the sweet tray, brother!', 'Careful, fresh mithai!'],
    appearance: {
      build: 'broad', heightScale: 0.97, skin: 0xc9926c, hair: 0x4b5563, hairStyle: 'silver_sides',
      topColor: 0xf59e0b, topStyle: 'collared', innerColor: 0xffffff, bottomColor: 0xf1f5f9,
      bottomStyle: 'pants', shoeColor: 0x4b2e19, shoeStyle: 'dress', accentColor: 0xdc2626,
    },
  },
  {
    id: 'mkt_farhan_tech',
    name: 'Farhan',
    role: 'Mobile Tech',
    gender: 'male',
    mass: 0.94,
    greetingAnim: 'nod',
    voicePitch: 0.99,
    voiceRate: 1.08,
    voiceSeed: 29,
    lines: [
      'Chargers, cables, earphones—and tactical gear kits behind the counter!',
      'Traffic outside the bazaar is picking up fast today, {PLAYER}.',
    ],
    bumpLines: ['Whoa, careful—screens in my hands!', 'Easy, mate!'],
    appearance: {
      build: 'average', heightScale: 1.01, skin: 0xd09973, hair: 0x111318, hairStyle: 'swept',
      topColor: 0x0f172a, topStyle: 'jacket', innerColor: 0x38bdf8, bottomColor: 0x334155,
      bottomStyle: 'pants', shoeColor: 0x1e293b, shoeStyle: 'sneakers', accentColor: 0x38bdf8, glasses: true,
    },
  },
  {
    id: 'mkt_rekha_flower',
    name: 'Rekha',
    role: 'Flower Seller',
    gender: 'female',
    mass: 0.86,
    greetingAnim: 'wave',
    voicePitch: 1.2,
    voiceRate: 1.0,
    voiceSeed: 30,
    lines: [
      'Fresh marigold garlands woven every dawn right here!',
      'Bright flowers bring good luck for the whole journey.',
    ],
    bumpLines: ['Don’t crush the petals, please!', 'Excuse me, dear!'],
    appearance: {
      build: 'average', heightScale: 0.94, skin: 0xc8906b, hair: 0x1e1815, hairStyle: 'bun',
      topColor: 0xf97316, topStyle: 'blouse', innerColor: 0xfef08a, bottomColor: 0x15803d,
      bottomStyle: 'skirt', shoeColor: 0x3e2723, shoeStyle: 'sandals', accentColor: 0xfde047,
    },
  },
  {
    id: 'mkt_vikas_rush',
    name: 'Vikas',
    role: 'Office Commuter',
    gender: 'male',
    mass: 1.02,
    greetingAnim: 'nod',
    voicePitch: 0.92,
    voiceRate: 1.16,
    voiceSeed: 31,
    lines: [
      'Shortcut through the market beats the signal—almost!',
      'Expressway NH-31 tunnels look massive from the west junction.',
    ],
    bumpLines: ['Excuse me, catching a ride!', 'Pardon me, in a hurry!'],
    appearance: {
      build: 'tall', heightScale: 1.05, skin: 0xd39d78, hair: 0x1a1d22, hairStyle: 'short',
      topColor: 0x334155, topStyle: 'suit_tie', innerColor: 0xf8fafc, bottomColor: 0x1e293b,
      bottomStyle: 'pants', shoeColor: 0x171717, shoeStyle: 'dress', accentColor: 0xef4444,
    },
  },
  {
    id: 'mkt_anjali_rush',
    name: 'Anjali',
    role: 'Evening Shopper',
    gender: 'female',
    mass: 0.84,
    greetingAnim: 'gesture',
    voicePitch: 1.29,
    voiceRate: 1.12,
    voiceSeed: 32,
    lines: [
      'Wait till you see the clay matkas and brass diyas under the lights!',
      'Whole city came out to Patna Bazaar right now—love the energy!',
    ],
    bumpLines: ['Oops, busy aisle!', 'Sorry, didn’t see you there!'],
    appearance: {
      build: 'slim', heightScale: 0.96, skin: 0xdca987, hair: 0x1a1412, hairStyle: 'long',
      topColor: 0xec4899, topStyle: 'blouse', innerColor: 0xffffff, bottomColor: 0x334155,
      bottomStyle: 'pants', shoeColor: 0x7c2d12, shoeStyle: 'flats', accentColor: 0xf9a8d4,
    },
  },
  {
    id: 'mkt_shyam_porter',
    name: 'Shyam',
    role: 'Market Porter',
    gender: 'male',
    mass: 1.15,
    greetingAnim: 'gesture',
    voicePitch: 0.86,
    voiceRate: 1.05,
    voiceSeed: 33,
    lines: [
      'Moving crates of mangoes and books from the gate all day long!',
      'Every stall here is stocked full—help yourself, {PLAYER}.',
    ],
    bumpLines: ['Make way, heavy crate!', 'Watch your toes, coming through!'],
    appearance: {
      build: 'broad', heightScale: 1.03, skin: 0xb77f59, hair: 0x191512, hairStyle: 'short',
      topColor: 0x15803d, topStyle: 'tank', innerColor: 0xdcfce7, bottomColor: 0x44403c,
      bottomStyle: 'pants', shoeColor: 0x292524, shoeStyle: 'boots', accentColor: 0xfacc15, beard: true,
    },
  },
];
