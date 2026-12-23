import { BadRequestException, Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from './auth.guard';
import { OperationsService } from './operations.service';

@Controller('operations')
@UseGuards(AuthGuard)
export class OperationsController {
  constructor(private readonly _operations: OperationsService) {}

  @Post()
  create(@Req() { userId }: { userId: string }, @Body() body: { title?: string; organizationId: string }) {
    if (!body.title?.trim()) {
      throw new BadRequestException('title is required');
    }
    return this._operations.create(userId, { title: body.title.trim(), organizationId: body.organizationId });
  }

  @Get(':id')
  find(@Req() { userId }: { userId: string }, @Param('id') id: string) {
    return this._operations.find(userId, id);
  }
}
