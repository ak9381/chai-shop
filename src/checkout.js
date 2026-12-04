'use strict';

const { charge } = require('chai-pay-sdk');
const moment = require('moment');
const { priceCart } = require('./cart');
const { loadFees, cardFeePaise } = require('./fees');

const CARDS = new Set(['visa', 'mastercard', 'rupay', 'amex']);

// The receipt line printed under the order: shop time (IST), e.g. "4 Dec 2026, 6:42 pm".
function receiptTime(now = new Date()) {
  return moment(now).utcOffset(330).format('D MMM YYYY, h:mm a');
}

// Card payments: price the cart, add the card fee from config/fees.json, charge the card through
// chai-pay-sdk (a fake SDK: it records a pretend charge, nothing is really charged).
function checkout(body) {
  const priced = priceCart(body && body.lines);
  const card = (body && body.card) || 'visa';
  if (!CARDS.has(card)) throw new Error(`unsupported card: ${card}`);
  const feePaise = cardFeePaise(loadFees(), card, priced.totalPaise);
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
    receipt: `Chai Shop, paid ${receiptTime()}`,
  };
}

module.exports = { checkout, receiptTime };
