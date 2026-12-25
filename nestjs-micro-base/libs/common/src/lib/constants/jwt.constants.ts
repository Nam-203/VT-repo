import { ETokenType } from "../enum/token.enum";

type JwtConfigKeyType = {
  [key in keyof typeof ETokenType as key extends string ? key : never]: {
    secret: string;
    expires: string;
  };
};

type Writable<T> = { -readonly [P in keyof T]: T[P] };

export const JwtConfigKey: Writable<JwtConfigKeyType> = Object.keys(ETokenType)
  .filter((key) => isNaN(Number(key)))
  .reduce((acc, key) => {
    acc[key as keyof JwtConfigKeyType] = {
      secret: `JWT_${key.toUpperCase()}_TOKEN_SECRET`,
      expires: `JWT_${key.toUpperCase()}_TOKEN_EXPIRATION_TIME`
    };
    return acc;
  }, {} as Writable<JwtConfigKeyType>);
