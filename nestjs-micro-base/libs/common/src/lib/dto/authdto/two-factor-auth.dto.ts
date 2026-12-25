import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { ETwoFactorType } from '../../enum/two-factor-type.enum';

/** Starts the 2FA setup process – determines which mode (APP or PIN) to activate */
export class Generate2faSetupDto {
  @ApiProperty({
    description: 'The user email',
    example: 'user@example.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @ApiProperty({
    description: 'Type of 2FA to set up: APP (Authenticator) or PIN (static PIN)',
    enum: ETwoFactorType,
    example: ETwoFactorType.APP,
  })
  @IsEnum(ETwoFactorType)
  @IsNotEmpty()
  type!: ETwoFactorType;
}

/** Sent after login when 2FA is enabled – user presents a TOTP code or PIN */
export class Verify2faLoginDto {
  @ApiProperty({
    description: 'Challenge id returned by the login step when 2FA is required',
    example: '3b241101-e2bb-4255-8caf-4136c566a962',
  })
  @IsUUID()
  @IsNotEmpty()
  challengeId!: string;

  @ApiProperty({
    description: 'The 6-digit TOTP code from the authenticator app, or the user PIN',
    example: '123456',
  })
  @IsString()
  @IsNotEmpty()
  twoFactorCode!: string;
}

/** Sent to confirm and activate 2FA setup */
export class Verify2faSetupDto {
  @ApiProperty({
    description: 'The user email',
    example: 'user@example.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @ApiProperty({
    description: 'The 6-digit TOTP code from authenticator app (APP mode), or the PIN the user wants to set (PIN mode)',
    example: '123456',
  })
  @IsString()
  @IsNotEmpty()
  twoFactorCode!: string;

  @ApiProperty({
    description: 'The OTP sent to the user email for identity verification',
    example: '654321',
  })
  @IsString()
  @IsNotEmpty()
  otp!: string;

  @ApiProperty({
    description: 'The type of 2FA being set up: APP or PIN',
    enum: ETwoFactorType,
    example: ETwoFactorType.APP,
  })
  @IsEnum(ETwoFactorType)
  @IsNotEmpty()
  type!: ETwoFactorType;
}
export class Update2faDto {
  @ApiProperty({
    description: 'The user email',
    example: 'user@example.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @ApiProperty({
    description: 'The 6-digit OTP sent to the user email',
    example: '123456',
  })
  @IsString()
  @IsNotEmpty()
  otp!: string;

  @IsString()
  @IsNotEmpty()
  twoFactorCode!: string;

  @ApiPropertyOptional({
    description:
      'Deprecated and ignored: this endpoint can only (re)enable 2FA. Use the disable-2FA flow to turn it off.',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  isTwoFactorEnabled?: boolean;

  @ApiProperty({
    description: 'Type of 2FA: APP or PIN',
    enum: ETwoFactorType,
    example: ETwoFactorType.APP,
  })
  @IsEnum(ETwoFactorType)
  @IsNotEmpty()
  type!: ETwoFactorType;
}

/** Sent to disable 2FA – requires the OTP delivered to the user's email */
export class Disable2faDto {
  @ApiProperty({
    description: 'The user email',
    example: 'user@example.com',
  })
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @ApiProperty({
    description: 'The 6-digit OTP sent to the user email for identity verification',
    example: '123456',
  })
  @IsString()
  @IsNotEmpty()
  otp!: string;
}