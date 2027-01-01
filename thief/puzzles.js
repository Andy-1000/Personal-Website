// x, y and s place each thing in the finished picture, in a 400 by 260 frame (y is the ground under it, s its size).
// cut hides that share of the bottom, so a cat can sit inside a boat.
export const puzzles = [
  { name: 'The sailor', ask: 'The sailor wants', scene: 'sea', start: ['coat', 'bat'], goals: [{ word: 'cat', clue: 'A sailor with whiskers' }, { word: 'boat', clue: 'Something with sails' }], end: 'All aboard. Mind the whiskers.', wave: 226,
    picture: { boat: { x: 200, y: 246, s: 250 }, cat: { x: 262, y: 211, s: 96, cut: .24 } }, bird: { x: 110, y: 188, s: 54 } },
  { name: 'The farmer', ask: 'The farmer wants', scene: 'farm', start: ['crown', 'bar', 'fog'], goals: [{ word: 'cow', clue: 'Something to milk' }, { word: 'barn', clue: 'Somewhere to keep her' }], end: 'A cow, a barn, and a frog nobody asked for.',
    picture: { barn: { x: 145, y: 224, s: 214 }, cow: { x: 285, y: 246, s: 178 }, frog: { x: 120, y: 256, s: 78 } }, bird: { x: 145, y: 49, s: 46 } },
  { name: 'The wedding', ask: 'A wedding needs', scene: 'church', start: ['broom', 'bridge', 'ox'], goals: [{ word: 'bride', clue: 'Someone with a veil' }, { word: 'groom', clue: 'Someone in a bow tie' }, { word: 'box', clue: 'Something to unwrap' }], end: 'You may now kiss the former bridge.',
    picture: { groom: { x: 138, y: 250, s: 238 }, bride: { x: 232, y: 252, s: 242 }, box: { x: 345, y: 254, s: 92 } }, bird: { x: 345, y: 203, s: 54 } },
  { name: 'Afternoon tea', ask: 'Afternoon tea needs', scene: 'tearoom', start: ['steam', 'cone', 'ice'], goals: [{ word: 'tea', clue: 'Something hot in a cup' }, { word: 'scone', clue: 'Something for jam and cream' }, { word: 'mice', clue: 'Three very small guests' }], end: 'One lump or two? They’ve taken both.',
    picture: { tea: { x: 118, y: 222, s: 205 }, scone: { x: 288, y: 226, s: 185 }, mice: { x: 205, y: 258, s: 136 } }, bird: { x: 372, y: 256, s: 62 } },
  { name: 'The birthday', ask: 'A birthday needs', scene: 'party', start: ['beard', 'car', 'bowl', 'ox'], goals: [{ word: 'bear', clue: 'A furry birthday boy' }, { word: 'owl', clue: 'A guest who stays up late' }, { word: 'card', clue: 'Something to sign' }, { word: 'box', clue: 'Something to unwrap' }], end: 'Many happy returns to the bear.',
    picture: { bear: { x: 165, y: 246, s: 236 }, box: { x: 305, y: 244, s: 130 }, owl: { x: 305, y: 176, s: 112 }, card: { x: 48, y: 254, s: 100 } }, bird: { x: 372, y: 258, s: 56 } },
  { name: 'The full moon', ask: 'A full moon needs', scene: 'moonlit', start: ['switch', 'cart', 'boom'], goals: [{ word: 'witch', clue: 'Someone in a pointed hat' }, { word: 'broom', clue: 'Something for her to fly' }, { word: 'cats', clue: 'More than one pet' }], end: 'Three to a broom. Hold on tight.',
    picture: { broom: { x: 292, y: 248, s: 196 }, witch: { x: 212, y: 250, s: 246 }, cats: { x: 92, y: 256, s: 168 } }, bird: { x: 352, y: 258, s: 62 } },
  { name: 'The flood', ask: 'A flood needs', scene: 'flood', start: ['bark', 'train', 'ear', 'wig'], goals: [{ word: 'rain', clue: 'Forty days of bad weather' }, { word: 'ark', clue: 'Room for two of everything' }, { word: 'bear', clue: 'A passenger with claws' }, { word: 'twig', clue: 'Something for a dove to bring' }], end: 'The dove was busy, so the magpie came.', wave: 224,
    picture: { rain: { x: 296, y: 116, s: 136 }, ark: { x: 212, y: 246, s: 262 }, bear: { x: 300, y: 171, s: 96, cut: .35 }, twig: { x: 100, y: 124, s: 62 } }, bird: { x: 52, y: 128, s: 92, fly: 1 } },
  { name: 'The farmer again', ask: 'Now the farmer wants', scene: 'dusk', start: ['bar', 'crown', 'shoe'], goals: [{ word: 'cow', clue: 'Something to milk' }, { word: 'horse', clue: 'Something to ride' }, { word: 'barn', clue: 'Somewhere to keep them' }], end: 'That last one took some horsing around.',
    picture: { barn: { x: 200, y: 216, s: 208 }, cow: { x: 92, y: 250, s: 168 }, horse: { x: 312, y: 252, s: 192, flip: 1 } }, bird: { x: 200, y: 46, s: 44 } },
];
// What the magpie says when two new things turn up together. Anything not here gets a plain report.
export const remarks = {
  'crow barn': 'Caw. The farmer isn’t impressed yet.', 'room box': 'No broom, but plenty of room.', 'team scone': 'Ducks! Not quite the guests we ordered.', 'ear box': 'An ear can’t blow out candles.',
  'cat broom': 'One cat. She did say pets.', 'rain tear': 'A tear won’t cheer anyone up.', 'hoe crows': 'Two crows! One was plenty.', 'rain twig': 'Here it comes. Bring an umbrella.', 'bear card': 'He’s been told to act surprised.',
};
// Real words with no drawing here, so the magpie can be honest about them. Made by _src/thief/words.mjs.
export const realWords = new Set('art arts at ban bans bard bare bares barf baron barons bead bide blear boa boar boars boo boos bosom bot bow bowel brain brie bx ca cad care cast chart charts chat chats chose chow co con cons cot cowl cox ct cw dear ea earl earn er fro gear grain he ho hoarse hoer hone hones hos itch lox mic mince nark near nice oat one ones ow ran rear ride ridge row rows scat sconce scow seam she shone shore stem ta tam tams tar tease twitch wear whose wing with'.split(' '));
