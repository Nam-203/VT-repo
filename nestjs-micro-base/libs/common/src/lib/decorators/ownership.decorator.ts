import { SetMetadata } from '@nestjs/common';

export const OWNERSHIP_KEY = 'ownership';

export interface OwnershipOptions {
    source?: 'params' | 'body' | 'query';
    key: string;
}

export const CheckOwnership = (
    options: OwnershipOptions = { source: 'params', key: 'id' },
) => SetMetadata(OWNERSHIP_KEY, options);