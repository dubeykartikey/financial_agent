import { IsEnum, IsNumber, IsString } from 'class-validator';
import { TransactionCategory } from '../../transactions/transaction.entity';

export class CreateBudgetDto {
  @IsEnum(TransactionCategory)
  category: TransactionCategory;

  @IsNumber()
  amount: number;

  @IsString()
  @IsEnum(['monthly', 'weekly', 'yearly'])
  period: 'monthly' | 'weekly' | 'yearly';
}
