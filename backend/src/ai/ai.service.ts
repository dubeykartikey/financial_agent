import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { Repository, Between } from 'typeorm';
import Groq from 'groq-sdk';
import { Transaction, TransactionCategory } from '../transactions/transaction.entity';

@Injectable()
export class AiService {
  private groq: Groq;
  private readonly logger = new Logger(AiService.name);

  constructor(
    @InjectRepository(Transaction)
    private transactionRepository: Repository<Transaction>,
    private configService: ConfigService,
  ) {
    const apiKey = this.configService.get<string>('GROQ_API_KEY');
    if (apiKey) {
      this.groq = new Groq({ apiKey });
      this.logger.log('Groq SDK initialized successfully');
    } else {
      this.logger.error('GROQ_API_KEY not found in configuration');
    }
  }

  async categorizeTransaction(description: string): Promise<TransactionCategory> {
    if (!this.groq) {
      return TransactionCategory.OTHER;
    }

    try {
      const completion = await this.groq.chat.completions.create({
        messages: [
          {
            role: 'system',
            content: 'You are a financial categorization assistant. Categorize transactions into one of these categories: food, transport, entertainment, shopping, bills, healthcare, education, salary, investment, other. Respond with only the category name in lowercase.',
          },
          {
            role: 'user',
            content: `Categorize this transaction: "${description}"`,
          },
        ],
        model: 'llama-3.1-8b-instant',
        temperature: 0.3,
        max_tokens: 10,
      });

      const category = completion.choices[0]?.message?.content?.trim().toLowerCase();

      // Validate category
      if (Object.values(TransactionCategory).includes(category as TransactionCategory)) {
        return category as TransactionCategory;
      }

      return TransactionCategory.OTHER;
    } catch (error) {
      console.error('AI categorization error:', error);
      return TransactionCategory.OTHER;
    }
  }

  async chat(userId: string, message: string) {
    if (!this.groq) {
      return {
        response: 'AI service is not configured. Please set GROQ_API_KEY environment variable.',
      };
    }

    try {
      // Get user's transactions for context
      const transactions = await this.transactionRepository.find({
        where: { userId },
        order: { date: 'DESC' },
        take: 100,
      });

      // Build context
      const context = this.buildFinancialContext(transactions);

      const completion = await this.groq.chat.completions.create({
        messages: [
          {
            role: 'system',
            content: `You are a helpful personal financial assistant. Analyze the user's financial data and provide clear, actionable insights. Be concise and specific with numbers.

${context}`,
          },
          {
            role: 'user',
            content: message,
          },
        ],
        model: 'llama-3.3-70b-versatile',
        temperature: 0.7,
        max_tokens: 500,
      });

      return {
        response: completion.choices[0]?.message?.content || 'Sorry, I could not process your request.',
      };
    } catch (error) {
      this.logger.error('AI chat error:', error);
      return {
        response: 'Sorry, I encountered an error processing your request. Please check the server logs.',
      };
    }
  }

  async getInsights(userId: string) {
    if (!this.groq) {
      return {
        insights: ['AI service is not configured. Please set GROQ_API_KEY environment variable.'],
      };
    }

    try {
      // Get last 30 days of transactions
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const transactions = await this.transactionRepository.find({
        where: {
          userId,
          date: Between(thirtyDaysAgo, new Date()),
        },
        order: { date: 'DESC' },
      });

      if (transactions.length === 0) {
        return {
          insights: ['No transactions found in the last 30 days. Start tracking your expenses to get insights!'],
        };
      }

      const context = this.buildFinancialContext(transactions);

      const completion = await this.groq.chat.completions.create({
        messages: [
          {
            role: 'system',
            content: 'You are a financial advisor. Provide 3-5 concise, actionable insights about spending patterns and recommendations. Each insight should be a single sentence. Format as a JSON array of strings.',
          },
          {
            role: 'user',
            content: `Analyze this financial data and provide insights:\n\n${context}`,
          },
        ],
        model: 'llama-3.3-70b-versatile',
        temperature: 0.7,
        max_tokens: 400,
      });

      const responseText = completion.choices[0]?.message?.content || '[]';

      // Try to parse as JSON, fallback to splitting by newlines
      try {
        const insights = JSON.parse(responseText);
        return { insights: Array.isArray(insights) ? insights : [responseText] };
      } catch {
        const insights = responseText
          .split('\n')
          .filter((line) => line.trim().length > 0)
          .map((line) => line.replace(/^[-•*]\s*/, '').trim())
          .filter((line) => line.length > 10)
          .slice(0, 5);
        return { insights: insights.length > 0 ? insights : ['Unable to generate insights at this time.'] };
      }
    } catch (error) {
      console.error('AI insights error:', error);
      return {
        insights: ['Unable to generate insights at this time.'],
      };
    }
  }

  private buildFinancialContext(transactions: Transaction[]): string {
    const totalIncome = transactions
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const totalExpense = transactions
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + Number(t.amount), 0);

    const categoryBreakdown = transactions
      .filter((t) => t.type === 'expense')
      .reduce((acc, t) => {
        acc[t.category] = (acc[t.category] || 0) + Number(t.amount);
        return acc;
      }, {} as Record<string, number>);

    const recentTransactions = transactions.slice(0, 10).map((t) => ({
      amount: t.amount,
      type: t.type,
      category: t.category,
      description: t.description,
      date: t.date,
    }));

    return `Financial Summary:
- Total Income: $${totalIncome.toFixed(2)}
- Total Expenses: $${totalExpense.toFixed(2)}
- Net Balance: $${(totalIncome - totalExpense).toFixed(2)}
- Number of Transactions: ${transactions.length}

Spending by Category:
${Object.entries(categoryBreakdown)
  .map(([cat, amount]) => `- ${cat}: $${amount.toFixed(2)}`)
  .join('\n')}

Recent Transactions:
${recentTransactions.map((t) => `- ${t.date}: ${t.type} $${t.amount} (${t.category}) - ${t.description}`).join('\n')}`;
  }
}
