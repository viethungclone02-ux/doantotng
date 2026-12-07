import { Controller, Post, Body, Req, UseGuards } from '@nestjs/common';
import { AiService, AiContext, ChatMessage } from './ai.service';
import { OptionalJwtAuthGuard, AuthenticatedRequest } from '../../common/auth/jwt-auth.guard';

@Controller('ai')
@UseGuards(OptionalJwtAuthGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('chat')
  async chat(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      message: string;
      context?: AiContext;
      history?: ChatMessage[];
    },
  ) {
    const context: AiContext = {
      ...(body.context || {}),
      userId: req.user?.userId || body.context?.userId,
    };
    const reply = await this.aiService.chat(body.message, context, body.history);
    return {
      success: true,
      reply,
    };
  }

  @Post('rescue-waste')
  async rescueWaste(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      expiringItems: string[];
      allPantryItems?: string[];
      remainingBudget?: number;
      customPrompt?: string;
      allergies?: string[];
      dislikes?: string[];
      goal?: string;
      webContext?: Record<string, any>;
    },
  ) {
    const recipe = await this.aiService.rescuePantry(body.expiringItems, body.remainingBudget, {
      userId: req.user?.userId,
      allergies: body.allergies,
      dislikes: body.dislikes,
      goal: body.goal,
      customPrompt: body.customPrompt,
      allPantryItems: body.allPantryItems,
      webContext: body.webContext,
    });
    return {
      success: true,
      recipe,
    };
  }

  @Post('weekly-plan')
  async weeklyPlan(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      goal: 'bulking' | 'cutting' | 'clean';
      weeklyBudget: number;
      preferences?: string;
      allergies?: string[];
      dislikes?: string[];
      targetCalories?: number;
    },
  ) {
    const plan = await this.aiService.generateWeeklyPlan(body.goal, body.weeklyBudget, body.preferences, {
      userId: req.user?.userId,
      allergies: body.allergies,
      dislikes: body.dislikes,
      targetCalories: body.targetCalories,
    });
    return {
      success: true,
      plan,
    };
  }
}
