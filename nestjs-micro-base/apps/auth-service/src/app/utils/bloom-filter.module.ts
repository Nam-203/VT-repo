import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '@libs/common';
import { BloomFilterService } from './BlootFilter.service';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  providers: [BloomFilterService],
  exports: [BloomFilterService],
})
export class BloomFilterModule { }
