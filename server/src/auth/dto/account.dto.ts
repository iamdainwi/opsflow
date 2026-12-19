import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  IsTimeZone,
  Max,
  Min,
  MaxLength,
  MinLength,
  ArrayMinSize,
  ArrayMaxSize,
  Matches,
} from 'class-validator';
import { LoginUserDto, RegisterUserDto } from './auth.dto.js';
export class Setup extends RegisterUserDto {
  @IsString() @MinLength(24) @MaxLength(256) token: string;
  @IsString() @MinLength(1) @MaxLength(100) company: string;
  @IsTimeZone() timezone: string;
}
export class Settings {
  @IsString() @MinLength(1) @MaxLength(100) name: string;
  @IsTimeZone() timezone: string;
  @Min(0) @Max(23) @IsInt() startHour: number;
  @Min(1) @Max(24) @IsInt() endHour: number;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  weekdays: number[];
  @IsOptional()
  @Matches(/^data:image\/(png|jpeg);base64,[a-zA-Z0-9+/=]+$/)
  @MaxLength(60000)
  logo?: string;
}
export class Address {
  @IsEmail() @MaxLength(254) email: string;
}
export class Password {
  @IsString() @MinLength(10) @MaxLength(72) password: string;
}
export class Accept extends Password {
  @IsString() @MinLength(32) token: string;
  @IsOptional() @IsString() @MaxLength(100) name?: string;
}
export class Change extends Password {
  @IsString() current: string;
}
export class Suspension {
  @IsBoolean() suspended: boolean;
}
export class Enroll extends LoginUserDto {
  @IsOptional() @IsString() enrollment?: string;
}
