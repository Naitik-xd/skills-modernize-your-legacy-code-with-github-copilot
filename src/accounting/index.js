'use strict';

const readline = require('node:readline');

const INITIAL_BALANCE_CENTS = 100_000;
const MAX_BALANCE_CENTS = 99_999_999;

class StudentAccount {
  #balanceCents = INITIAL_BALANCE_CENTS;

  get balanceCents() {
    return this.#balanceCents;
  }

  credit(amountCents) {
    assertValidAmount(amountCents);

    if (this.#balanceCents + amountCents > MAX_BALANCE_CENTS) {
      return false;
    }

    this.#balanceCents += amountCents;
    return true;
  }

  debit(amountCents) {
    assertValidAmount(amountCents);

    if (amountCents > this.#balanceCents) {
      return false;
    }

    this.#balanceCents -= amountCents;
    return true;
  }
}

function assertValidAmount(amountCents) {
  if (
    !Number.isSafeInteger(amountCents)
    || amountCents < 0
    || amountCents > MAX_BALANCE_CENTS
  ) {
    throw new RangeError('Amount must be between 0.00 and 999999.99.');
  }
}

function parseAmount(input) {
  const match = /^(\d{1,6})(?:\.(\d{1,2}))?$/.exec(input.trim());
  if (!match) {
    return null;
  }

  const whole = Number(match[1]);
  const fraction = Number((match[2] ?? '').padEnd(2, '0'));
  const amountCents = whole * 100 + fraction;

  return amountCents <= MAX_BALANCE_CENTS ? amountCents : null;
}

function formatAmount(amountCents) {
  const whole = Math.floor(amountCents / 100);
  const fraction = String(amountCents % 100).padStart(2, '0');
  return `${whole}.${fraction}`;
}

function displayMenu(output) {
  output.write('--------------------------------\n');
  output.write('Account Management System\n');
  output.write('1. View Balance\n');
  output.write('2. Credit Account\n');
  output.write('3. Debit Account\n');
  output.write('4. Exit\n');
  output.write('--------------------------------\n');
  output.write('Enter your choice (1-4): ');
}

async function runAccountingApp({ input = process.stdin, output = process.stdout } = {}) {
  const reader = readline.createInterface({ input, crlfDelay: Infinity });
  const lines = reader[Symbol.asyncIterator]();
  const account = new StudentAccount();
  let running = true;

  async function prompt(promptText) {
    output.write(promptText);
    const { value, done } = await lines.next();
    return done ? null : value.trim();
  }

  try {
    while (running) {
      displayMenu(output);
      const choice = await lines.next();

      if (choice.done) {
        break;
      }

      switch (choice.value.trim()) {
        case '1':
          output.write(`Current balance: ${formatAmount(account.balanceCents)}\n`);
          break;
        case '2': {
          const inputAmount = await prompt('Enter credit amount: ');
          if (inputAmount === null) {
            running = false;
            break;
          }

          const amountCents = parseAmount(inputAmount);
          if (amountCents === null) {
            output.write('Invalid amount. Enter a non-negative amount with up to 6 digits before the decimal point and up to 2 decimal places.\n');
          } else if (!account.credit(amountCents)) {
            output.write('Credit would exceed the maximum balance of 999999.99.\n');
          } else {
            output.write(`Amount credited. New balance: ${formatAmount(account.balanceCents)}\n`);
          }
          break;
        }
        case '3': {
          const inputAmount = await prompt('Enter debit amount: ');
          if (inputAmount === null) {
            running = false;
            break;
          }

          const amountCents = parseAmount(inputAmount);
          if (amountCents === null) {
            output.write('Invalid amount. Enter a non-negative amount with up to 6 digits before the decimal point and up to 2 decimal places.\n');
          } else if (!account.debit(amountCents)) {
            output.write('Insufficient funds for this debit.\n');
          } else {
            output.write(`Amount debited. New balance: ${formatAmount(account.balanceCents)}\n`);
          }
          break;
        }
        case '4':
          output.write('Exiting the program. Goodbye!\n');
          running = false;
          break;
        default:
          output.write('Invalid choice, please select 1-4.\n');
      }
    }
  } finally {
    reader.close();
  }

  return account;
}

if (require.main === module) {
  runAccountingApp().catch((error) => {
    process.stderr.write(`Unable to run the accounting application: ${error.message}\n`);
    process.exitCode = 1;
  });
}

module.exports = {
  INITIAL_BALANCE_CENTS,
  MAX_BALANCE_CENTS,
  StudentAccount,
  formatAmount,
  parseAmount,
  runAccountingApp,
};
