import { Column, CreateDateColumn, DeleteDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn, Relation, UpdateDateColumn } from "typeorm";
import { User } from "../userEntities/user.entity";


@Entity('refresh_token')
export class RefreshToken {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index()
    @Column('text')
    token!: string;

    @Column()
    userId!: string;

    @Index()
    @Column({ type: 'uuid', nullable: true })
    familyId?: string;

    @Column({ default: false })
    revoked!: boolean;

    
    @Column({ nullable: true })
    ipAddress?: string;
  
    @Column({ nullable: true })
    userAgent?: string;
    @Column()
    expiresAt!: Date;
    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    @DeleteDateColumn()
    deletedAt?: Date;
    @ManyToOne(() => User, (user) => user.refreshTokens, { onDelete: 'CASCADE' })
    user!: Relation<User>;
}