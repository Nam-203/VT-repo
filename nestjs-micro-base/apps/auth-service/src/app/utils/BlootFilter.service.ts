import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '@libs/common';
import { BloomFilter } from './bloom-filter';

/** Optimal filter size for up to ~10k users with <1 % false-positive rate. */
const BLOOM_FILTER_SIZE = 100_000;

/**
 * Service that seeds a Bloom Filter with every existing email and username
 * on startup, then provides fast pre-checks before hitting the database.
 *
 * Strategy:
 *  - `false` from filter  → value is definitely new (skip DB query entirely)
 *  - `true`  from filter  → value *may* exist → run DB confirmation query
 */
@Injectable()
export class BloomFilterService implements OnModuleInit {
  private readonly emailFilter: BloomFilter;
  private readonly usernameFilter: BloomFilter;

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {
    this.emailFilter = new BloomFilter(BLOOM_FILTER_SIZE);
    this.usernameFilter = new BloomFilter(BLOOM_FILTER_SIZE);
  }

  async onModuleInit(): Promise<void> {
    await this.seedFilters();
  }

  /**
   * Load all existing user emails and names into their respective filters.
   * Uses a streaming select to avoid loading full entity graphs.
   */
  private async seedFilters(): Promise<void> {
    const users = await this.userRepository.find({
      select: { email: true, name: true },
    });
    for (const user of users) {
      this.emailFilter.add(user.email.toLowerCase());
      if (user.name) {
        this.usernameFilter.add(user.name.toLowerCase());
      }
    }
  }

  /**
   * Register a new email in the filter after a successful user creation.
   * Call this whenever a new user is persisted.
   */
  registerEmail(email: string): void {
    this.emailFilter.add(email.toLowerCase());
  }

  /**
   * Register a new username in the filter after a successful user creation.
   */
  registerUsername(username: string): void {
    this.usernameFilter.add(username.toLowerCase());
  }

  /**
   * Check whether an email address already exists.
   *
   * Returns `true`  → probably exists (caller should verify with DB).
   * Returns `false` → definitely does not exist.
   */
  isEmailProbablyTaken(email: string): boolean {
    return this.emailFilter.has(email.toLowerCase());
  }

  /**
   * Check whether a username already exists.
   *
   * Returns `true`  → probably exists (caller should verify with DB).
   * Returns `false` → definitely does not exist.
   */
  isUsernameProbablyTaken(username: string): boolean {
    return this.usernameFilter.has(username.toLowerCase());
  }
}