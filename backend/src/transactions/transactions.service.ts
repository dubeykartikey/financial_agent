import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { Transaction, TransactionCategory } from './transaction.entity';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { AiService } from '../ai/ai.service';

@Injectable()
export class TransactionsService {
  constructor(
    @InjectRepository(Transaction)
    private transactionRepository: Repository<Transaction>,
    @Inject(forwardRef(() => AiService))
    private aiService: AiService,
  ) {}

  async create(userId: string, createTransactionDto: CreateTransactionDto) {
    let category = createTransactionDto.category;

    // If no category provided, use AI to categorize
    if (!category && createTransactionDto.description) {
      category = await this.aiService.categorizeTransaction(createTransactionDto.description);
    }

    const transaction = this.transactionRepository.create({
      ...createTransactionDto,
      category: category || TransactionCategory.OTHER,
      userId,
    });

    return this.transactionRepository.save(transaction);
  }

  async findAll(userId: string, filters?: any) {
    const query: any = { userId };

    if (filters?.category) {
      query.category = filters.category;
    }

    if (filters?.type) {
      query.type = filters.type;
    }

    if (filters?.startDate && filters?.endDate) {
      query.date = Between(new Date(filters.startDate), new Date(filters.endDate));
    }

    return this.transactionRepository.find({
      where: query,
      order: { date: 'DESC' },
    });
  }

  async findOne(id: string, userId: string) {
    return this.transactionRepository.findOne({
      where: { id, userId },
    });
  }

  async update(id: string, userId: string, updateTransactionDto: UpdateTransactionDto) {
    await this.transactionRepository.update({ id, userId }, updateTransactionDto);
    return this.findOne(id, userId);
  }

  async remove(id: string, userId: string) {
    await this.transactionRepository.delete({ id, userId });
    return { message: 'Transaction deleted successfully' };
  }

  async getStats(userId: string, startDate?: Date, endDate?: Date) {
    const query: any = { userId };

    if (startDate && endDate) {
      query.date = Between(startDate, endDate);
    }

    const transactions = await this.transactionRepository.find({ where: query });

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

    return {
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
      categoryBreakdown,
      transactionCount: transactions.length,
    };
  }
}
