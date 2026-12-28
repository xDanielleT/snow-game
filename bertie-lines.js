// Grandma Bertie's story scripts & rotating one-liners for Grandma's Bingo Run
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export const LINES = {
  start: [
    'Door wouldn\'t open, so I brought it with me.',
    'Doris is not taking my seat.',
    'I\'ll rehang the front door after bingo.',
  ],
  trick: [
    'Still got it.',
    'Solid oak handles better than you\'d think.',
    'Watch the brass doorknob, Doris!',
    'Doris could never.',
    'Put that in your spreadsheet, Clarence.',
    'The knees remember.',
    'Young Tonya, take notes.',
    'Age is a number. So is B-7.',
    'Phyllis saw that. Tell Doris.',
    "I don't chase. I descend.",
  ],
  bigAir: [
    'Lord, watch over fools and grandmas.',
    'I can see my porch from here.',
    'If I die, I die fabulous.',
    'Gravity is a suggestion.',
    'Tell my story accurately, Clarence.',
  ],
  stumble: [
    'I meant to do that.',
    'The hinges are fine. The purse is fine.',
    'Nobody saw that.',
    'Doris put that there. I know it.',
    "I don't fall. I visit the ground.",
    'That tree owes me an apology.',
    'Walk it off, Bertie. Door it off.',
  ],
  shortcut: [
    'Cut through my yard, Bertie! +18s',
    'Bless you, neighbor! +18s',
    "I'll bring you a casserole! +18s",
    'Shortcut, sweetheart! +18s',
  ],
  secondWind: [
    'Second wind, coming through! +4s',
    'Out of my way, winter! +4s',
    'For the fruit basket! +4s',
    "Move, winter. Bertie's coming! +4s",
  ],
  lowTime: [
    'Not today, Doris. Not today.',
    'Faster, Bertie. Faster.',
    'I can hear Henderson warming up.',
    'Henderson, you start without me and we fight.',
  ],
  nearHall: [
    'There it is. Home sweet hall.',
    "Save my seat? I'm coming for it.",
    'Almost there. Almost there.',
  ],
  rowComplete: [
    "That's a row, baby!",
    'B-I-N-G-O! Still got it!',
  ],
};

export const say = (category) => pick(LINES[category] ?? ['Still got it.']);

export const BINGO_LETTERS = ['B', 'I', 'N', 'G', 'O'];
export const BINGO_RANGES = { B: [1, 15], I: [16, 30], N: [31, 45], G: [46, 60], O: [61, 75] };

export function randomBingoCall(letter) {
  const [min, max] = BINGO_RANGES[letter];
  return `${letter}-${min + Math.floor(Math.random() * (max - min + 1))}`;
}

export const ENDINGS = {
  win: {
    heading: 'BINGO!',
    story: 'The hall doors burst open in a spray of snow. Grandma Bertie glides in riding her own front door — brass knob gleaming, scarf trailing, purse on her arm — and leans it against the wall. Doris sips her tea: "Cutting it close, aren\'t we?" Mr. Henderson calls the first number — her number. BINGO.',
  },
  late: {
    heading: 'BINGO! (Fashionably Late)',
    story: 'Bertie skids into the last seat on her front door as Mr. Henderson calls the final game. Doris leans over: "You missed everything — and is that your front door?" Bertie picks up her dauber. "Did I? And yes." BINGO.',
  },
};
