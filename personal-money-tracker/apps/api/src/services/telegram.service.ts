import TelegramBot from 'node-telegram-bot-api';
import { prisma } from '../config/database';
import { logger } from '../utils/logger';
import { TransactionType, AccountType } from '@prisma/client';

// Bot configuration
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const WEBHOOK_URL = process.env.TELEGRAM_WEBHOOK_URL || '';

// User session storage (in production, use Redis)
interface UserSession {
  messageId: number;
  state: string;
  data: Record<string, any>;
  step: number;
}

const userSessions: Record<string, UserSession> = {};

class TelegramBotService {
  private bot: TelegramBot;
  private isInitialized: boolean = false;

  constructor() {
    if (TELEGRAM_BOT_TOKEN) {
      this.bot = new TelegramBot(TELEGRAM_BOT_TOKEN, { polling: true });
      this.initialize();
    } else {
      // Create dummy bot for development without token
      this.bot = {} as TelegramBot;
      logger.warn('⚠️  Telegram bot not initialized - missing TELEGRAM_BOT_TOKEN');
    }
  }

  /**
   * Initialize bot handlers
   */
  private initialize() {
    if (!this.bot) return;

    this.isInitialized = true;
    logger.info('✅ Telegram bot initialized');

    // Handle /start command
    this.bot.onText(/\/start/, async (msg) => {
      const chatId = msg.chat.id;
      await this.handleStart(chatId);
    });

    // Handle /add command
    this.bot.onText(/\/add/, async (msg) => {
      const chatId = msg.chat.id;
      await this.handleAddTransaction(chatId);
    });

    // Handle /summary command
    this.bot.onText(/\/summary/, async (msg) => {
      const chatId = msg.chat.id;
      await this.handleSummary(chatId);
    });

    // Handle /budget command
    this.bot.onText(/\/budget/, async (msg) => {
      const chatId = msg.chat.id;
      await this.handleBudget(chatId);
    });

    // Handle /accounts command
    this.bot.onText(/\/accounts/, async (msg) => {
      const chatId = msg.chat.id;
      await this.handleAccounts(chatId);
    });

    // Handle /recent command
    this.bot.onText(/\/recent/, async (msg) => {
      const chatId = msg.chat.id;
      await this.handleRecent(chatId);
    });

    // Handle /help command
    this.bot.onText(/\/help/, async (msg) => {
      const chatId = msg.chat.id;
      await this.handleHelp(chatId);
    });

    // Handle callback queries (inline keyboard buttons)
    this.bot.on('callback_query', async (callbackQuery) => {
      await this.handleCallbackQuery(callbackQuery);
    });

    // Handle photo messages (for OCR)
    this.bot.on('photo', async (msg) => {
      const chatId = msg.chat.id;
      await this.handlePhoto(msg);
    });

    // Handle text messages (for input during transaction flow)
    this.bot.on('text', async (msg) => {
      const chatId = msg.chat.id;
      await this.handleMessage(msg);
    });

    // Set webhook if WEBHOOK_URL is provided
    if (WEBHOOK_URL) {
      this.bot.setWebHook(WEBHOOK_URL).then(() => {
        logger.info(`✅ Telegram webhook set to ${WEBHOOK_URL}`);
      });
    }
  }

  /**
   * Handle /start command - Show main menu
   */
  async handleStart(chatId: number) {
    // Find user by telegram chat ID
    const user = await prisma.user.findFirst({
      where: { telegramChatId: String(chatId) },
    });

    const welcomeMessage = user
      ? `👋 Welcome back, ${user.name || 'User'}!`
      : `👋 Welcome! Please link your account first.\n\nUse /link <your-email> to connect.`;

    const keyboard = {
      inline_keyboard: [
        [
          { text: '💰 Add Income', callback_data: 'ADD_INCOME' },
          { text: '💸 Add Expense', callback_data: 'ADD_EXPENSE' },
        ],
        [
          { text: '🔄 Transfer', callback_data: 'TRANSFER' },
          { text: '📊 Summary', callback_data: 'SUMMARY' },
        ],
        [
          { text: '📁 Budget', callback_data: 'BUDGET' },
          { text: '🏦 Accounts', callback_data: 'ACCOUNTS' },
        ],
        [
          { text: '📄 Scan Struk', callback_data: 'SCAN_RECEIPT' },
          { text: '⚙️ Settings', callback_data: 'SETTINGS' },
        ],
      ],
    };

    await this.sendMessageWithKeyboard(chatId, welcomeMessage, keyboard);
  }

  /**
   * Handle /add command - Start add transaction flow
   */
  async handleAddTransaction(chatId: number) {
    const keyboard = {
      inline_keyboard: [
        [
          { text: '💰 Income', callback_data: 'ADD_INCOME' },
          { text: '💸 Expense', callback_data: 'ADD_EXPENSE' },
        ],
        [
          { text: '🔄 Transfer', callback_data: 'TRANSFER' },
        ],
        [{ text: '⬅️ Back', callback_data: 'BACK_TO_MAIN' }],
      ],
    };

    await this.sendMessageWithKeyboard(chatId, 'Choose transaction type:', keyboard);
  }

  /**
   * Handle category selection
   */
  async showCategories(chatId: number, type: TransactionType) {
    const user = await prisma.user.findFirst({
      where: { telegramChatId: String(chatId) },
    });

    if (!user) {
      await this.sendErrorMessage(chatId, 'User not found. Please use /start first.');
      return;
    }

    const categories = await prisma.category.findMany({
      where: {
        userId: user.id,
        type,
        isActive: true,
      },
      orderBy: { name: 'asc' },
    });

    const keyboard: any = {
      inline_keyboard: [],
    };

    // Group categories in rows of 2
    const row: any[] = [];
    categories.forEach((cat) => {
      row.push({ text: `${cat.icon || '📁'} ${cat.name}`, callback_data: `CAT_${cat.id}` });
      if (row.length === 2) {
        keyboard.inline_keyboard.push([...row]);
        row.length = 0;
      }
    });

    if (row.length > 0) {
      keyboard.inline_keyboard.push([...row]);
    }

    keyboard.inline_keyboard.push([{ text: '⬅️ Back', callback_data: 'BACK_TO_ADD' }]);

    // Save session state
    this.saveSession(chatId, {
      state: 'SELECTING_CATEGORY',
      data: { type },
      step: 1,
    });

    await this.editMessageWithKeyboard(
      chatId,
      `Select ${type.toLowerCase()} category:`,
      keyboard
    );
  }

  /**
   * Handle callback query from inline keyboard
   */
  async handleCallbackQuery(callbackQuery: TelegramBot.CallbackQuery) {
    const chatId = callbackQuery.message?.chat.id;
    const messageId = callbackQuery.message?.message_id;
    const action = callbackQuery.data;

    if (!chatId || !action) return;

    // Answer callback query (remove loading state)
    await this.bot.answerCallbackQuery(callbackQuery.id);

    // Parse action
    const [command, ...params] = action.split('_');

    switch (action) {
      case 'BACK_TO_MAIN':
        await this.handleStart(chatId);
        break;

      case 'BACK_TO_ADD':
        await this.handleAddTransaction(chatId);
        break;

      case 'ADD_INCOME':
        await this.showCategories(chatId, 'INCOME');
        break;

      case 'ADD_EXPENSE':
        await this.showCategories(chatId, 'EXPENSE');
        break;

      case 'SUMMARY':
        await this.handleSummary(chatId);
        break;

      case 'BUDGET':
        await this.handleBudget(chatId);
        break;

      case 'ACCOUNTS':
        await this.handleAccounts(chatId);
        break;

      case 'SCAN_RECEIPT':
        await this.sendMessageWithKeyboard(chatId, '📸 Send me a photo of your receipt and I will extract the details automatically.', {
          inline_keyboard: [[{ text: '⬅️ Back', callback_data: 'BACK_TO_MAIN' }]],
        });
        break;

      default:
        // Handle category selection
        if (action.startsWith('CAT_')) {
          const categoryId = params[1];
          await this.promptAmount(chatId, categoryId);
        }
        break;
    }
  }

  /**
   * Prompt user for amount
   */
  async promptAmount(chatId: number, categoryId: string) {
    const session = this.getSession(chatId);
    session.data.categoryId = categoryId;
    session.state = 'ENTERING_AMOUNT';
    this.saveSession(chatId, session);

    await this.editMessage(chatId, '💰 Enter amount (e.g., 50000):');
  }

  /**
   * Handle text messages during transaction flow
   */
  async handleMessage(msg: TelegramBot.Message) {
    const chatId = msg.chat.id;
    const text = msg.text;

    if (!text) return;

    const session = this.getSession(chatId);

    // If user is in a flow
    if (session.state !== 'IDLE') {
      switch (session.state) {
        case 'ENTERING_AMOUNT':
          await this.processAmount(chatId, text);
          break;

        case 'ENTERING_DESCRIPTION':
          await this.processDescription(chatId, text);
          break;
      }
    }
  }

  /**
   * Process amount input
   */
  async processAmount(chatId: number, amountText: string) {
    const amount = parseFloat(amountText.replace(/[^0-9.]/g, ''));

    if (isNaN(amount) || amount <= 0) {
      await this.editMessage(chatId, '❌ Invalid amount. Please enter a valid number:');
      return;
    }

    const session = this.getSession(chatId);
    session.data.amount = amount;
    session.state = 'ENTERING_DESCRIPTION';
    session.step = 2;
    this.saveSession(chatId, session);

    await this.editMessage(chatId, '📝 Enter description (optional, or type "skip"):');
  }

  /**
   * Process description input
   */
  async processDescription(chatId: number, description: string) {
    const session = this.getSession(chatId);
    session.data.description = description.toLowerCase() === 'skip' ? null : description;
    session.state = 'CONFIRMING_TRANSACTION';
    session.step = 3;
    this.saveSession(chatId, session);

    // Show confirmation
    const user = await prisma.user.findFirst({
      where: { telegramChatId: String(chatId) },
    });

    if (!user) return;

    const category = await prisma.category.findUnique({
      where: { id: session.data.categoryId },
    });

    const account = await prisma.account.findFirst({
      where: { userId: user.id, isDefault: true },
    });

    const summary = `
📋 *Transaction Summary*

💰 Amount: Rp ${session.data.amount.toLocaleString('id-ID')}
📁 Category: ${category?.name || 'N/A'}
📝 Description: ${session.data.description || '-'}
🏦 Account: ${account?.name || 'Cash'}

Proceed?
    `;

    const keyboard = {
      inline_keyboard: [
        [
          { text: '✅ Confirm', callback_data: 'CONFIRM_TRANSACTION' },
          { text: '✏️ Edit', callback_data: 'EDIT_TRANSACTION' },
        ],
        [{ text: '❌ Cancel', callback_data: 'CANCEL_TRANSACTION' }],
      ],
    };

    await this.sendMessageWithKeyboard(chatId, summary, keyboard, { parse_mode: 'Markdown' });
  }

  /**
   * Handle /summary command
   */
  async handleSummary(chatId: number) {
    const user = await prisma.user.findFirst({
      where: { telegramChatId: String(chatId) },
    });

    if (!user) {
      await this.sendErrorMessage(chatId, 'User not found. Please use /start first.');
      return;
    }

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    // Get transactions for current month
    const transactions = await prisma.transaction.findMany({
      where: {
        userId: user.id,
        date: {
          gte: startOfMonth,
          lte: endOfMonth,
        },
      },
    });

    const income = transactions
      .filter((t) => t.type === 'INCOME')
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const expense = transactions
      .filter((t) => t.type === 'EXPENSE')
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const balance = income - expense;

    const summary = `
📊 *Monthly Summary*
*${now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}*

💰 Income: Rp ${income.toLocaleString('id-ID')}
💸 Expense: Rp ${expense.toLocaleString('id-ID')}
━━━━━━━━━━━━━━━━
📈 Balance: Rp ${balance.toLocaleString('id-ID')}

${balance >= 0 ? '✅ You are within budget!' : '⚠️ You exceeded your budget!'}
    `;

    const keyboard = {
      inline_keyboard: [[{ text: '🔙 Back', callback_data: 'BACK_TO_MAIN' }]],
    };

    await this.sendMessageWithKeyboard(chatId, summary, keyboard, { parse_mode: 'Markdown' });
  }

  /**
   * Handle /budget command
   */
  async handleBudget(chatId: number) {
    const user = await prisma.user.findFirst({
      where: { telegramChatId: String(chatId) },
    });

    if (!user) {
      await this.sendErrorMessage(chatId, 'User not found.');
      return;
    }

    const budgets = await prisma.budget.findMany({
      where: { userId: user.id },
      include: { category: true },
    });

    if (budgets.length === 0) {
      await this.sendMessageWithKeyboard(chatId, '📁 No budgets set up yet.', {
        inline_keyboard: [[{ text: '🔙 Back', callback_data: 'BACK_TO_MAIN' }]],
      });
      return;
    }

    let message = '📊 *Budget Status*\n\n';

    for (const budget of budgets) {
      const spent = await prisma.transaction.aggregate({
        where: {
          userId: user.id,
          categoryId: budget.categoryId!,
          type: 'EXPENSE',
          date: {
            gte: budget.periodStart,
            lte: budget.periodEnd,
          },
        },
        _sum: { amount: true },
      });

      const spentAmount = Number(spent._sum.amount) || 0;
      const percentage = Math.round((spentAmount / Number(budget.amount)) * 100);
      const remaining = Number(budget.amount) - spentAmount;

      const status = percentage >= 100 ? '🔴' : percentage >= 80 ? '🟡' : '🟢';

      message += `${status} *${budget.category?.name || 'Uncategorized'}*\n`;
      message += `Spent: Rp ${spentAmount.toLocaleString('id-ID')} / Rp ${Number(budget.amount).toLocaleString('id-ID')}\n`;
      message += `${percentage}% used | Remaining: Rp ${remaining.toLocaleString('id-ID')}\n\n`;
    }

    const keyboard = {
      inline_keyboard: [[{ text: '🔙 Back', callback_data: 'BACK_TO_MAIN' }]],
    };

    await this.sendMessageWithKeyboard(chatId, message, keyboard, { parse_mode: 'Markdown' });
  }

  /**
   * Handle /accounts command
   */
  async handleAccounts(chatId: number) {
    const user = await prisma.user.findFirst({
      where: { telegramChatId: String(chatId) },
    });

    if (!user) {
      await this.sendErrorMessage(chatId, 'User not found.');
      return;
    }

    const accounts = await prisma.account.findMany({
      where: { userId: user.id, isActive: true },
      orderBy: { name: 'asc' },
    });

    if (accounts.length === 0) {
      await this.sendMessageWithKeyboard(chatId, '🏦 No accounts found.', {
        inline_keyboard: [[{ text: '🔙 Back', callback_data: 'BACK_TO_MAIN' }]],
      });
      return;
    }

    let message = '🏦 *Your Accounts*\n\n';
    let totalBalance = 0;

    for (const account of accounts) {
      const balance = Number(account.balance);
      totalBalance += balance;

      const icon = this.getAccountIcon(account.type);
      message += `${icon} *${account.name}*\n`;
      message += `Balance: Rp ${balance.toLocaleString('id-ID')}\n\n`;
    }

    message += `━━━━━━━━━━━━━━━━\n`;
    message += `💵 *Total: Rp ${totalBalance.toLocaleString('id-ID')}*`;

    const keyboard = {
      inline_keyboard: [[{ text: '🔙 Back', callback_data: 'BACK_TO_MAIN' }]],
    };

    await this.sendMessageWithKeyboard(chatId, message, keyboard, { parse_mode: 'Markdown' });
  }

  /**
   * Handle /recent command
   */
  async handleRecent(chatId: number) {
    const user = await prisma.user.findFirst({
      where: { telegramChatId: String(chatId) },
    });

    if (!user) {
      await this.sendErrorMessage(chatId, 'User not found.');
      return;
    }

    const transactions = await prisma.transaction.findMany({
      where: { userId: user.id },
      orderBy: { date: 'desc' },
      take: 5,
      include: {
        category: true,
        account: true,
      },
    });

    if (transactions.length === 0) {
      await this.sendMessageWithKeyboard(chatId, '📋 No recent transactions.', {
        inline_keyboard: [[{ text: '🔙 Back', callback_data: 'BACK_TO_MAIN' }]],
      });
      return;
    }

    let message = '📋 *Recent Transactions*\n\n';

    for (const tx of transactions) {
      const icon = tx.type === 'INCOME' ? '💰' : tx.type === 'EXPENSE' ? '💸' : '🔄';
      const sign = tx.type === 'INCOME' ? '+' : '-';
      const date = tx.date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });

      message += `${icon} ${tx.description || tx.category?.name || 'Transaction'}\n`;
      message += `${sign} Rp ${Number(tx.amount).toLocaleString('id-ID')} | ${date}\n`;
      message += `${tx.account.name}\n\n`;
    }

    const keyboard = {
      inline_keyboard: [[{ text: '🔙 Back', callback_data: 'BACK_TO_MAIN' }]],
    };

    await this.sendMessageWithKeyboard(chatId, message, keyboard, { parse_mode: 'Markdown' });
  }

  /**
   * Handle /help command
   */
  async handleHelp(chatId: number) {
    const helpMessage = `
🤖 *Money Tracker Bot Help*

*Available Commands:*
/start - Main menu
/add - Add new transaction
/summary - Monthly summary
/budget - Budget status
/accounts - View accounts
/recent - Recent transactions
/help - This help message

*Tips:*
- Send receipt photos for automatic OCR
- Use inline keyboards for quick actions
- All messages update in-place (no spam!)

Need more help? Contact support.
    `;

    const keyboard = {
      inline_keyboard: [[{ text: '🔙 Back to Menu', callback_data: 'BACK_TO_MAIN' }]],
    };

    await this.sendMessageWithKeyboard(chatId, helpMessage, keyboard, { parse_mode: 'Markdown' });
  }

  /**
   * Handle photo messages for OCR
   */
  async handlePhoto(msg: TelegramBot.Message) {
    const chatId = msg.chat.id;

    // Get the highest resolution photo
    const photo = msg.photo?.[msg.photo.length - 1];

    if (!photo) {
      await this.sendErrorMessage(chatId, 'No photo detected.');
      return;
    }

    await this.sendMessageWithKeyboard(chatId, '🔍 Processing receipt...', {
      inline_keyboard: [[{ text: '⏳ Please wait...', callback_data: 'WAITING' }]],
    });

    // TODO: Implement OCR processing here
    // Download photo and process with Tesseract.js or Google Vision API

    await this.editMessage(chatId, '✅ Receipt processed! (OCR feature coming soon)');
  }

  // ==================== UTILITY METHODS ====================

  /**
   * Send message with inline keyboard (CRITICAL: Uses message_id tracking)
   */
  async sendMessageWithKeyboard(
    chatId: number,
    text: string,
    keyboard: any,
    options: any = {}
  ) {
    try {
      const msg = await this.bot.sendMessage(chatId, text, {
        ...options,
        reply_markup: keyboard,
      });

      // Save message_id for future updates
      this.saveSession(chatId, {
        ...this.getSession(chatId),
        messageId: msg.message_id,
      });

      return msg;
    } catch (error) {
      logger.error('Error sending Telegram message:', error);
      throw error;
    }
  }

  /**
   * Edit existing message (ANTI-SPAM: Updates same message instead of sending new one)
   */
  async editMessage(chatId: number, newText: string, options: any = {}) {
    const session = this.getSession(chatId);

    if (!session.messageId) {
      return this.sendMessageWithKeyboard(chatId, newText, { inline_keyboard: [] }, options);
    }

    try {
      await this.bot.editMessageText(newText, {
        chat_id: chatId,
        message_id: session.messageId,
        ...options,
        reply_markup: undefined, // Remove keyboard if not specified
      });
    } catch (error: any) {
      if (error.code !== 'ETELEGRAM' || !error.response?.body?.description?.includes('message is not modified')) {
        logger.error('Error editing Telegram message:', error);
      }
    }
  }

  /**
   * Edit message with keyboard
   */
  async editMessageWithKeyboard(chatId: number, newText: string, keyboard: any, options: any = {}) {
    const session = this.getSession(chatId);

    if (!session.messageId) {
      return this.sendMessageWithKeyboard(chatId, newText, keyboard, options);
    }

    try {
      await this.bot.editMessageText(newText, {
        chat_id: chatId,
        message_id: session.messageId,
        ...options,
        reply_markup: keyboard,
      });
    } catch (error: any) {
      if (error.code !== 'ETELEGRAM' || !error.response?.body?.description?.includes('message is not modified')) {
        logger.error('Error editing Telegram message:', error);
      }
    }
  }

  /**
   * Send error message
   */
  async sendErrorMessage(chatId: number, message: string) {
    return this.sendMessageWithKeyboard(chatId, `❌ ${message}`, {
      inline_keyboard: [[{ text: '🔙 Back', callback_data: 'BACK_TO_MAIN' }]],
    });
  }

  /**
   * Get or create user session
   */
  getSession(chatId: number): UserSession {
    const key = String(chatId);
    if (!userSessions[key]) {
      userSessions[key] = {
        messageId: 0,
        state: 'IDLE',
        data: {},
        step: 0,
      };
    }
    return userSessions[key];
  }

  /**
   * Save user session
   */
  saveSession(chatId: number, session: UserSession) {
    userSessions[String(chatId)] = session;
  }

  /**
   * Get account icon based on type
   */
  private getAccountIcon(type: AccountType): string {
    const icons: Record<AccountType, string> = {
      BANK: '🏦',
      EWALLET: '📱',
      CASH: '💵',
      CREDIT_CARD: '💳',
      INVESTMENT: '📈',
      LOAN: '💰',
      OTHER: '📦',
    };
    return icons[type] || '📦';
  }

  /**
   * Check if bot is initialized
   */
  isBotReady(): boolean {
    return this.isInitialized;
  }
}

// Export singleton instance
export const telegramBotService = new TelegramBotService();
