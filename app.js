let expenses = JSON.parse(localStorage.getItem('feriasplit_expenses')) || [];

const form = document.getElementById('expense-form');
const payerInput = document.getElementById('payer');
const descInput = document.getElementById('description');
const amountInput = document.getElementById('amount');
const expensesBody = document.getElementById('expenses-body');
const clearBtn = document.getElementById('clear-btn');

const totalAmountEl = document.getElementById('total-amount');
const peopleCountEl = document.getElementById('people-count');
const perPersonEl = document.getElementById('per-person');
const balancesList = document.getElementById('balances-list');
const settlementsList = document.getElementById('settlements-list');

function saveAndRender() {
  localStorage.setItem('feriasplit_expenses', JSON.stringify(expenses));
  renderTable();
  calculateAndRenderSummary();
}

function formatMoney(num) {
  return '$' + num.toFixed(2);
}

function normalizeName(name) {
  const trimmed = name.trim();
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const payer = normalizeName(payerInput.value);
  const description = descInput.value.trim();
  const amount = parseFloat(amountInput.value);

  if (!payer || !description || isNaN(amount) || amount <= 0) return;

  expenses.push({
    id: Date.now(),
    payer,
    description,
    amount
  });

  payerInput.value = '';
  descInput.value = '';
  amountInput.value = '';
  payerInput.focus();

  saveAndRender();
});

clearBtn.addEventListener('click', () => {
  if (expenses.length === 0) return;
  expenses = [];
  saveAndRender();
});

function deleteExpense(id) {
  expenses = expenses.filter(item => item.id !== id);
  saveAndRender();
}

function renderTable() {
  if (expenses.length === 0) {
    expensesBody.innerHTML = '<tr class="empty-row"><td colspan="4">Aún no hay gastos registrados.</td></tr>';
    return;
  }

  expensesBody.innerHTML = expenses.map(exp => `
    <tr>
      <td><strong>${escapeHtml(exp.payer)}</strong></td>
      <td>${escapeHtml(exp.description)}</td>
      <td>${formatMoney(exp.amount)}</td>
      <td><button class="btn-delete" onclick="deleteExpense(${exp.id})">Eliminar</button></td>
    </tr>
  `).join('');
}

function calculateAndRenderSummary() {
  if (expenses.length === 0) {
    totalAmountEl.textContent = '$0.00';
    peopleCountEl.textContent = '0';
    perPersonEl.textContent = '$0.00';
    balancesList.innerHTML = '<li class="muted">Agrega gastos para ver el balance individual.</li>';
    settlementsList.innerHTML = '<li class="muted">Agrega gastos para calcular las transferencias sugeridas.</li>';
    return;
  }

  const paidByPerson = {};
  let total = 0;

  expenses.forEach(exp => {
    total += exp.amount;
    paidByPerson[exp.payer] = (paidByPerson[exp.payer] || 0) + exp.amount;
  });

  const people = Object.keys(paidByPerson);
  const count = people.length;
  const share = total / count;

  totalAmountEl.textContent = formatMoney(total);
  peopleCountEl.textContent = count;
  perPersonEl.textContent = formatMoney(share);

  const balances = people.map(person => ({
    name: person,
    paid: paidByPerson[person],
    diff: paidByPerson[person] - share
  }));

  balancesList.innerHTML = balances.map(b => {
    let statusHtml = '';
    if (b.diff > 0.005) {
      statusHtml = `<span class="positive">recibe ${formatMoney(b.diff)}</span>`;
    } else if (b.diff < -0.005) {
      statusHtml = `<span class="negative">debe ${formatMoney(Math.abs(b.diff))}</span>`;
    } else {
      statusHtml = `<span class="neutral">está al día ($0.00)</span>`;
    }
    return `<li><strong>${escapeHtml(b.name)}</strong> pagó ${formatMoney(b.paid)} — ${statusHtml}</li>`;
  }).join('');

  // Calcular liquidaciones mínimas
  const debtors = balances
    .filter(b => b.diff < -0.005)
    .map(b => ({ name: b.name, amount: Math.abs(b.diff) }))
    .sort((a, b) => b.amount - a.amount);

  const creditors = balances
    .filter(b => b.diff > 0.005)
    .map(b => ({ name: b.name, amount: b.diff }))
    .sort((a, b) => b.amount - a.amount);

  const transactions = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transfer = Math.min(debtor.amount, creditor.amount);

    if (transfer > 0.005) {
      transactions.push(`<strong>${escapeHtml(debtor.name)}</strong> debe pagar <strong>${formatMoney(transfer)}</strong> a <strong>${escapeHtml(creditor.name)}</strong>`);
    }

    debtor.amount -= transfer;
    creditor.amount -= transfer;

    if (debtor.amount < 0.005) i++;
    if (creditor.amount < 0.005) j++;
  }

  if (transactions.length === 0) {
    settlementsList.innerHTML = '<li>Todos los integrantes pagaron exactamente lo mismo. No se requieren transferencias.</li>';
  } else {
    settlementsList.innerHTML = transactions.map(t => `<li>${t}</li>`).join('');
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

saveAndRender();
