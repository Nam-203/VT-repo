import {
  Entity,
  CreateDateColumn,
  DeleteDateColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
@Entity()
export abstract class BaseEntity {
  @ApiProperty({
    description: 'The unique identifier of the entity',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ApiProperty({
    description: 'The date and time when the entity was created',
    example: '2022-01-01T00:00:00.000Z',
  })
  @CreateDateColumn()
  createdAt!: Date;

  @ApiProperty({
    description: 'The date and time when the entity was last updated',
    example: '2022-01-01T00:00:00.000Z',
  })
  @UpdateDateColumn()
  updatedAt!: Date;
  @DeleteDateColumn({ nullable: true })
  deletedAt?: Date;
}
