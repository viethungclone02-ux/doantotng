import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RecipesModule } from './modules/recipes/recipes.module';
import { PantryModule } from './modules/pantry/pantry.module';
import { MealPlansModule } from './modules/meal-plans/meal-plans.module';
import { GroceryModule } from './modules/grocery/grocery.module';
import { AiModule } from './modules/ai/ai.module';
import { BudgetModule } from './modules/budget/budget.module';
import { UserModule } from './modules/user/user.module';
import { AuthModule } from './modules/auth/auth.module';
import { AdminModule } from './modules/admin/admin.module';

@Module({
  imports: [
    // 1. Đọc file cấu hình .env
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['backend/.env', '.env'],
    }),

    // 2. Kết nối TypeORM vào Microsoft SQL Server 2019
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        const host = configService.get<string>('DB_HOST', 'localhost');
        const port = parseInt(configService.get<string>('DB_PORT', '1433'), 10);
        const username = configService.get<string>('DB_USERNAME', 'sa');
        const password = configService.get<string>('DB_PASSWORD', '');
        const database = configService.get<string>('DB_NAME', 'SmartMealVN');

        return {
          type: 'mssql',
          host,
          port,
          username,
          password,
          database,
          options: {
            encrypt: false,
            trustServerCertificate: true,
          },
          extra: {
            requestTimeout: 30000,
          },
          autoLoadEntities: false,
          synchronize: false,
          retryAttempts: 10,
          retryDelay: 3000,
        };
      },
      inject: [ConfigService],
    }),

    // 3. Các phân hệ nghiệp vụ cốt lõi
    AuthModule,
    RecipesModule,
    PantryModule,
    MealPlansModule,
    GroceryModule,
    AiModule,
    BudgetModule,
    UserModule,
    AdminModule,
  ],
})
export class AppModule {}
