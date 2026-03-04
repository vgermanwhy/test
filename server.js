require('dotenv').config();

const path = require('path');
const express = require('express');
const { Telegraf } = require('telegraf');

const app = express();
const PORT = process.env.PORT || 3000;
const WEBAPP_URL = process.env.WEBAPP_URL || `http://localhost:${PORT}`;
const BOT_TOKEN = process.env.BOT_TOKEN;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const CASES = {
  free: {
    id: 'free',
    title: 'Бесплатный кейс',
    price: 0,
    currency: 'stars',
    rewards: [
      { id: 'stars_1', label: '1 звезда на баланс', value: 1, type: 'stars' },
      { id: 'stars_2', label: '2 звезды', value: 2, type: 'stars' },
      { id: 'stars_3', label: '3 звезды', value: 3, type: 'stars' },
      { id: 'bear', label: 'Мишка (15 звезд)', value: 15, type: 'gift' }
    ]
  },
  referral: {
    id: 'referral',
    title: 'Реферальный кейс',
    price: 0,
    currency: 'invite',
    rewards: [
      { id: 'stars_5', label: '5 звезд', value: 5, type: 'stars' },
      { id: 'stars_10', label: '10 звезд', value: 10, type: 'stars' },
      { id: 'bear', label: 'Мишка (15 звезд)', value: 15, type: 'gift' },
      { id: 'rose', label: 'Роза (25 звезд)', value: 25, type: 'gift' }
    ]
  },
  stars_10: {
    id: 'stars_10',
    title: 'Кейс за 10 звезд',
    price: 10,
    currency: 'stars',
    rewards: [
      { id: 'stars_5', label: '5 звезд', value: 5, type: 'stars' },
      { id: 'stars_10', label: '10 звезд', value: 10, type: 'stars' },
      { id: 'bear', label: 'Мишка (15 звезд)', value: 15, type: 'gift' },
      { id: 'bouquet', label: 'Букет (50 звезд)', value: 50, type: 'gift' }
    ]
  },
  stars_100: {
    id: 'stars_100',
    title: 'Кейс за 100 звезд',
    price: 100,
    currency: 'stars',
    rewards: [
      { id: 'rose', label: 'Роза (25 звезд)', value: 25, type: 'gift' },
      { id: 'bouquet', label: 'Букет (50 звезд)', value: 50, type: 'gift' },
      { id: 'diamond', label: 'Алмаз (100 звезд)', value: 100, type: 'gift' },
      { id: 'doshirak_nft', label: 'Доширак NFT', value: 0, type: 'nft' }
    ]
  },
  stars_1000: {
    id: 'stars_1000',
    title: 'Кейс за 1000 звезд',
    price: 1000,
    currency: 'stars',
    rewards: [
      { id: 'doshirak_nft', label: 'Доширак NFT', value: 0, type: 'nft' },
      { id: 'snake_nft', label: 'Змейка NFT', value: 0, type: 'nft' },
      { id: 'frog_nft', label: 'Жабка NFT', value: 0, type: 'nft' }
    ]
  }
};

const userStore = new Map();

function getUser(userId) {
  if (!userStore.has(userId)) {
    userStore.set(userId, {
      userId,
      starsBalance: 250,
      inventory: [],
      freeCaseOpened: false,
      referralPremiumInviteCount: 0,
      referralCasesAvailable: 0
    });
  }

  return userStore.get(userId);
}

function randomReward(caseId) {
  const rewards = CASES[caseId].rewards;
  return rewards[Math.floor(Math.random() * rewards.length)];
}

function applyReward(user, reward) {
  user.inventory.push({
    ...reward,
    wonAt: new Date().toISOString()
  });

  if (reward.type === 'stars') {
    user.starsBalance += reward.value;
  }
}

app.get('/api/cases', (req, res) => {
  res.json(Object.values(CASES));
});

app.get('/api/state', (req, res) => {
  const userId = String(req.query.userId || 'demo-user');
  const user = getUser(userId);
  res.json(user);
});

app.post('/api/invite-premium-friend', (req, res) => {
  const userId = String(req.body.userId || 'demo-user');
  const user = getUser(userId);

  user.referralPremiumInviteCount += 1;
  user.referralCasesAvailable += 1;

  res.json({
    message: 'Друг с Telegram Premium приглашен. Начислен 1 реферальный кейс.',
    user
  });
});

app.post('/api/open-case', (req, res) => {
  const { userId = 'demo-user', caseId } = req.body;
  const user = getUser(String(userId));
  const selectedCase = CASES[caseId];

  if (!selectedCase) {
    return res.status(404).json({ error: 'Кейс не найден' });
  }

  if (caseId === 'free') {
    if (user.freeCaseOpened) {
      return res.status(400).json({ error: 'Бесплатный кейс уже был открыт.' });
    }
    user.freeCaseOpened = true;
  } else if (caseId === 'referral') {
    if (user.referralCasesAvailable < 1) {
      return res.status(400).json({ error: 'Нет доступных реферальных кейсов.' });
    }
    user.referralCasesAvailable -= 1;
  } else {
    if (user.starsBalance < selectedCase.price) {
      return res.status(400).json({ error: 'Недостаточно звезд для покупки этого кейса.' });
    }
    user.starsBalance -= selectedCase.price;
  }

  const reward = randomReward(caseId);
  applyReward(user, reward);

  res.json({
    case: selectedCase,
    reward,
    user
  });
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Web app: ${WEBAPP_URL}`);
});

if (BOT_TOKEN) {
  const bot = new Telegraf(BOT_TOKEN);

  bot.start((ctx) => {
    ctx.reply('Открывай кейсы за Telegram Stars 👇', {
      reply_markup: {
        inline_keyboard: [[{ text: 'Открыть Web App', web_app: { url: WEBAPP_URL } }]]
      }
    });
  });

  bot.command('app', (ctx) => {
    ctx.reply('Запуск web app:', {
      reply_markup: {
        inline_keyboard: [[{ text: 'Открыть кейсы', web_app: { url: WEBAPP_URL } }]]
      }
    });
  });

  bot.launch().then(() => {
    console.log('Telegram bot started');
  });

  process.once('SIGINT', () => bot.stop('SIGINT'));
  process.once('SIGTERM', () => bot.stop('SIGTERM'));
}
