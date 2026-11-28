import { Controller, Get, Post, Body, Req, UseGuards } from '@nestjs/common';
import { BudgetService } from './budget.service';
import { JwtAuthGuard, AuthenticatedRequest } from '../../common/auth/jwt-auth.guard';

@Controller('budget')
@UseGuards(JwtAuthGuard)
export class BudgetController {
  constructor(private readonly budgetService: BudgetService) {}

  @Get('summary')
  async getSummary(@Req() req: AuthenticatedRequest) {
    return this.budgetService.getBudgetSummary(req.user.userId);
  }

  @Get('transactions')
  async getTransactions(@Req() req: AuthenticatedRequest) {
    return this.budgetService.getTransactions(req.user.userId);
  }

  @Post('transactions')
  async createTransaction(@Req() req: AuthenticatedRequest, @Body() body: any) {
    return this.budgetService.createTransaction(req.user.userId, body);
  }
}
