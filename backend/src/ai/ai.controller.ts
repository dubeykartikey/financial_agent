import { Controller, Post, Body, UseGuards, Request, Get } from '@nestjs/common';
import { AiService } from './ai.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ChatDto } from './dto/chat.dto';

@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('chat')
  chat(@Request() req, @Body() chatDto: ChatDto) {
    return this.aiService.chat(req.user.userId, chatDto.message);
  }

  @Get('insights')
  getInsights(@Request() req) {
    return this.aiService.getInsights(req.user.userId);
  }
}
