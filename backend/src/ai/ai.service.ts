import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { Repository, Between } from 'typeorm';
import Groq from 'groq-sdk';
import { Transaction, TransactionCategory, TransactionType } from '../transactions/transaction.entity';
import { ChatMessage } from './chat-message.entity';
import { TransactionsService } from '../transactions/transactions.service';

@Injectable()
export class AiService {
  private groq: Groq;
  private readonly logger = new Logger(AiService.name);

  constructor(
    @InjectRepository(Transaction)
    private transactionRepository: Repository<Transaction>,
    @InjectRepository(ChatMessage)
    private chatMessageRepository: Repository<ChatMessage>,
    private configService: ConfigService,
    @Inject(forwardRef(() => TransactionsService))
    private transactionsService: TransactionsService,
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
      // 1. Save User Message
      await this.chatMessageRepository.save({
        userId,
        role: 'user',
        content: message,
      });

      // 2. Fetch History (last 10 messages)
      const history = await this.chatMessageRepository.find({
        where: { userId },
        order: { timestamp: 'DESC' },
        take: 10,
      });

      // 3. Fetch Transaction Context
      const transactions = await this.transactionRepository.find({
        where: { userId },
        order: { date: 'DESC' },
        take: 20,
      });
      const financialContext = this.buildFinancialContext(transactions);

      // 4. Construct Messages
      const messages: any[] = [
        {
          role: 'system',
          content: `You are a helpful personal financial assistant. You have access to the user's recent transactions and can create new transactions.
          
Current Financial Context:
${financialContext}

When the user asks to create a transaction, use the 'create_transaction' tool.
Be concise and helpful.`,
        },
        ...history.reverse().map(m => ({
          role: m.role,
          content: m.content,
        })),
        {
          role: 'user',
          content: message,
        },
      ];

      // 5. Tool Definitions
      const tools = [
        {
          type: 'function',
          function: {
            name: 'create_transaction',
            description: 'Create a new financial transaction (income or expense) for the user.',
            parameters: {
              type: 'object',
              properties: {
                amount: { type: 'number', description: 'The amount of the transaction.' },
                type: { type: 'string', enum: ['income', 'expense'], description: 'The type of transaction.' },
                description: { type: 'string', description: 'A brief description of the transaction.' },
                category: { 
                  type: 'string', 
                  enum: ['food', 'transport', 'entertainment', 'shopping', 'bills', 'healthcare', 'education', 'salary', 'investment', 'other'],
                  description: 'The category of the transaction.' 
                },
                date: { type: 'string', description: 'ISO date string of the transaction. Defaults to now if not specified.' }
              },
              required: ['amount', 'type', 'description'],
            },
          },
        },
      ];

      // 6. Call LLM
      let finalResponse = '';
      
      const completion = await this.groq.chat.completions.create({
        messages: messages,
        model: 'llama-3.3-70b-versatile',
        temperature: 0.7,
        max_tokens: 500,
        tools: tools as any,
        tool_choice: 'auto',
      });

      const responseMessage = completion.choices[0]?.message;

      // 7. Handle Tool Calls
      if (responseMessage.tool_calls) {
        messages.push(responseMessage); // Add assistant message with tool calls to history

        for (const toolCall of responseMessage.tool_calls) {
          if (toolCall.function.name === 'create_transaction') {
            try {
              const args = JSON.parse(toolCall.function.arguments);
              
              // Validate and format args
              const transactionData = {
                amount: Number(args.amount),
                type: args.type as TransactionType,
                description: args.description,
                category: args.category as any,
                date: args.date ? new Date(args.date) : new Date(),
              };

              // Categorize if missing (though LLM usually provides it)
              if (!transactionData.category) {
                 transactionData.category = await this.categorizeTransaction(transactionData.description);
              }

              // Execute Tool
              const result = await this.transactionsService.create(userId, transactionData as any);
              
              // Add Tool Output to Messages
              messages.push({
                role: 'tool',
                tool_call_id: toolCall.id,
                name: toolCall.function.name,
                content: JSON.stringify({ success: true, transactionId: result.id, message: 'Transaction created successfully' }),
              });

            } catch (err) {
              messages.push({
                role: 'tool',
                tool_call_id: toolCall.id,
                name: toolCall.function.name,
                content: JSON.stringify({ success: false, error: err.message }),
              });
            }
          }
        }

        // 8. Get Final Response after Tool Execution
        const secondResponse = await this.groq.chat.completions.create({
            messages: messages,
            model: 'llama-3.3-70b-versatile',
       });
       
       finalResponse = secondResponse.choices[0]?.message?.content || 'Transaction processed.';

      } else {
        finalResponse = responseMessage.content || 'I processed that.';
      }

      // 9. Save Assistant Response
      await this.chatMessageRepository.save({
        userId,
        role: 'assistant',
        content: finalResponse,
      });

      return {
        response: finalResponse,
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

  async scanReceipt(userId: string, file: Express.Multer.File) {
    if (!this.groq) {
      return { message: 'AI service not configured' };
    }

    try {
      const base64Image = file.buffer.toString('base64');
      const dataUrl = `data:${file.mimetype};base64,${base64Image}`;

      const completion = await this.groq.chat.completions.create({
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Analyze this receipt/payment screenshot. Extract the transaction details and return them as a JSON object with these fields: amount (number), description (string, merchant name or what was paid for), date (ISO string), type (likely "expense"). If you cannot find details, return null.',
              },
              {
                type: 'image_url',
                image_url: {
                  url: dataUrl,
                },
              },
            ],
          },
        ],
        model: 'meta-llama/llama-4-scout-17b-16e-instruct',
        temperature: 0.1,
        max_tokens: 300,
        response_format: { type: 'json_object' },
      });

      const result = JSON.parse(completion.choices[0]?.message?.content || '{}');

      if (result && result.amount && result.description) {
        // Create transaction
        const transactionData = {
          amount: Number(result.amount),
          type: (result.type as TransactionType) || 'expense',
          description: result.description,
          category: TransactionCategory.OTHER, // Default, allow user/AI to refine later or auto-cat here
          date: result.date ? new Date(result.date) : new Date(),
        };

        // Categorize
        if (!transactionData.category || transactionData.category === TransactionCategory.OTHER) {
           transactionData.category = await this.categorizeTransaction(transactionData.description);
        }

        const transaction = await this.transactionsService.create(userId, transactionData as any);

        return {
          success: true,
          message: 'Transaction scanned and created successfully',
          transaction,
        };
      }

      return {
        success: false,
        message: 'Could not extract transaction details from the image.',
      };

    } catch (error) {
      this.logger.error('Receipt scanning error:', error);
      return {
        success: false,
        message: 'Failed to process receipt image.',
        error: error.message,
      };
    }
  }

  async getChatHistory(userId: string) {
    return this.chatMessageRepository.find({
      where: { userId },
      order: { timestamp: 'ASC' },
      take: 50,
    });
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

Spending by Category:
${Object.entries(categoryBreakdown)
  .map(([cat, amount]) => `- ${cat}: $${amount.toFixed(2)}`)
  .join('\n')}

Recent Transactions:
${recentTransactions.map((t) => `- ${t.date}: ${t.type} $${t.amount} (${t.category}) - ${t.description}`).join('\n')}`;
  }
}

