import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { TransactionsModule } from './transactions/transactions.module';
import { BudgetsModule } from './budgets/budgets.module';
import { AiModule } from './ai/ai.module';
import { User } from './users/user.entity';
import { Transaction } from './transactions/transaction.entity';
import { Budget } from './budgets/budget.entity';
import { ChatMessage } from './ai/chat-message.entity';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true, // Makes ConfigModule available globally
    }),
    TypeOrmModule.forRoot({
      type: 'sqlite',
      database: 'financial_agent.db',
      entities: [User, Transaction, Budget, ChatMessage],
      synchronize: true, // Auto-create tables (disable in production)
    }),
    AuthModule,
    TransactionsModule,
    BudgetsModule,
    AiModule,
  ],
})
export class AppModule {}

