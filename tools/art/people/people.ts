import type { Child, Look } from './look.ts'

/** Everybody but the small children. Two colours are enough for a garment: its lit edge and its shadow follow from it. */
export const ADULTS: Readonly<Record<string, Look>> = {
  /* The cast */
  redSuit: {
    group: 'executive', hair: 'ponytail', hairColor: 'brown', skin: 2, top: '#c01f42', cuffs: '#fff3de',
    open: { shirt: '#fff3de', rows: 5 }, cut: 'skirt', bottom: '#c01f42', legs: '#4b3140', shoes: '#241a22', isSlim: true,
  },
  greenSuit: {
    group: 'executive', hair: 'receding', hairColor: 'grey', skin: 1, beard: 'moustache', top: '#1f6b4a', cuffs: '#fff3de',
    open: { shirt: '#fff3de', tie: '#d9a23a' }, cut: 'trousers', bottom: '#174f3a', shoes: '#2b1a16',
    worn: [{ shape: 'buttons', colors: { A: '#8a5a28' } }], holds: { shape: 'briefcase', colors: { 7: '#8a4e28', A: '#c9a050' } },
  },
  expecting: {
    group: 'executive', hair: 'bob', hairColor: 'black', skin: 2, top: '#d9861e', cut: 'dress', bottom: '#d9861e', legs: '#3a3038',
    shoes: '#5e2a1c', worn: [{ shape: 'belly' }],
  },
  braces: {
    group: 'executive', hair: 'quiff', hairColor: 'black', skin: 5, top: '#b79ae0', collar: '#fff6ea',
    open: { shirt: '#b79ae0', tie: '#5a2360', rows: 12 }, cut: 'trousers', bottom: '#3b3550', shoes: '#4a281c',
    worn: [{ shape: 'braces', colors: { A: '#5a2360' } }],
  },
  tealHeadscarf: {
    group: 'executive', hair: 'short', hairColor: 'brown', skin: 3, hat: { shape: 'headscarf', color: '#0f8f8a' }, top: '#b8906a',
    cut: 'gown', bottom: '#b8906a', legs: '#4a3630', shoes: '#3a241c', isSlim: true,
    holds: { shape: 'handbag', colors: { 7: '#0b6a68' } },
  },
  panama: {
    group: 'tourist', hair: 'short', hairColor: 'red', skin: 2, hat: { shape: 'panama', color: '#f0dcae', band: '#4a2a22' },
    top: '#e79c1f', cuffs: '#fbf1dc', open: { shirt: '#fbf1dc' }, cut: 'trousers', bottom: '#cdb894', shoes: '#6b3a24',
    soles: '#fbf1dc', holds: { shape: 'suitcase', colors: { 7: '#23877a' } },
  },
  trenchCoat: {
    group: 'tourist', hair: 'long', hairColor: 'chestnut', skin: 1, hat: { shape: 'wideBrim', color: '#3a2a30', band: '#5a3a42' },
    top: '#d8432a', belt: '#2b1a1e', cut: 'coat', bottom: '#5e3a34', legs: 'bare', shoes: '#2b1a1e', isSlim: true,
  },
  camera: {
    group: 'tourist', hair: 'short', hairColor: 'chestnut', skin: 2, hat: { shape: 'cap', color: '#f4ead2' }, top: '#ee7a5e',
    collar: '#fff6e6', hasShortSleeves: true, cut: 'shorts', bottom: '#d9c79c', legs: 'bare', shoes: '#8a5630', extraWidth: 1,
    worn: [{ shape: 'camera', colors: { K: '#2a2224', A: '#cfd4d8' } }],
  },
  hiker: {
    group: 'tourist', hair: 'curls', hairColor: 'black', skin: 4, top: '#7a3f9a', cut: 'trousers', bottom: '#5e5a44',
    shoes: '#5e3420', worn: [{ shape: 'backpack', colors: { 7: '#c9b23a' } }],
  },
  bathrobe: {
    group: 'tourist', hair: 'short', hairColor: 'black', skin: 5, hat: { shape: 'towel', color: '#fff8ee' }, top: '#f0a8b4',
    collar: '#c4566e', open: { shirt: '#a8683f', tie: '#a8683f', rows: 4 }, belt: '#c4566e', cut: 'dress', bottom: '#f0a8b4',
    legs: 'bare', shoes: '#fff8ee', isSlim: true,
  },
  plumCardigan: {
    group: 'retiree', hair: 'lowBun', hairColor: 'white', skin: 1, top: '#8f2a69', collar: '#ffe9b8', cut: 'dress', bottom: '#463f58',
    legs: 'bare', shoes: '#2a1c22', isSlim: true, extraHeight: -1,
  },
  walkingStick: {
    group: 'retiree', hair: 'short', hairColor: 'white', skin: 1, beard: 'moustache', hat: { shape: 'beret', color: '#6b6a4a' },
    top: '#a8542a', open: { shirt: '#fff3de', tie: '#2f6b5a' }, cut: 'trousers', bottom: '#4e4a40', shoes: '#5a3420', extraHeight: -2,
    holds: { shape: 'cane', colors: { 7: '#5a3420' } },
  },
  shawl: {
    group: 'retiree', hair: 'tightCurls', hairColor: 'white', skin: 6, top: '#3a3f7a', shawl: { rows: 7, color: '#e0a83a' },
    cut: 'dress', bottom: '#3a3f7a', legs: '#4a3440', shoes: '#2a1a20', jewel: '#d8323a', extraWidth: 1, extraHeight: -1,
    holds: { shape: 'handbag', colors: { 7: '#a8322e' } },
  },
  wheelchair: {
    group: 'retiree', hair: 'crown', hairColor: 'white', skin: 2, beard: 'short', top: '#5a7a34',
    open: { shirt: '#fff3de', tie: '#d9a23a' }, cut: 'trousers', bottom: '#b8452e', shoes: '#4a281c', usesWheelchair: true,
  },
  hoodie: {
    group: 'student', hair: 'curls', hairColor: 'black', skin: 4, top: '#2f5bd0', cut: 'trousers', bottom: '#3e3a48',
    shoes: '#fff6e6', soles: '#b9ab98',
    worn: [{ shape: 'headphones', colors: { A: '#ff8a2a', K: '#2a1a1a' } }, { shape: 'backpack', colors: { 7: '#6f7d3a' } }],
  },
  wideJeans: {
    group: 'student', hair: 'long', hairColor: 'red', skin: 1, top: '#e9dcc0', cut: 'wide', bottom: '#3f6a9a', shoes: '#fff6e6',
    isSlim: true, holds: { shape: 'tote', colors: { 7: '#d8574a' } },
  },
  parka: {
    group: 'student', hair: 'short', hairColor: 'brown', skin: 3, hat: { shape: 'beanie', color: '#d9a23a' }, top: '#4f7a3a',
    cut: 'coat', bottom: '#2f3340', shoes: '#6b3a24', extraHeight: 1, worn: [{ shape: 'scarf', colors: { 7: '#d9a23a' } }],
  },
  bomber: {
    group: 'student', hair: 'braids', hairColor: 'black', skin: 6, top: '#c42f6e', collar: '#fff0d8',
    open: { shirt: '#c42f6e', tie: '#f2c53a', rows: 14 }, belt: '#f2c53a', cut: 'skirt', bottom: '#4a4458', legs: '#fff0d8',
    shoes: '#2a2028', soles: '#fff6e6', jewel: '#f2c53a', isSlim: true,
  },
  tealCoat: {
    group: 'family', hair: 'short', hairColor: 'brown', skin: 3, beard: 'short', top: '#167684', cuffs: '#f6e6c4',
    open: { shirt: '#f6e6c4', tie: '#f6e6c4', rows: 5 }, cut: 'coat', bottom: '#4a3a34', shoes: '#5e3420',
  },
  babyCarrier: {
    group: 'family', hair: 'looseTail', hairColor: 'chestnut', skin: 3, top: '#4a56a8', cut: 'dress', bottom: '#4a56a8', legs: 'bare',
    shoes: '#6b3a24', isSlim: true,
    worn: [{ shape: 'baby', colors: { 7: '#f0c88a', H: '#5a3a28', h: '#3a241a', S: '#f0b78e', s: '#b26b52' } }],
  },
  turtleneck: {
    group: 'family', hair: 'short', hairColor: 'blond', skin: 1, beard: 'long', top: '#b8481e', collar: '#d8662e', cut: 'trousers',
    bottom: '#3a4252', shoes: '#5e3420', extraWidth: 1,
  },
  painter: {
    group: 'artist', hair: 'topBun', hairColor: 'red', skin: 1, hat: { shape: 'headband', color: '#ffc23c' }, top: '#148058',
    collar: '#fff4e0', hasShortSleeves: true, cut: 'wide', bottom: '#148058', shoes: '#5a2c1c', isSlim: true,
  },
  leatherApron: {
    group: 'artist', hair: 'bald', hairColor: 'black', skin: 6, beard: 'short', top: '#e6d6b8', bib: '#b8621e', apron: '#b8621e',
    cut: 'trousers', bottom: '#4a4650', shoes: '#3a2218', extraWidth: 1,
  },
  redStole: {
    group: 'artist', hair: 'sleekBob', hairColor: 'silver', skin: 2, top: '#2c2832', shawl: { rows: 6, color: '#e8391e' },
    cut: 'gown', bottom: '#2c2832', legs: 'bare', shoes: '#16121a', isSlim: true,
  },
  waiter: {
    group: 'server', hair: 'short', hairColor: 'black', skin: 4, top: '#2b2830', sleeves: '#fff6e6', collar: '#fff6e6',
    apron: '#cf3322', cut: 'trousers', bottom: '#35313c', shoes: '#16121a', worn: [{ shape: 'bowTie', colors: { A: '#e23a2a' } }],
  },
  barista: {
    group: 'server', hair: 'topBun', hairColor: 'red', skin: 1, top: '#efe4d4', bib: '#1f7a50', apron: '#1f7a50', cut: 'trousers',
    bottom: '#3a3642', shoes: '#241a1c', isSlim: true,
  },
  housekeeper: {
    group: 'cleaner', hair: 'lowBun', hairColor: 'black', skin: 5, hat: { shape: 'maidCap', color: '#fff8ee' }, top: '#3f6f8a',
    collar: '#fff8ee', cuffs: '#fff8ee', apron: '#fff8ee', cut: 'dress', bottom: '#3f6f8a', legs: '#2a2632', shoes: '#1b161c',
    isSlim: true, holds: { shape: 'broom' },
  },
  bellhop: {
    group: 'receptionist', hair: 'short', hairColor: 'brown', skin: 2, hat: { shape: 'pillbox', color: '#d8323a' }, top: '#b3202e',
    collar: '#f2c25a', cuffs: '#f2c25a', belt: '#f2c25a', cut: 'trousers', bottom: '#2c2a3a', shoes: '#17131a', gloves: '#fff8ee',
    worn: [{ shape: 'buttons', colors: { A: '#f2c25a' } }],
  },
  technician: {
    group: 'technician', hair: 'short', hairColor: 'brown', skin: 3, hat: { shape: 'hardHat', color: '#f2c53a' }, top: '#e0661e',
    sleeves: '#4a5a6a', collar: '#d8d0c0', cut: 'trousers', bottom: '#e0661e', shoes: '#3a281c',
    holds: { shape: 'toolbox', colors: { A: '#a8322e' } },
  },

  /* The named figures */
  odette: {
    group: 'odette', hair: 'short', hairColor: 'grey', skin: 1, hat: { shape: 'kerchief', color: '#d8323a', band: '#fff0cf' },
    top: '#6a8fb8', collar: '#fff8ee', bib: '#fff0cf', apron: '#fff0cf', cut: 'dress', bottom: '#6a8fb8', legs: 'bare',
    shoes: '#8a3a4a', extraWidth: 1, extraHeight: -2, worn: [{ shape: 'keys', colors: { A: '#f2c25a', M: '#d8d2c0' } }],
  },
  malik: {
    group: 'malik', hair: 'short', hairColor: 'black', skin: 5, beard: 'short', glasses: '#e0b050', top: '#3a4a8a',
    open: { shirt: '#f2c53a', tie: '#f2c53a' }, cut: 'trousers', bottom: '#5a6478', shoes: '#fff6e6', soles: '#e8452e',
    holds: { shape: 'closedBook', colors: { A: '#d5d8de' } },
  },
  ines: {
    group: 'ines', hair: 'curls', hairColor: 'brown', skin: 3, glasses: '#a8202a', top: '#f0c23a', collar: '#fff6e6', cut: 'skirt',
    bottom: '#2f5a4a', legs: '#c0562e', shoes: '#5a2c1c', isSlim: true, worn: [{ shape: 'backpack', colors: { 7: '#a8432a' } }],
  },
  bruno: {
    group: 'bruno', hair: 'short', hairColor: 'black', skin: 2, beard: 'moustache', hat: { shape: 'chefHat', color: '#fffaf0' },
    top: '#fff6ea', apron: '#fff6ea', cut: 'trousers', bottom: '#6a6478', shoes: '#241a1c', extraWidth: 1,
    worn: [{ shape: 'bowTie', colors: { A: '#d8323a' } }, { shape: 'buttons', colors: { A: '#5a5464' } }],
  },
  tanakaHer: {
    group: 'tanaka', hair: 'bob', hairColor: 'black', skin: 1, hat: { shape: 'bucketHat', color: '#3fa89a' }, top: '#f4ead2',
    cut: 'wide', bottom: '#3fa89a', shoes: '#fff6e6', isSlim: true, extraHeight: -2,
    worn: [{ shape: 'camera', colors: { K: '#2a2224', A: '#cfd4d8' } }],
  },
  tanakaHim: {
    group: 'tanaka', hair: 'short', hairColor: 'grey', skin: 1, glasses: '#a8906a', hat: { shape: 'bucketHat', color: '#3fa89a' },
    top: '#3fa89a', open: { shirt: '#f4ead2' }, cut: 'trousers', bottom: '#b0a07c', shoes: '#5a4a3a', extraHeight: -1,
    worn: [{ shape: 'camera', colors: { K: '#2a2224', A: '#cfd4d8' } }],
  },
  salome: {
    group: 'salome', hair: 'short', hairColor: 'black', skin: 4, hat: { shape: 'bandana', color: '#8a4a9a' }, top: '#a8bcc8',
    sleeves: '#f4ead2', collar: '#f4ead2', hasShortSleeves: true, cut: 'trousers', bottom: '#a8bcc8', shoes: '#5a4a44',
    holds: { shape: 'hammer', colors: { 7: '#8a5630', M: '#8e8a90' } },
  },
  lopesHim: {
    group: 'lopes', hair: 'quiff', hairColor: 'black', skin: 3, beard: 'moustache', top: '#d8323a', collar: '#1f7a50',
    cut: 'trousers', bottom: '#4a5a78', shoes: '#fff6e6', extraWidth: 1,
    worn: [{ shape: 'piggyback', colors: { 2: '#f2c53a', 3: '#a87a1a', 5: '#4a5a78', 6: '#2c3448', G: '#4f4038', H: '#241b1c', h: '#130e11', S: '#e0a274', s: '#985a40', e: '#3a1c14', L: '#e0a274', O: '#fff6e6' } }],
  },
  lopesHer: {
    group: 'lopes', hair: 'long', hairColor: 'black', skin: 3, top: '#1f7a50', hasShortSleeves: true, belt: '#d8323a', cut: 'dress',
    bottom: '#f2c53a', legs: 'bare', shoes: '#d8323a', isSlim: true,
    holds: { shape: 'basket', colors: { 7: '#b07a3a', c: '#e8b45a' } },
  },
  viktor: {
    group: 'viktor', hair: 'short', hairColor: 'black', skin: 1, beard: 'goatee',
    hat: { shape: 'bowler', color: '#2a2630', band: '#8a2836' }, top: '#4a3a5e', open: { shirt: '#fff3de', tie: '#8a2836' },
    cut: 'coat', bottom: '#2a2630', shoes: '#16121a', gloves: '#d8c8a8', extraHeight: 1,
    holds: { shape: 'notebook', colors: { B: '#fff8ea', b: '#a89878' } },
  },
  colette: {
    group: 'colette', hair: 'short', hairColor: 'red', skin: 2, hat: { shape: 'turban', color: '#d8a02a', band: '#d8323a' },
    top: '#1f6f6a', collar: '#fff3de', cut: 'gown', bottom: '#1f6f6a', legs: 'bare', shoes: '#d8a02a', gloves: '#fff3de',
    isSlim: true, worn: [{ shape: 'fur', colors: { 7: '#f0e2cc', 8: '#b8a48c' } }, { shape: 'pearls', colors: { A: '#fffaf0' } }],
  },
  nour: {
    group: 'nour', hair: 'ponytail', hairColor: 'black', skin: 4, hat: { shape: 'headlamp', color: '#e8452e' }, top: '#2f4a78',
    collar: '#e8a62e', cuffs: '#e8a62e', cut: 'trousers', bottom: '#2f4a78', shoes: '#3a281c', isSlim: true,
    worn: [{ shape: 'toolBelt', colors: { K: '#8a5630', M: '#d8d2c8' } }], holds: { shape: 'spanner', colors: { M: '#d5d8de' } },
  },

  /* A teenager */
  footballer: {
    group: 'family', isChild: true, hair: 'short', hairColor: 'black', skin: 5, top: '#d8342e', collar: '#fff6e6', cut: 'trousers',
    bottom: '#4a4a5e', shoes: '#2a2428', soles: '#fff6e6', isSlim: true, extraHeight: -6,
  },

  /* Extras: other heads, cuts and colours, so that neighbours never look alike */
  executive1: {
    group: 'executive', isExtra: true, hair: 'bob', hairColor: 'blond', skin: 1, top: '#2f7d5e', open: { shirt: '#fff3de', rows: 4 },
    cut: 'skirt', bottom: '#2f7d5e', legs: '#5a4038', shoes: '#3a2822', isSlim: true,
    holds: { shape: 'briefcase', colors: { 7: '#3a2a30', A: '#c9a050' } },
  },
  executive2: {
    group: 'executive', isExtra: true, hair: 'bald', hairColor: 'black', skin: 4, beard: 'short', top: '#7a3a4a',
    open: { shirt: '#fff3de', tie: '#e0a83a' }, cut: 'trousers', bottom: '#55303c', shoes: '#3a2822',
  },
  executive3: {
    group: 'executive', isExtra: true, hair: 'topBun', hairColor: 'black', skin: 6, top: '#e8b03a', collar: '#fff6e6',
    cut: 'trousers', bottom: '#4a3a5a', shoes: '#3a2822', jewel: '#fff0cf', isSlim: true,
  },
  executive4: {
    group: 'executive', isExtra: true, hair: 'short', hairColor: 'red', skin: 1, glasses: '#c8804a', top: '#4a5a78',
    open: { shirt: '#fff3de', tie: '#c8402c' }, cut: 'trousers', bottom: '#39465e', shoes: '#3a2822',
  },
  executive5: {
    group: 'executive', isExtra: true, hair: 'sleekBob', hairColor: 'black', skin: 2, top: '#e8e0d0', cut: 'wide', bottom: '#8a3a5a',
    shoes: '#3a2822', isSlim: true,
  },
  executive6: {
    group: 'executive', isExtra: true, hair: 'quiff', hairColor: 'honey', skin: 3, top: '#c8602a', open: { shirt: '#f4ead2' },
    cut: 'trousers', bottom: '#3a3a44', shoes: '#3a2822',
  },
  executive7: {
    group: 'executive', isExtra: true, hair: 'braids', hairColor: 'black', skin: 5, top: '#3f8fa0', collar: '#fff6e6', cut: 'skirt',
    bottom: '#2a2632', legs: '#4b3140', shoes: '#3a2822', jewel: '#e0a83a', isSlim: true,
  },
  executive8: {
    group: 'executive', isExtra: true, hair: 'receding', hairColor: 'black', skin: 3, top: '#8a8f5a',
    open: { shirt: '#fff3de', tie: '#6a2a3a' }, cut: 'trousers', bottom: '#4e4a3a', shoes: '#3a2822', extraWidth: 1,
  },
  executive9: {
    group: 'executive', isExtra: true, hair: 'lowBun', hairColor: 'chestnut', skin: 1, top: '#5a4a8a', collar: '#fff3de',
    cut: 'dress', bottom: '#5a4a8a', legs: '#3a3048', shoes: '#3a2822', isSlim: true,
  },
  executive10: {
    group: 'executive', isExtra: true, hair: 'short', hairColor: 'black', skin: 6, beard: 'goatee', top: '#e6d6b8',
    open: { shirt: '#2f6b5a' }, cut: 'trousers', bottom: '#6b4a34', shoes: '#3a2822',
  },
  tourist1: {
    group: 'tourist', isExtra: true, hair: 'ponytail', hairColor: 'blond', skin: 1, top: '#3f9a8a', hasShortSleeves: true,
    cut: 'shorts', bottom: '#e8d8b0', legs: 'bare', shoes: '#3a2822', isSlim: true,
    worn: [{ shape: 'backpack', colors: { 7: '#e8762a' } }],
  },
  tourist2: {
    group: 'tourist', isExtra: true, hair: 'short', hairColor: 'black', skin: 5, hat: { shape: 'cap', color: '#c8402c' },
    top: '#e8d23a', cut: 'trousers', bottom: '#8a6a4a', shoes: '#3a2822',
    worn: [{ shape: 'camera', colors: { K: '#2a2224', A: '#cfd4d8' } }],
  },
  tourist3: {
    group: 'tourist', isExtra: true, hair: 'long', hairColor: 'black', skin: 4,
    hat: { shape: 'panama', color: '#f4e6c4', band: '#1f7a6a' }, top: '#d8604a', hasShortSleeves: true, cut: 'dress',
    bottom: '#f0dcc0', legs: 'bare', shoes: '#3a2822', isSlim: true,
  },
  tourist4: {
    group: 'tourist', isExtra: true, hair: 'receding', hairColor: 'grey', skin: 1, top: '#4a78a8', hasShortSleeves: true,
    cut: 'shorts', bottom: '#d9c79c', legs: 'bare', shoes: '#3a2822', extraWidth: 1,
  },
  tourist5: {
    group: 'tourist', isExtra: true, hair: 'bob', hairColor: 'plum', skin: 2, top: '#a86a9a', belt: '#5e2a48', cut: 'coat',
    bottom: '#7a4a34', shoes: '#3a2822', isSlim: true, holds: { shape: 'suitcase', colors: { 7: '#c8602a' } },
  },
  tourist6: {
    group: 'tourist', isExtra: true, hair: 'short', hairColor: 'brown', skin: 3, hat: { shape: 'bucketHat', color: '#d9c79c' },
    top: '#7a9a3a', cut: 'trousers', bottom: '#5a4a3a', shoes: '#3a2822', worn: [{ shape: 'backpack', colors: { 7: '#3f6a9a' } }],
  },
  tourist7: {
    group: 'tourist', isExtra: true, hair: 'curls', hairColor: 'honey', skin: 2, top: '#fff0dc', open: { shirt: '#e0563a' },
    cut: 'skirt', bottom: '#e0563a', legs: 'bare', shoes: '#3a2822', isSlim: true,
  },
  tourist8: {
    group: 'tourist', isExtra: true, hair: 'short', hairColor: 'chestnut', skin: 1, hat: { shape: 'beret', color: '#8a2836' },
    top: '#c8a03a', cut: 'coat', bottom: '#3a3a44', shoes: '#3a2822', holds: { shape: 'suitcase', colors: { 7: '#6a3a8a' } },
  },
  tourist9: {
    group: 'tourist', isExtra: true, hair: 'bald', hairColor: 'black', skin: 3, beard: 'long', top: '#8ac0b0',
    open: { shirt: '#fff6e6' }, cut: 'trousers', bottom: '#4a4a5e', shoes: '#3a2822',
  },
  tourist10: {
    group: 'tourist', isExtra: true, hair: 'lowBun', hairColor: 'black', skin: 6, top: '#e89a3a', cut: 'gown', bottom: '#e89a3a',
    legs: 'bare', shoes: '#3a2822', isSlim: true, worn: [{ shape: 'pearls', colors: { A: '#fff0cf' } }],
  },
  retiree1: {
    group: 'retiree', isExtra: true, hair: 'short', hairColor: 'grey', skin: 3,
    hat: { shape: 'panama', color: '#e6d6b0', band: '#5a3420' }, top: '#5a7a9a', open: { shirt: '#f4ead2' }, cut: 'trousers',
    bottom: '#6a5a4a', shoes: '#3a2822', extraHeight: -2,
  },
  retiree2: {
    group: 'retiree', isExtra: true, hair: 'tightCurls', hairColor: 'silver', skin: 1, top: '#d86a7a', collar: '#fff3de',
    cut: 'skirt', bottom: '#6a5a78', legs: 'bare', shoes: '#3a2822', extraHeight: -2,
    holds: { shape: 'handbag', colors: { 7: '#4a3a5a' } },
  },
  retiree3: {
    group: 'retiree', isExtra: true, hair: 'crown', hairColor: 'white', skin: 5, top: '#a8a04a',
    open: { shirt: '#fff3de', tie: '#a8322e' }, cut: 'trousers', bottom: '#4a3a34', shoes: '#3a2822', extraHeight: -1,
    holds: { shape: 'cane', colors: { 7: '#c9a050' } },
  },
  retiree4: {
    group: 'retiree', isExtra: true, hair: 'lowBun', hairColor: 'grey', skin: 4, top: '#2f7a6a', shawl: { rows: 6, color: '#2f7a6a' },
    cut: 'dress', bottom: '#c8a86a', legs: '#4a3440', shoes: '#3a2822', extraHeight: -1,
  },
  retiree5: {
    group: 'retiree', isExtra: true, hair: 'receding', hairColor: 'white', skin: 2, glasses: '#b08058', top: '#f0e6d0',
    cut: 'trousers', bottom: '#3f4a5a', shoes: '#3a2822', extraWidth: 1, worn: [{ shape: 'braces', colors: { A: '#f0dcae' } }],
  },
  retiree6: {
    group: 'retiree', isExtra: true, hair: 'bob', hairColor: 'white', skin: 1, top: '#6a4a9a', cut: 'trousers', bottom: '#d8ccb4',
    shoes: '#3a2822', isSlim: true, extraHeight: -1, worn: [{ shape: 'pearls', colors: { A: '#fffaf0' } }],
  },
  retiree7: {
    group: 'retiree', isExtra: true, hair: 'short', hairColor: 'white', skin: 6, beard: 'short',
    hat: { shape: 'beret', color: '#2a2630' }, top: '#c8502e', cut: 'trousers', bottom: '#5a5a50', shoes: '#3a2822', extraHeight: -1,
  },
  retiree8: {
    group: 'retiree', isExtra: true, hair: 'topBun', hairColor: 'silver', skin: 2, top: '#e8d8c0',
    shawl: { rows: 5, color: '#a83a4a' }, cut: 'dress', bottom: '#a83a4a', legs: 'bare', shoes: '#3a2822', isSlim: true,
    extraHeight: -1,
  },
  student1: {
    group: 'student', isExtra: true, hair: 'ponytail', hairColor: 'black', skin: 3, top: '#e8602a', cut: 'trousers',
    bottom: '#3f5a8a', shoes: '#fff6e6', isSlim: true, worn: [{ shape: 'backpack', colors: { 7: '#2a2632' } }],
  },
  student2: {
    group: 'student', isExtra: true, hair: 'quiff', hairColor: 'blond', skin: 1, top: '#5a9a5a', cut: 'trousers', bottom: '#4a4450',
    shoes: '#e8452e', worn: [{ shape: 'headphones', colors: { A: '#fff6e6', K: '#2a2224' } }],
  },
  student3: {
    group: 'student', isExtra: true, hair: 'bob', hairColor: 'red', skin: 2, top: '#4a3a6a', open: { shirt: '#fff6e6' }, cut: 'skirt',
    bottom: '#c8a03a', legs: '#2a2632', shoes: '#3a2822', isSlim: true,
  },
  student4: {
    group: 'student', isExtra: true, hair: 'short', hairColor: 'black', skin: 5, hat: { shape: 'beanie', color: '#3f8fa0' },
    top: '#f0e6d0', cut: 'trousers', bottom: '#8a5a3a', shoes: '#fff6e6',
  },
  student5: {
    group: 'student', isExtra: true, hair: 'curls', hairColor: 'black', skin: 6, top: '#e8b8c8', cut: 'wide', bottom: '#4a6a5a',
    shoes: '#3a2822', jewel: '#f2c53a', isSlim: true,
  },
  student6: {
    group: 'student', isExtra: true, hair: 'looseTail', hairColor: 'brown', skin: 3, beard: 'goatee', top: '#a83a3a',
    open: { shirt: '#2a2632' }, cut: 'trousers', bottom: '#5a6478', shoes: '#3a2822',
  },
  student7: {
    group: 'student', isExtra: true, hair: 'short', hairColor: 'brown', skin: 4, hat: { shape: 'headscarf', color: '#6a3a8a' },
    top: '#d8c0e8', cut: 'wide', bottom: '#3a3a5a', shoes: '#3a2822', isSlim: true,
    worn: [{ shape: 'backpack', colors: { 7: '#e0a83a' } }],
  },
  student8: {
    group: 'student', isExtra: true, hair: 'short', hairColor: 'chestnut', skin: 1, hat: { shape: 'cap', color: '#2f5bd0' },
    top: '#e0c03a', cut: 'shorts', bottom: '#3f5a4a', legs: 'bare', shoes: '#fff6e6',
  },
  family1: {
    group: 'family', isExtra: true, hair: 'sleekBob', hairColor: 'chestnut', skin: 2, top: '#3f8a6a', cut: 'trousers',
    bottom: '#6a4a5a', shoes: '#3a2822', isSlim: true,
    worn: [{ shape: 'baby', colors: { 7: '#e8d8b8', H: '#8a5a38', h: '#5a3a28', S: '#f0b78e', s: '#b26b52' } }],
  },
  family2: {
    group: 'family', isExtra: true, hair: 'short', hairColor: 'black', skin: 6, beard: 'short', top: '#e8a03a', cut: 'trousers',
    bottom: '#4a4a5e', shoes: '#3a2822', extraWidth: 1,
  },
  family3: {
    group: 'family', isExtra: true, hair: 'long', hairColor: 'black', skin: 5, top: '#d86a8a', cut: 'trousers', bottom: '#3a4252',
    shoes: '#3a2822', isSlim: true, holds: { shape: 'tote', colors: { 7: '#e8d23a' } },
  },
  family4: {
    group: 'family', isExtra: true, hair: 'quiff', hairColor: 'chestnut', skin: 2, glasses: '#c8804a', top: '#5a8ac0',
    cut: 'trousers', bottom: '#8a7a5a', shoes: '#3a2822',
  },
  family5: {
    group: 'family', isExtra: true, hair: 'topBun', hairColor: 'blond', skin: 1, top: '#8a3a3a', cut: 'skirt', bottom: '#5a6a4a',
    legs: 'bare', shoes: '#3a2822', isSlim: true,
  },
  family6: {
    group: 'family', isExtra: true, hair: 'bald', hairColor: 'brown', skin: 2, beard: 'long', top: '#6a9a8a',
    open: { shirt: '#fff3de' }, cut: 'trousers', bottom: '#4a3a34', shoes: '#3a2822', extraWidth: 1,
  },
  artist1: {
    group: 'artist', isExtra: true, hair: 'braids', hairColor: 'black', skin: 4, top: '#fff0dc', bib: '#c8402c', cut: 'trousers',
    bottom: '#c8402c', shoes: '#3a2822', jewel: '#fff0dc', isSlim: true,
  },
  artist2: {
    group: 'artist', isExtra: true, hair: 'looseTail', hairColor: 'grey', skin: 1, beard: 'short', top: '#2f2a3a', cut: 'trousers',
    bottom: '#6a5a4a', shoes: '#3a2822', worn: [{ shape: 'scarf', colors: { 7: '#c8402c' } }],
  },
  artist3: {
    group: 'artist', isExtra: true, hair: 'short', hairColor: 'black', skin: 3, hat: { shape: 'beret', color: '#c8402c' },
    top: '#5a7aa8', cut: 'trousers', bottom: '#e0d2b4', shoes: '#3a2822', worn: [{ shape: 'scarf', colors: { 7: '#f2c53a' } }],
  },
  artist4: {
    group: 'artist', isExtra: true, hair: 'curls', hairColor: 'red', skin: 2, top: '#e8b03a', cut: 'gown', bottom: '#6a3a5a',
    legs: 'bare', shoes: '#3a2822', isSlim: true,
  },
  artist5: {
    group: 'artist', isExtra: true, hair: 'quiff', hairColor: 'silver', skin: 5, top: '#4a8a7a', bib: '#e6d6b8', apron: '#e6d6b8',
    cut: 'trousers', bottom: '#3a3038', shoes: '#3a2822',
  },
  artist6: {
    group: 'artist', isExtra: true, hair: 'bob', hairColor: 'black', skin: 6, glasses: '#e0a83a', top: '#d8d0c0', cut: 'wide',
    bottom: '#b85a2a', shoes: '#3a2822', isSlim: true,
  },
  staff1: {
    group: 'server', isExtra: true, hair: 'ponytail', hairColor: 'blond', skin: 2, top: '#2b2830', sleeves: '#fff6ea',
    collar: '#fff6ea', apron: '#fff6ea', cut: 'skirt', bottom: '#2b2830', legs: '#4b3140', shoes: '#3a2822', isSlim: true,
    worn: [{ shape: 'bowTie', colors: { A: '#1f7a50' } }],
  },
  staff2: {
    group: 'server', isExtra: true, hair: 'short', hairColor: 'black', skin: 5, hat: { shape: 'chefHat', color: '#fffaf0' },
    top: '#fff6ea', apron: '#d8d0c0', cut: 'trousers', bottom: '#4a4458', shoes: '#3a2822',
    worn: [{ shape: 'buttons', colors: { A: '#8a8494' } }],
  },
  staff3: {
    group: 'server', isExtra: true, hair: 'receding', hairColor: 'chestnut', skin: 1, beard: 'moustache', top: '#efe4d4',
    bib: '#6a2a3a', apron: '#6a2a3a', cut: 'trousers', bottom: '#3a3642', shoes: '#3a2822',
  },
  staff4: {
    group: 'clerk', isExtra: true, hair: 'topBun', hairColor: 'black', skin: 4, top: '#5a8a8a', hasShortSleeves: true,
    cut: 'trousers', bottom: '#5a8a8a', shoes: '#3a2822', isSlim: true,
  },
  staff5: {
    group: 'guard', isExtra: true, hair: 'short', hairColor: 'brown', skin: 2, hat: { shape: 'cap', color: '#2a3248' },
    top: '#3a4a6a', collar: '#fff3de', belt: '#16121a', cut: 'trousers', bottom: '#2a3248', shoes: '#3a2822',
    worn: [{ shape: 'buttons', colors: { A: '#d8d2c8' } }],
  },
  staff6: {
    group: 'technician', isExtra: true, hair: 'ponytail', hairColor: 'black', skin: 5, hat: { shape: 'hardHat', color: '#f2c53a' },
    top: '#4a5a6a', hasShortSleeves: true, bib: '#e0661e', cut: 'trousers', bottom: '#e0661e', shoes: '#3a2822', isSlim: true,
    worn: [{ shape: 'toolBelt', colors: { 7: '#8a5a28' } }], holds: { shape: 'toolbox', colors: { A: '#a8322e' } },
  },
  staff7: {
    group: 'technician', isExtra: true, hair: 'bald', hairColor: 'grey', skin: 1, beard: 'long', hat: { shape: 'hardHat', color: '#f2c53a' },
    top: '#e0661e', sleeves: '#4a5a6a', belt: '#3a2822', cut: 'trousers', bottom: '#e0661e', shoes: '#2b1a16', extraWidth: 1,
    holds: { shape: 'toolbox', colors: { A: '#a8322e' } },
  },
  staff8: {
    group: 'server', isExtra: true, hair: 'lowBun', hairColor: 'red', skin: 1, hat: { shape: 'chefHat', color: '#fffaf0' },
    top: '#fff6ea', apron: '#a8322e', cut: 'trousers', bottom: '#3a3642', shoes: '#3a2822', isSlim: true,
    worn: [{ shape: 'buttons', colors: { A: '#a8322e' } }],
  },
  staff9: {
    group: 'cleaner', isExtra: true, hair: 'short', hairColor: 'chestnut', skin: 2, top: '#3f6f8a', hasShortSleeves: true, collar: '#fff8ee',
    apron: '#fff8ee', cut: 'trousers', bottom: '#2f5468', shoes: '#fff6ea', holds: { shape: 'broom' },
  },
  staff10: {
    group: 'guard', isExtra: true, hair: 'ponytail', hairColor: 'blond', skin: 2, hat: { shape: 'cap', color: '#2a3248' },
    top: '#3a4a6a', collar: '#fff3de', belt: '#16121a', cut: 'trousers', bottom: '#2a3248', shoes: '#16121a', isSlim: true,
    worn: [{ shape: 'buttons', colors: { A: '#d8d2c8' } }],
  },
  receptionist1: {
    group: 'receptionist', isExtra: true, hair: 'topBun', hairColor: 'chestnut', skin: 5, top: '#b3202e', collar: '#f2c25a', cuffs: '#f2c25a', belt: '#f2c25a',
    cut: 'skirt', bottom: '#2c2a3a', legs: '#4b3140', shoes: '#17131a', isSlim: true, worn: [{ shape: 'buttons', colors: { A: '#f2c25a' } }],
  },
  receptionist2: {
    group: 'receptionist', isExtra: true, hair: 'quiff', hairColor: 'honey', skin: 1, beard: 'moustache', top: '#b3202e', collar: '#f2c25a', cuffs: '#f2c25a',
    belt: '#f2c25a', cut: 'trousers', bottom: '#2c2a3a', shoes: '#17131a', worn: [{ shape: 'buttons', colors: { A: '#f2c25a' } }],
  },
  clerk1: {
    group: 'clerk', isExtra: true, hair: 'sleekBob', hairColor: 'chestnut', skin: 2, top: '#2f7f7a', sleeves: '#fff6e6', collar: '#fff6e6',
    cut: 'skirt', bottom: '#2a3f48', legs: '#4b3140', shoes: '#241a1c', isSlim: true, worn: [{ shape: 'bowTie', colors: { A: '#f2c25a' } }],
  },
  clerk2: {
    group: 'clerk', isExtra: true, hair: 'short', hairColor: 'black', skin: 6, beard: 'short', top: '#2f7f7a', sleeves: '#fff6e6', collar: '#fff6e6',
    cut: 'trousers', bottom: '#2a3f48', shoes: '#241a1c', worn: [{ shape: 'bowTie', colors: { A: '#f2c25a' } }],
  },
  clerk3: {
    group: 'clerk', isExtra: true, hair: 'curls', hairColor: 'red', skin: 1, glasses: '#c8804a', top: '#2f7f7a', sleeves: '#fff6e6', collar: '#fff6e6',
    cut: 'trousers', bottom: '#2a3f48', shoes: '#241a1c', worn: [{ shape: 'bowTie', colors: { A: '#f2c25a' } }],
  },
  staff11: {
    group: 'cleaner', isExtra: true, hair: 'short', hairColor: 'black', skin: 3, hat: { shape: 'bandana', color: '#fff8ee' }, top: '#3f6f8a',
    collar: '#fff8ee', apron: '#fff8ee', cut: 'trousers', bottom: '#2f5468', shoes: '#1b161c', gloves: '#e8b93a', isSlim: true,
    holds: { shape: 'broom' },
  },
  baker1: {
    group: 'clerk', room: 'bakery', isExtra: true, hair: 'topBun', hairColor: 'honey', skin: 2, hat: { shape: 'kerchief', color: '#d8572e', band: '#fff0cf' },
    top: '#fff6ea', hasShortSleeves: true, bib: '#d79b2f', apron: '#d79b2f', cut: 'skirt', bottom: '#8a5630', legs: '#5a4038', shoes: '#3a2822', isSlim: true,
  },
  baker2: {
    group: 'clerk', room: 'bakery', isExtra: true, hair: 'short', hairColor: 'black', skin: 5, beard: 'moustache', hat: { shape: 'beret', color: '#fffaf0' },
    top: '#fff6ea', bib: '#d79b2f', apron: '#d79b2f', cut: 'trousers', bottom: '#8a7a64', shoes: '#3a2822', extraWidth: 1,
  },
  baker3: {
    group: 'clerk', room: 'bakery', isExtra: true, hair: 'curls', hairColor: 'brown', skin: 3, glasses: '#c8804a', hat: { shape: 'bandana', color: '#fffaf0' },
    top: '#fff6ea', bib: '#d8572e', apron: '#d8572e', cut: 'trousers', bottom: '#5a4a44', shoes: '#3a2822',
  },
  carer1: {
    group: 'clerk', room: 'clinic', isExtra: true, hair: 'lowBun', hairColor: 'black', skin: 4, glasses: '#e0b050', top: '#fffaf0', cuffs: '#e6e2d4',
    open: { shirt: '#5fae92', rows: 5 }, cut: 'coat', bottom: '#4a5a54', shoes: '#fff6e6', isSlim: true,
  },
  carer2: {
    group: 'clerk', room: 'clinic', isExtra: true, hair: 'receding', hairColor: 'grey', skin: 1, beard: 'short', top: '#fffaf0', cuffs: '#e6e2d4',
    open: { shirt: '#fff3de', tie: '#2f7d5e', rows: 5 }, cut: 'coat', bottom: '#4a4a44', shoes: '#4a281c',
  },
  carer3: {
    group: 'clerk', room: 'clinic', isExtra: true, hair: 'quiff', hairColor: 'chestnut', skin: 3, top: '#8fd0b0', collar: '#fffaf0', hasShortSleeves: true,
    cut: 'trousers', bottom: '#fffaf0', shoes: '#fff6e6',
  },
  usher1: {
    group: 'clerk', room: 'cinema', isExtra: true, hair: 'bob', hairColor: 'black', skin: 2, hat: { shape: 'pillbox', color: '#c8342e' }, top: '#8a2436', collar: '#f2c25a', cuffs: '#f2c25a',
    belt: '#f2c25a', cut: 'skirt', bottom: '#8a2436', legs: '#4b3140', shoes: '#1b161c', isSlim: true, worn: [{ shape: 'buttons', colors: { A: '#f2c25a' } }],
  },
  usher2: {
    group: 'clerk', room: 'cinema', isExtra: true, hair: 'short', hairColor: 'chestnut', skin: 5, hat: { shape: 'pillbox', color: '#c8342e' }, top: '#8a2436', collar: '#f2c25a', cuffs: '#f2c25a',
    cut: 'trousers', bottom: '#2a2228', shoes: '#1b161c', worn: [{ shape: 'buttons', colors: { A: '#f2c25a' } }],
  },
  usher3: {
    group: 'clerk', room: 'cinema', isExtra: true, hair: 'ponytail', hairColor: 'red', skin: 1, hat: { shape: 'pillbox', color: '#c8342e' }, top: '#fff3de', open: { shirt: '#fff3de', tie: '#8a2436', rows: 14 },
    apron: '#8a2436', cut: 'trousers', bottom: '#2a2228', shoes: '#1b161c', isSlim: true,
  },
  usher4: {
    group: 'clerk', room: 'cinema', isExtra: true, hair: 'quiff', hairColor: 'black', skin: 3, glasses: '#c8804a', top: '#8a2436', open: { shirt: '#fff3de', tie: '#2a2228' }, cut: 'trousers', bottom: '#2a2228', shoes: '#1b161c',
  },
  usher5: {
    group: 'clerk', room: 'cinema', isExtra: true, hair: 'curls', hairColor: 'black', skin: 6, hat: { shape: 'pillbox', color: '#c8342e' }, top: '#8a2436', collar: '#f2c25a', cuffs: '#f2c25a', belt: '#f2c25a',
    cut: 'trousers', bottom: '#8a2436', shoes: '#1b161c', isSlim: true, worn: [{ shape: 'buttons', colors: { A: '#f2c25a' } }],
  },
  lifeguard1: {
    group: 'clerk', room: 'pool', isExtra: true, hair: 'ponytail', hairColor: 'blond', skin: 3, hat: { shape: 'cap', color: '#e04a35' }, top: '#e8b52e', collar: '#e04a35', hasShortSleeves: true,
    cut: 'shorts', bottom: '#e04a35', legs: 'bare', shoes: '#fff6e6', isSlim: true,
  },
  lifeguard2: {
    group: 'clerk', room: 'pool', isExtra: true, hair: 'short', hairColor: 'black', skin: 6, hat: { shape: 'cap', color: '#e04a35' }, top: '#e8b52e', collar: '#e04a35', hasShortSleeves: true,
    cut: 'shorts', bottom: '#e04a35', legs: 'bare', shoes: '#fff6e6',
  },
  lifeguard3: {
    group: 'clerk', room: 'pool', isExtra: true, hair: 'bald', hairColor: 'grey', skin: 1, beard: 'moustache', top: '#e8b52e', collar: '#e04a35', hasShortSleeves: true, cut: 'shorts', bottom: '#e04a35',
    legs: 'bare', shoes: '#fff6e6', extraWidth: 1,
  },
  lifeguard4: {
    group: 'clerk', room: 'pool', isExtra: true, hair: 'topBun', hairColor: 'black', skin: 4, top: '#fff6e6', collar: '#e04a35', hasShortSleeves: true, cut: 'trousers', bottom: '#e04a35', shoes: '#fff6e6', isSlim: true,
  },
  lifeguard5: {
    group: 'clerk', room: 'pool', isExtra: true, hair: 'quiff', hairColor: 'chestnut', skin: 2, glasses: '#2a2224', top: '#e8b52e', collar: '#e04a35', hasShortSleeves: true, cut: 'trousers', bottom: '#e04a35', shoes: '#fff6e6',
  },
  seller1: {
    group: 'clerk', room: 'departmentStore', isExtra: true, hair: 'topBun', hairColor: 'blond', skin: 2, top: '#2a2428', collar: '#fff3de', cuffs: '#fff3de', cut: 'dress', bottom: '#2a2428', legs: '#4b3140', shoes: '#16121a',
    isSlim: true, worn: [{ shape: 'pearls', colors: { A: '#fffaf0' } }],
  },
  seller2: {
    group: 'clerk', room: 'departmentStore', isExtra: true, hair: 'quiff', hairColor: 'black', skin: 5, top: '#2a2428', open: { shirt: '#fff3de', tie: '#d8574a' }, cut: 'trousers', bottom: '#4a4450', shoes: '#16121a',
  },
  seller3: {
    group: 'clerk', room: 'departmentStore', isExtra: true, hair: 'sleekBob', hairColor: 'red', skin: 1, top: '#2a2428', collar: '#d8574a', cuffs: '#d8574a', belt: '#d8574a', cut: 'skirt', bottom: '#2a2428', legs: '#4b3140',
    shoes: '#16121a', isSlim: true,
  },
  seller4: {
    group: 'clerk', room: 'departmentStore', isExtra: true, hair: 'receding', hairColor: 'grey', skin: 3, beard: 'moustache', top: '#2a2428', open: { shirt: '#fff3de', tie: '#d9a23a' }, cut: 'trousers', bottom: '#4a4450', shoes: '#16121a',
    extraWidth: 1,
  },
  seller5: {
    group: 'clerk', room: 'departmentStore', isExtra: true, hair: 'braids', hairColor: 'black', skin: 6, top: '#2a2428', collar: '#fff3de', cuffs: '#fff3de', cut: 'wide', bottom: '#2a2428', shoes: '#16121a', isSlim: true,
    jewel: '#f2c25a',
  },
  museumGuard1: {
    group: 'clerk', room: 'museum', isExtra: true, hair: 'short', hairColor: 'grey', skin: 2, beard: 'moustache', hat: { shape: 'cap', color: '#24443a' }, top: '#2f5a4a', collar: '#fff3de', cuffs: '#f2c25a',
    cut: 'trousers', bottom: '#24443a', shoes: '#16121a', worn: [{ shape: 'buttons', colors: { A: '#f2c25a' } }],
  },
  museumGuard2: {
    group: 'clerk', room: 'museum', isExtra: true, hair: 'lowBun', hairColor: 'black', skin: 4, hat: { shape: 'cap', color: '#24443a' }, top: '#2f5a4a', collar: '#fff3de', cuffs: '#f2c25a', cut: 'skirt', bottom: '#24443a',
    legs: '#4b3140', shoes: '#16121a', isSlim: true, worn: [{ shape: 'buttons', colors: { A: '#f2c25a' } }],
  },
  museumGuard3: {
    group: 'clerk', room: 'museum', isExtra: true, hair: 'curls', hairColor: 'brown', skin: 1, glasses: '#c8804a', top: '#2f5a4a', open: { shirt: '#fff3de', tie: '#f2c25a' }, cut: 'trousers', bottom: '#5a4a3a', shoes: '#16121a',
  },
  museumGuard4: {
    group: 'clerk', room: 'museum', isExtra: true, hair: 'short', hairColor: 'black', skin: 6, hat: { shape: 'cap', color: '#24443a' }, top: '#2f5a4a', collar: '#fff3de', cuffs: '#f2c25a', cut: 'trousers', bottom: '#24443a',
    shoes: '#16121a', extraWidth: 1, worn: [{ shape: 'buttons', colors: { A: '#f2c25a' } }],
  },
  museumGuard5: {
    group: 'clerk', room: 'museum', isExtra: true, hair: 'bob', hairColor: 'red', skin: 1, top: '#2f5a4a', collar: '#fff3de', cuffs: '#f2c25a', cut: 'trousers', bottom: '#24443a', shoes: '#16121a', isSlim: true,
    worn: [{ shape: 'buttons', colors: { A: '#f2c25a' } }],
  },
}

export const CHILDREN: Readonly<Record<string, Child>> = {
  redDress: {
    group: 'family', head: 'ponytail', body: 'dress', skin: 3, hairColor: 'chestnut', top: '#e04a35', collar: '#fff0cf',
    bottom: '#4a3a44', shoes: '#fff0cf',
  },
  redCap: {
    group: 'family', head: 'cap', body: 'shorts', skin: 2, hairColor: 'blond', hat: '#e8452e', top: '#2f9a6a', bottom: '#c9a86a',
    shoes: '#fff6e6', backpack: '#e8a62e',
  },
  toddler: {
    group: 'family', head: 'short', body: 'romper', skin: 4, hairColor: 'brown', top: '#f0b83a', bottom: '#f0b83a', shoes: '#fff6e6',
    accent: '#a8703e',
  },
  raincoat: {
    group: 'family', head: 'hood', body: 'raincoat', skin: 1, hairColor: 'red', hat: '#f2b81e', top: '#f2b81e', bottom: '#5a4a6a',
    shoes: '#2f7a9a',
  },
  braidedGirl: {
    group: 'family', head: 'braids', body: 'dress', skin: 6, hairColor: 'black', top: '#6a4ab0', collar: '#f2c53a', bottom: '#f2c53a',
    shoes: '#d8323a', accent: '#f2c53a',
  },
}
