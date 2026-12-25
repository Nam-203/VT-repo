import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsNotEmpty({message: 'Email or phone is required'})
  identifier!: string;

  @ApiProperty({ example: 'password123' })
  @IsNotEmpty({message: 'Password is required'})
  @IsString()   
  password!: string;
}
export class RefreshTokenDto {
  @ApiProperty({ example: 'some-refresh-token', required: false })
  @IsOptional()
  @IsString()
  refreshToken?: string;
}

export class NewAccessTokenDto {
  @ApiProperty({ example: 'some-refresh-token', required: false })
  @IsOptional()
  @IsString()
  refreshToken?: string;
}

export {
  RefreshTokenDto as refreshTokenDto,
  NewAccessTokenDto as newAccessTokenDto,
};

export interface RefreshTokenContext {
  ipAddress?: string;
  userAgent?: string;
}

export interface RefreshTokenPayload extends RefreshTokenContext {
  refreshToken: string;
}

export interface TokenPairResult {
  accessToken: string;
  refreshToken: string;
}

export interface LogoutUserPayload {
  refreshToken: string;
  userId: string;
}

/** Internal payload: userId always comes from the verified JWT, never from the client. */
export class LogoutAllDevicesPayload {
  @IsNotEmpty()
  @IsString()
  userId!: string;
}
/** Internal payload: userId always comes from the verified JWT, never from the client. */
export class LogoutByDevicePayload {
  @IsNotEmpty()
  @IsString()
  userId!: string;

  @IsNotEmpty()
  @IsString()
  tokenId!: string;
}
export class logoutAllDevicesDto {
  @ApiProperty({ example: '1' })
  @IsNotEmpty()
  @IsString()
  id!:string
}
