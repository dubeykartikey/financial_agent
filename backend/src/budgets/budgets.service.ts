import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { Budget } from './budget.entity';
import { Transaction, TransactionType } from '../transactions/transaction.entity';
import { CreateBudgetDto } from './dto/create-budget.dto';
import { UpdateBudgetDto } from './dto/update-budget.dto';

@Injectable()
export class BudgetsService {
  constructor(
    @InjectRepository(Budget)
    private budgetRepository: Repository<Budget>,
    @InjectRepository(Transaction)
    private transactionRepository: Repository<Transaction>,
  ) {}

  async create(userId: string, createBudgetDto: CreateBudgetDto) {
    const budget = this.budgetRepository.create({
      ...createBudgetDto,
      userId,
    });
    return this.budgetRepository.save(budget);
  }

  async findAll(userId: string) {
    const budgets = await this.budgetRepository.find({
      where: { userId },
    });

    // Calculate spending for each budget
    const budgetsWithSpending = await Promise.all(
      budgets.map(async (budget) => {
        const spent = await this.calculateSpending(userId, budget);
        return {
          ...budget,
          spent,
          remaining: Number(budget.amount) - spent,
          percentage: (spent / Number(budget.amount)) * 100,
        };
      }),
    );

    return budgetsWithSpending;
  }

  async findOne(id: string, userId: string) {
    const budget = await this.budgetRepository.findOne({
      where: { id, userId },
    });

    if (budget) {
      const spent = await this.calculateSpending(userId, budget);
      return {
        ...budget,
        spent,
        remaining: Number(budget.amount) - spent,
        percentage: (spent / Number(budget.amount)) * 100,
      };
    }

    return null;
  }

  async update(id: string, userId: string, updateBudgetDto: UpdateBudgetDto) {
    await this.budgetRepository.update({ id, userId }, updateBudgetDto);
    return this.findOne(id, userId);
  }

  async remove(id: string, userId: string) {
    await this.budgetRepository.delete({ id, userId });
    return { message: 'Budget deleted successfully' };
  }

  private async calculateSpending(userId: string, budget: Budget): Promise<number> {
    const { startDate, endDate } = this.getPeriodDates(budget.period);

    const transactions = await this.transactionRepository.find({
      where: {
        userId,
        category: budget.category,
        type: TransactionType.EXPENSE,
        date: Between(startDate, endDate),
      },
    });

    return transactions.reduce((sum, t) => sum + Number(t.amount), 0);
  }

  private getPeriodDates(period: 'monthly' | 'weekly' | 'yearly'): { startDate: Date; endDate: Date } {
    const now = new Date();
    const endDate = new Date();

    let startDate: Date;

    switch (period) {
      case 'weekly':
        startDate = new Date(now);
        startDate.setDate(now.getDate() - 7);
        break;
      case 'monthly':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case 'yearly':
        startDate = new Date(now.getFullYear(), 0, 1);
        break;
    }

    return { startDate, endDate };
  }
}
