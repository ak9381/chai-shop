'use strict';

// The menu. Prices are in paise (100 paise = 1 rupee) so money stays in whole numbers.
const MENU = Object.freeze([
  { id: 'masala', name: 'Masala chai', pricePaise: 4000, note: 'Ginger, cardamom, clove' },
  { id: 'ginger', name: 'Adrak chai', pricePaise: 3500, note: 'Fresh ginger, strong' },
  { id: 'elaichi', name: 'Elaichi chai', pricePaise: 3500, note: 'Green cardamom' },
  { id: 'kashmiri', name: 'Kashmiri kahwa', pricePaise: 6000, note: 'Saffron, almond, green tea' },
  { id: 'lemon', name: 'Lemon tea', pricePaise: 3000, note: 'No milk, a little honey' },
]);

function findItem(id) {
  return MENU.find((item) => item.id === id) || null;
}

module.exports = { MENU, findItem };
