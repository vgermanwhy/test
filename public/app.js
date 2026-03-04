const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
}

const state = {
  userId: tg?.initDataUnsafe?.user?.id ? String(tg.initDataUnsafe.user.id) : 'demo-user',
  cases: [],
  user: null
};

const els = {
  balance: document.getElementById('balance'),
  referral: document.getElementById('referral'),
  cases: document.getElementById('cases'),
  result: document.getElementById('result'),
  inventory: document.getElementById('inventory'),
  inviteBtn: document.getElementById('inviteBtn')
};

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Ошибка запроса');
  }

  return data;
}

function renderUser() {
  if (!state.user) return;
  els.balance.textContent = `Баланс: ${state.user.starsBalance} ⭐`;
  els.referral.textContent = `Реферальные кейсы: ${state.user.referralCasesAvailable}`;

  els.inventory.innerHTML = '';
  if (!state.user.inventory.length) {
    const item = document.createElement('li');
    item.textContent = 'Пока пусто';
    els.inventory.appendChild(item);
    return;
  }

  [...state.user.inventory].reverse().slice(0, 10).forEach((reward) => {
    const item = document.createElement('li');
    item.textContent = `${reward.label} — ${new Date(reward.wonAt).toLocaleString()}`;
    els.inventory.appendChild(item);
  });
}

function createCaseCard(caseItem) {
  const card = document.createElement('article');
  card.className = 'card';

  const title = document.createElement('h3');
  title.textContent = caseItem.title;

  const price = document.createElement('p');
  price.textContent = caseItem.currency === 'invite'
    ? 'Цена: 1 приглашенный друг с Telegram Premium'
    : `Цена: ${caseItem.price} ⭐`;

  const rewards = document.createElement('p');
  rewards.className = 'rewards';
  rewards.textContent = `Призы: ${caseItem.rewards.map((r) => r.label).join(', ')}`;

  const button = document.createElement('button');
  button.textContent = 'Открыть кейс';
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      const result = await api('/api/open-case', {
        method: 'POST',
        body: JSON.stringify({ userId: state.userId, caseId: caseItem.id })
      });
      state.user = result.user;
      els.result.textContent = `🎉 Выигрыш из "${caseItem.title}": ${result.reward.label}`;
      renderUser();
    } catch (error) {
      els.result.textContent = `❌ ${error.message}`;
    } finally {
      button.disabled = false;
    }
  });

  card.append(title, price, rewards, button);
  return card;
}

function renderCases() {
  els.cases.innerHTML = '';
  state.cases.forEach((caseItem) => {
    els.cases.appendChild(createCaseCard(caseItem));
  });
}

async function init() {
  const [cases, user] = await Promise.all([
    api('/api/cases'),
    api(`/api/state?userId=${encodeURIComponent(state.userId)}`)
  ]);

  state.cases = cases;
  state.user = user;
  renderCases();
  renderUser();
}

els.inviteBtn.addEventListener('click', async () => {
  try {
    const result = await api('/api/invite-premium-friend', {
      method: 'POST',
      body: JSON.stringify({ userId: state.userId })
    });
    state.user = result.user;
    els.result.textContent = `✅ ${result.message}`;
    renderUser();
  } catch (error) {
    els.result.textContent = `❌ ${error.message}`;
  }
});

init().catch((error) => {
  els.result.textContent = `Ошибка инициализации: ${error.message}`;
});
