"use strict";

const STORAGE_KEY = "kakeibo.transactions.v1";
const yenFormatter = new Intl.NumberFormat("ja-JP");

const form = document.querySelector("#transaction-form");
const dateInput = document.querySelector("#date");
const itemInput = document.querySelector("#item");
const amountInput = document.querySelector("#amount");
const listElement = document.querySelector("#transaction-list");
const incomeTotalElement = document.querySelector("#income-total");
const expenseTotalElement = document.querySelector("#expense-total");
const balanceTotalElement = document.querySelector("#balance-total");
const messageElement = document.querySelector("#form-message");

if (
  !(form instanceof HTMLFormElement) ||
  !(dateInput instanceof HTMLInputElement) ||
  !(itemInput instanceof HTMLInputElement) ||
  !(amountInput instanceof HTMLInputElement) ||
  !(listElement instanceof HTMLTableSectionElement) ||
  !(incomeTotalElement instanceof HTMLElement) ||
  !(expenseTotalElement instanceof HTMLElement) ||
  !(balanceTotalElement instanceof HTMLElement) ||
  !(messageElement instanceof HTMLElement)
) {
  throw new Error("家計簿の画面要素を取得できません。HTMLのIDを確認してください。");
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsedDate = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === value;
}

function isTransaction(value) {
  return (
    typeof value === "object" &&
    value !== null &&
    isValidDate(value.date) &&
    typeof value.item === "string" &&
    value.item.trim().length > 0 &&
    (value.type === "expense" || value.type === "income") &&
    Number.isSafeInteger(value.amount) &&
    value.amount >= 0
  );
}

function setMessage(message) {
  messageElement.textContent = message;
}

function loadTransactions() {
  let storedValue;

  try {
    storedValue = localStorage.getItem(STORAGE_KEY);
  } catch {
    setMessage("保存データにアクセスできません。ブラウザーの保存設定を確認してください。");
    return null;
  }

  if (storedValue === null) {
    return [];
  }

  let parsedValue;
  try {
    parsedValue = JSON.parse(storedValue);
  } catch {
    setMessage("保存データを読み込めません。データが壊れている可能性があります。");
    return null;
  }

  if (!Array.isArray(parsedValue) || !parsedValue.every(isTransaction)) {
    setMessage("保存データの形式が正しくありません。データを上書きせずに停止しました。");
    return null;
  }

  return parsedValue;
}

function formatDate(value) {
  const [year, month, day] = value.split("-");
  return `${year}年${Number(month)}月${Number(day)}日`;
}

function formatYen(amount) {
  return `${yenFormatter.format(amount)}円`;
}

function renderTransactions(transactions) {
  listElement.replaceChildren();

  if (transactions.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 4;
    cell.textContent = "登録されたデータはありません。";
    row.append(cell);
    listElement.append(row);
    return;
  }

  for (const transaction of [...transactions].reverse()) {
    const row = document.createElement("tr");
    const dateCell = document.createElement("td");
    const time = document.createElement("time");
    time.dateTime = transaction.date;
    time.textContent = formatDate(transaction.date);
    dateCell.append(time);

    const itemCell = document.createElement("td");
    itemCell.textContent = transaction.item;

    const typeCell = document.createElement("td");
    typeCell.textContent = transaction.type === "income" ? "収入" : "支出";

    const amountCell = document.createElement("td");
    amountCell.textContent = formatYen(transaction.amount);

    row.append(dateCell, itemCell, typeCell, amountCell);
    listElement.append(row);
  }
}

function renderTotals(transactions) {
  const income = transactions
    .filter((transaction) => transaction.type === "income")
    .reduce((total, transaction) => total + transaction.amount, 0);
  const expense = transactions
    .filter((transaction) => transaction.type === "expense")
    .reduce((total, transaction) => total + transaction.amount, 0);

  incomeTotalElement.textContent = formatYen(income);
  expenseTotalElement.textContent = formatYen(expense);
  balanceTotalElement.textContent = formatYen(income - expense);
}

let transactions = loadTransactions();
const storageAvailable = transactions !== null;

if (!storageAvailable) {
  transactions = [];
}

renderTransactions(transactions);
renderTotals(transactions);

form.addEventListener("submit", (event) => {
  event.preventDefault();

  if (!storageAvailable) {
    setMessage("保存データを利用できないため、登録できません。");
    return;
  }

  const selectedType = form.querySelector('input[name="transaction-type"]:checked');
  const amount = Number(amountInput.value);
  const transaction = {
    date: dateInput.value,
    item: itemInput.value.trim(),
    type: selectedType instanceof HTMLInputElement ? selectedType.value : "",
    amount
  };

  if (
    !isValidDate(transaction.date) ||
    transaction.item.length === 0 ||
    (transaction.type !== "expense" && transaction.type !== "income") ||
    !Number.isSafeInteger(transaction.amount) ||
    transaction.amount < 0
  ) {
    setMessage("日付・品目・収支区分・金額を正しく入力してください。");
    return;
  }

  const updatedTransactions = [...transactions, transaction];

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedTransactions));
  } catch {
    setMessage("保存に失敗しました。ブラウザーの保存容量や設定を確認してください。");
    return;
  }

  transactions = updatedTransactions;
  renderTransactions(transactions);
  renderTotals(transactions);
  form.reset();
  setMessage("家計簿に追加しました。");
});
