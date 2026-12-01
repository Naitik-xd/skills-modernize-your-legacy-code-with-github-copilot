# COBOL Student Account System

This application is a simple interactive account-management system for student accounts. It provides a text menu for viewing a balance, crediting an account, and debiting an account.

## COBOL files

### `main.cob`

`main.cob` is the application entry point. It:

- Displays the Account Management System menu.
- Accepts a menu choice from the user.
- Calls `Operations` with an operation code for viewing the balance, crediting the account, debiting the account, or exiting.
- Repeats the menu until the user selects Exit.

### `operations.cob`

`operations.cob` contains the account operation logic. It accepts one operation code from `main.cob` and implements:

- `TOTAL `: calls `DataProgram` to read the stored balance and displays it.
- `CREDIT`: prompts for an amount, reads the stored balance, adds the amount, writes the new balance, and displays the result.
- `DEBIT `: prompts for an amount, reads the stored balance, subtracts the amount only when sufficient funds are available, writes the new balance, and displays the result.

When a debit exceeds the available balance, the program displays `Insufficient funds for this debit.` and leaves the balance unchanged.

### `data.cob`

`data.cob` manages the application's in-memory account balance. It exposes `READ` and `WRITE` operations through linkage parameters:

- `READ`: copies the stored balance into the caller's balance variable.
- `WRITE`: replaces the stored balance with the caller's balance variable.

The initial stored balance is `1000.00`. This balance is process-local and is reset to the initial value when the application starts.

## Student account business rules

- A student account starts with a balance of `1000.00`.
- Credit amounts are added to the current balance.
- Debits are allowed only when the current balance is greater than or equal to the debit amount.
- A debit that is greater than the current balance is rejected.
- Successful credits and debits update the stored balance immediately.
- The application does not apply overdraft or negative-balance credit.
- Menu choices are restricted to `1` through `4`; any other choice is rejected as invalid.

Balances and input amounts use COBOL `PIC 9(6)V99`, which provides six digits for the whole-number portion and two decimal places. The same data format is used for credits, debits, and stored balances.

## Data flow

```mermaid
flowchart TD
    User[Student or operator] --> Main[main.cob<br/>Menu and dispatch]
    Main -->|TOTAL| Operations[operations.cob]
    Main -->|CREDIT| Operations
    Main -->|DEBIT| Operations
    Operations -->|READ| Data[DataProgram in data.cob]
    Data -->|Stored balance| Operations
    Operations -->|Credit or debit calculation| Data
    Data -->|WRITE| Storage[(In-memory student balance)]
    Operations -->|Result message| Main
    Main -->|Display| User
```

## Application sequence

```mermaid
sequenceDiagram
    actor User as Student or operator
    participant Main as main.cob
    participant Operations as operations.cob
    participant Data as data.cob (DataProgram)

    loop Until the user selects Exit
        Main->>User: Display menu
        User->>Main: Enter menu choice
        alt View balance
            Main->>Operations: TOTAL
            Operations->>Data: READ
            Data-->>Operations: Current balance
            Operations-->>User: Display balance
        else Credit account
            Main->>Operations: CREDIT
            Operations->>User: Prompt for credit amount
            User->>Operations: Enter amount
            Operations->>Data: READ
            Data-->>Operations: Current balance
            Note over Operations: Add credit amount
            Operations->>Data: WRITE updated balance
            Operations-->>User: Display success and new balance
        else Debit account
            Main->>Operations: DEBIT
            Operations->>User: Prompt for debit amount
            User->>Operations: Enter amount
            Operations->>Data: READ
            Data-->>Operations: Current balance
            alt Balance covers debit
                Note over Operations: Subtract debit amount
                Operations->>Data: WRITE updated balance
                Operations-->>User: Display success and new balance
            else Insufficient funds
                Operations-->>User: Display insufficient-funds message
            end
        else Exit
            Main->>User: Display goodbye message
        else Invalid choice
            Main-->>User: Display invalid-choice message
        end
    end
```

## Node.js application

The COBOL files above document the legacy implementation. Its Node.js port is in `src/accounting/index.js` and preserves the same menu and in-memory account behavior while validating amounts to protect the balance.

Run it from the application directory:

```bash
cd src/accounting
npm install
npm start
```

Run the automated tests with `npm test`. In VS Code, select **Launch Student Account App** from the Run and Debug panel.
