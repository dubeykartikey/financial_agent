import { Controller, Post, Body, UseGuards, Request, Get, UseInterceptors, UploadedFile, ParseFilePipe, MaxFileSizeValidator, FileTypeValidator } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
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

  @Post('scan')
  @UseInterceptors(FileInterceptor('file'))
  scanReceipt(
    @Request() req,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 }), // 5MB
          new FileTypeValidator({ fileType: /(jpg|jpeg|png|webp)$/ }),
        ],
      }),
    )
    file: Express.Multer.File,
  ) {
    return this.aiService.scanReceipt(req.user.userId, file);
  }

  @Get('history')
  getHistory(@Request() req) {
    return this.aiService.getChatHistory(req.user.userId);
  }

  @Get('insights')
  getInsights(@Request() req) {
    return this.aiService.getInsights(req.user.userId);
  }
}
