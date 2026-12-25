import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';

export class VerifyOtpDto {
  @ApiProperty({ example: '123456' })
  @IsNotEmpty()
  @IsString()
  otp!: string;

  @ApiProperty({ example: 'user@example.com' })
  @IsNotEmpty()
  @IsString()
  email!: string;
}
export class ResendOtpDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsNotEmpty()
  @IsEmail()
  email!: string;
}
export class ForgotPasswordDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsNotEmpty()
  @IsString()
  email!: string;
}
export class VerifyForgotPasswordDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsNotEmpty()
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'some-reset-password-token' })
  @IsNotEmpty()
  @IsString()
  token!: string;

  @ApiProperty({ example: '123456' })
  @IsNotEmpty()
  @IsString()
  otp!: string;
}
export class ResetPasswordDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsNotEmpty()
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'NewPassword123!' })
  @IsNotEmpty()
  @IsString()
  @Matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/,
    {
      message:
        'Password must be at least 8 characters long and include uppercase, lowercase, number, and special character',
    }
  )
  password!: string;

  @ApiProperty({ example: 'NewPassword123!' })
  @IsNotEmpty({ message: 'confirm password is required ' })
  comfirmPassword!: string;

  @ApiProperty({ example: 'some-reset-password-token' })
  @IsNotEmpty()
  @IsString()
  token!: string;

  @ApiProperty({ example: '123456' })
  @IsNotEmpty()
  @IsString()
  otp!: string;
}
export class resentForgotPassword {
  @ApiProperty({ example: 'user@example.com' })
  @IsNotEmpty()
  @IsEmail()
  email!: string;
}
export class CheckExitUserDto {
  @ApiProperty({ example: 'user' })
  @IsOptional()
  @IsString()
  username!: string;

  @ApiProperty({ example: 'user@example.com' })
  @IsOptional()
  @IsString()
  email!: string;
}

