import { Module } from '@nestjs/common';
import { Clock } from './clock';
import { OperationsController } from './operations.controller';
import { OperationsService } from './operations.service';
import { OrganizationsService } from './organizations.service';

@Module({
  controllers: [OperationsController],
  providers: [Clock, OperationsService, OrganizationsService],
})
export class OperationsModule {}
