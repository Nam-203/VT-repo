import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModuleAsyncOptions, JwtSignOptions } from '@nestjs/jwt';
import { JwtConfigKey } from '../../constants/jwt.constants';

export const jwtConfig: JwtModuleAsyncOptions = {
  imports: [ConfigModule],
  useFactory: async (configService: ConfigService) => ({
    secret: configService.get<string>(JwtConfigKey.access.secret),
    signOptions: {
      expiresIn: (configService.get<string>(JwtConfigKey.access.expires) ??
        '15m') as JwtSignOptions['expiresIn'],
    },
  }),
  inject: [ConfigService],
};
