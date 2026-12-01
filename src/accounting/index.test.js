'use strict';

const assert = require('node:assert/strict');
const { PassThrough } = require('node:stream');
const test = require('node:test');

const {
  INITIAL_BALANCE_CENTS,
  MAX_BALANCE_CENTS,
  StudentAccount,
  formatAmount,
  parseAmount,
  runAccountingApp,
} = require('./index');

async function runWithInput(script) {
  const input = new PassThrough();
  const output = new PassThrough();
  let transcript = '';

  output.on('data', (chunk) => {
    transcript += chunk.toString();
  });
  input.end(script);

  const account = await runAccountingApp({ input, output });
  return { transcript, balanceCents: account.balanceCents };
}

test('TC-001 displays the complete account menu and choice prompt', async () => {
  const { transcript } = await runWithInput('4\n');

  assert.match(transcript, /Account Management System/);
  assert.match(transcript, /1\. View Balance/);
  assert.match(transcript, /2\. Credit Account/);
  assert.match(transcript, /3\. Debit Account/);
  assert.match(transcript, /4\. Exit/);
  assert.match(transcript, /Enter your choice \(1-4\):/);
});

test('TC-002 rejects an invalid numeric menu choice and keeps the balance unchanged', async () => {
  const { transcript, balanceCents } = await runWithInput('5\n1\n4\n');

  assert.match(transcript, /Invalid choice, please select 1-4\./);
  assert.match(transcript, /Current balance: 1000\.00/);
  assert.equal((transcript.match(/Account Management System/g) ?? []).length, 3);
  assert.equal(balanceCents, INITIAL_BALANCE_CENTS);
});

test('TC-003 displays the initial balance', async () => {
  const { transcript, balanceCents } = await runWithInput('1\n4\n');

  assert.match(transcript, /Current balance: 1000\.00/);
  assert.equal(balanceCents, INITIAL_BALANCE_CENTS);
});

test('TC-004 credits an amount and displays the updated balance', async () => {
  const { transcript, balanceCents } = await runWithInput('2\n125.50\n1\n4\n');

  assert.match(transcript, /Amount credited\. New balance: 1125\.50/);
  assert.match(transcript, /Current balance: 1125\.50/);
  assert.equal(balanceCents, 112_550);
});

test('TC-005 applies multiple credits in the same run', async () => {
  const { transcript, balanceCents } = await runWithInput('2\n10.00\n2\n2.00\n1\n4\n');

  assert.match(transcript, /Current balance: 1012\.00/);
  assert.equal(balanceCents, 101_200);
});

test('TC-006 debits an amount smaller than the available balance', async () => {
  const { transcript, balanceCents } = await runWithInput('3\n250.00\n1\n4\n');

  assert.match(transcript, /Amount debited\. New balance: 750\.00/);
  assert.match(transcript, /Current balance: 750\.00/);
  assert.equal(balanceCents, 75_000);
});

test('TC-007 allows a debit equal to the full balance', async () => {
  const { transcript, balanceCents } = await runWithInput('3\n1000.00\n1\n4\n');

  assert.match(transcript, /Amount debited\. New balance: 0\.00/);
  assert.match(transcript, /Current balance: 0\.00/);
  assert.equal(balanceCents, 0);
});

test('TC-008 rejects a debit above the balance without changing it', async () => {
  const { transcript, balanceCents } = await runWithInput('3\n1000.01\n1\n4\n');

  assert.match(transcript, /Insufficient funds for this debit\./);
  assert.match(transcript, /Current balance: 1000\.00/);
  assert.equal(balanceCents, INITIAL_BALANCE_CENTS);
});

test('TC-009 allows a valid debit after an insufficient-funds attempt', async () => {
  const { transcript, balanceCents } = await runWithInput('3\n1000.01\n3\n10.00\n1\n4\n');

  assert.match(transcript, /Insufficient funds for this debit\./);
  assert.match(transcript, /Amount debited\. New balance: 990\.00/);
  assert.match(transcript, /Current balance: 990\.00/);
  assert.equal(balanceCents, 99_000);
});

test('TC-010 accepts a zero-value credit without changing the balance', async () => {
  const { transcript, balanceCents } = await runWithInput('2\n0.00\n1\n4\n');

  assert.match(transcript, /Amount credited\. New balance: 1000\.00/);
  assert.match(transcript, /Current balance: 1000\.00/);
  assert.equal(balanceCents, INITIAL_BALANCE_CENTS);
});

test('TC-011 accepts a zero-value debit without changing the balance', async () => {
  const { transcript, balanceCents } = await runWithInput('3\n0.00\n1\n4\n');

  assert.match(transcript, /Amount debited\. New balance: 1000\.00/);
  assert.match(transcript, /Current balance: 1000\.00/);
  assert.equal(balanceCents, INITIAL_BALANCE_CENTS);
});

test('TC-012 preserves cents through credit and debit operations', async () => {
  const { transcript, balanceCents } = await runWithInput('2\n0.01\n3\n0.01\n1\n4\n');

  assert.match(transcript, /Amount credited\. New balance: 1000\.01/);
  assert.match(transcript, /Amount debited\. New balance: 1000\.00/);
  assert.match(transcript, /Current balance: 1000\.00/);
  assert.equal(balanceCents, INITIAL_BALANCE_CENTS);
});

test('TC-013 retains balance changes across operations until exit', async () => {
  const { transcript, balanceCents } = await runWithInput('2\n20.00\n1\n3\n5.00\n1\n4\n');

  assert.match(transcript, /Current balance: 1020\.00/);
  assert.match(transcript, /Amount debited\. New balance: 1015\.00/);
  assert.match(transcript, /Current balance: 1015\.00/);
  assert.equal(balanceCents, 101_500);
});

test('TC-014 starts a fresh application run with the initial balance', async () => {
  await runWithInput('2\n20.00\n4\n');
  const { transcript, balanceCents } = await runWithInput('1\n4\n');

  assert.match(transcript, /Current balance: 1000\.00/);
  assert.equal(balanceCents, INITIAL_BALANCE_CENTS);
});

test('TC-015 exits with a goodbye message and does not redisplay the menu', async () => {
  const { transcript } = await runWithInput('4\n');

  assert.match(transcript, /Exiting the program\. Goodbye!/);
  assert.equal((transcript.match(/Account Management System/g) ?? []).length, 1);
});

test('TC-016 rejects a non-numeric menu choice and continues', async () => {
  const { transcript, balanceCents } = await runWithInput('abc\n1\n4\n');

  assert.match(transcript, /Invalid choice, please select 1-4\./);
  assert.match(transcript, /Current balance: 1000\.00/);
  assert.equal(balanceCents, INITIAL_BALANCE_CENTS);
});

test('TC-017 rejects negative credit and debit amounts without changing the balance', async () => {
  const { transcript, balanceCents } = await runWithInput('2\n-1.00\n3\n-1.00\n1\n4\n');

  assert.equal((transcript.match(/Invalid amount\./g) ?? []).length, 2);
  assert.match(transcript, /Current balance: 1000\.00/);
  assert.equal(balanceCents, INITIAL_BALANCE_CENTS);
});

test('TC-018 rejects malformed and out-of-range amounts without changing the balance', async () => {
  const { transcript, balanceCents } = await runWithInput('2\nnot-a-number\n2\n1000000.00\n1\n4\n');

  assert.equal((transcript.match(/Invalid amount\./g) ?? []).length, 2);
  assert.match(transcript, /Current balance: 1000\.00/);
  assert.equal(balanceCents, INITIAL_BALANCE_CENTS);
});

test('TC-019 can reach the maximum representable balance', async () => {
  const { transcript, balanceCents } = await runWithInput('2\n998999.99\n1\n4\n');

  assert.match(transcript, /Amount credited\. New balance: 999999\.99/);
  assert.match(transcript, /Current balance: 999999\.99/);
  assert.equal(balanceCents, MAX_BALANCE_CENTS);
});

test('TC-020 rejects a credit above the maximum balance without corrupting it', async () => {
  const { transcript, balanceCents } = await runWithInput('2\n998999.99\n2\n0.01\n1\n4\n');

  assert.match(transcript, /Amount credited\. New balance: 999999\.99/);
  assert.match(transcript, /Credit would exceed the maximum balance of 999999\.99\./);
  assert.match(transcript, /Current balance: 999999\.99/);
  assert.equal(balanceCents, MAX_BALANCE_CENTS);
});

test('account arithmetic uses integer cents and rejects an overflow atomically', () => {
  const account = new StudentAccount();

  assert.equal(account.balanceCents, INITIAL_BALANCE_CENTS);
  assert.equal(parseAmount('125.50'), 12_550);
  assert.equal(formatAmount(account.balanceCents), '1000.00');
  assert.equal(account.credit(MAX_BALANCE_CENTS - INITIAL_BALANCE_CENTS), true);
  assert.equal(account.balanceCents, MAX_BALANCE_CENTS);
  assert.equal(account.credit(1), false);
  assert.equal(account.balanceCents, MAX_BALANCE_CENTS);
});
