// Testdaten: eine Werkzeug-Eingabe, wie Claude sie für add_recipe liefert.
export const NEGRONI = {
  name: 'Negroni', category: 'Short Drink', variationOf: null, color: '#B3261E', accent: '#FF9C8A',
  glass: { type: 'tumbler', name: 'Tumbler', chill: false, chillNote: 'Nicht nötig.' },
  ice: 'Großer Eiswürfel', method: 'Gerührt',
  art: { garnish: ['orange-zest'], inside: [], texture: 'clear', ice: 'cubes', fill: 0.6, foam: null, layer: null },
  ingredients: [
    { name: 'Gin', amount: 1, amountMax: null, unit: 'oz', note: null, optional: false, garnish: false, bottleSizeCl: 70 },
    { name: 'Campari', amount: 3, amountMax: null, unit: 'cl', note: null, optional: false, garnish: false, bottleSizeCl: 70 },
    { name: 'Roter Wermut', amount: 3, amountMax: null, unit: 'cl', note: null, optional: false, garnish: false, bottleSizeCl: 75 },
    { name: 'Orangenzeste', amount: 1, amountMax: null, unit: '', note: null, optional: false, garnish: true, bottleSizeCl: null },
  ],
  steps: [
    { title: 'Rührglas', text: '{{0}}, {{1}} und {{2}} ins Rührglas geben.', timer: null },
    { title: 'Rühren', text: 'Mit Eis kalt rühren.', timer: 25 },
    { title: 'Abseihen', text: 'Auf einen großen Eiswürfel abseihen.', timer: null },
  ],
  garnish: { text: 'Orangenzeste', how: 'Über dem Glas ausdrücken.', options: [] },
  tips: ['Zu gleichen Teilen – das ist der ganze Trick.'],
};
