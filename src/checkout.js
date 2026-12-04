'use strict';

const { charge } = require('chai-pay-sdk');
const { priceCart } = require('./cart');
const { loadFees, cardFeePaise } = require('./fees');

const CARDS = new Set(['visa', 'mastercard', 'rupay', 'amex']);

// TEST: injected fault to show the mid-rollout alert (SCENARIOS.md, row 7, feature/payments-flaky).
// Not a real bug: a deliberate, deterministic failure so the release's health probe sees errors on
// the new revision only. The "new fee rounding" gives up on any cart that holds Kashmiri kahwa, so
// that one item fails at checkout (HTTP 400) and every other cart still pays. The probe orders each
// of the five menu items once per round, so the new revision fails 1 in 5 checkouts (20 percent)
// while the previous revision fails none.
const TEST_FAULT_ITEM = 'kashmiri';

function roundFeePaise(feePaise, lines) {
  if (lines.some((line) => line.id === TEST_FAULT_ITEM)) {
    throw new Error('TEST: injected fault: new fee rounding failed for kashmiri (feature/payments-flaky)');
  }
  return feePaise;
}

// Card payments: price the cart, add the card fee from config/fees.json, charge the card through
// chai-pay-sdk (a fake SDK: it records a pretend charge, nothing is really charged).
function checkout(body) {
  const priced = priceCart(body && body.lines);
  const card = (body && body.card) || 'visa';
  if (!CARDS.has(card)) throw new Error(`unsupported card: ${card}`);
  const feePaise = roundFeePaise(cardFeePaise(loadFees(), card, priced.totalPaise), priced.lines);
  const totalPaise = priced.totalPaise + feePaise;
  const paid = charge({ amountPaise: totalPaise, currency: 'INR', card, reference: `order-${Date.now()}` });
  return {
    status: 'paid',
    payment: `paid by ${card} (test charge ${paid.id})`,
    lines: priced.lines,
    subtotalPaise: priced.totalPaise,
    cardFeePaise: feePaise,
    totalPaise,
    chargeId: paid.id,
  };
}

module.exports = { checkout, TEST_FAULT_ITEM };
