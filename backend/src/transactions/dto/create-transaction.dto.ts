import { IsEnum, IsNumber, IsString, IsDateString, IsOptional } from 'class-validator';
import { TransactionType, TransactionCategory } from '../transaction.entity';

export class CreateTransactionDto {
  @IsNumber()
  amount: number;

  @IsEnum(TransactionType)
  type: TransactionType;

  @IsOptional()
  @IsEnum(TransactionCategory)
  category?: TransactionCategory;

  @IsString()
  description: string;

  @IsDateString()
  date: Date;

  @IsOptional()
  @IsString()
  notes?: string;
}
