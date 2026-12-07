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
    // Cô lập tuyệt đối theo UserId từ JWT (chỉ fallback body.context.userId khi không có JWT? Không — tránh rò rỉ dữ liệu tài khoản khác!)
    const context: AiContext = {
      ...(body?.context || {}),
      userId: req.user?.userId,
    };
    const result = await this.aiService.chatWithMeta(
      String(body?.message ?? ''),
      context,
      Array.isArray(body?.history) ? body.history : [],
    );
    return {
      success: true,
      reply: result.text,
      providerUsed: result.providerUsed,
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
    const result = await this.aiService.rescuePantryWithMeta(
      Array.isArray(body?.expiringItems) ? body.expiringItems : [],
      body?.remainingBudget,
      {
        userId: req.user?.userId,
        allergies: Array.isArray(body?.allergies) ? body.allergies : undefined,
        dislikes: Array.isArray(body?.dislikes) ? body.dislikes : undefined,
        goal: body?.goal,
        customPrompt: body?.customPrompt,
        allPantryItems: Array.isArray(body?.allPantryItems) ? body.allPantryItems : undefined,
        webContext: body?.webContext,
      },
    );
    return {
      success: true,
      recipe: result.text,
      providerUsed: result.providerUsed,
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
    const result = await this.aiService.generateWeeklyPlanWithMeta(
      body?.goal || 'clean',
      Number(body?.weeklyBudget || 0),
      body?.preferences,
      {
        userId: req.user?.userId,
        allergies: Array.isArray(body?.allergies) ? body.allergies : undefined,
        dislikes: Array.isArray(body?.dislikes) ? body.dislikes : undefined,
        targetCalories: body?.targetCalories,
      },
    );
    return {
      success: true,
      plan: result.text,
      providerUsed: result.providerUsed,
    };
  }
}
