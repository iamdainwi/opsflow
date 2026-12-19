import { IsBase64, IsString, Matches, MaxLength } from 'class-validator';

export class Upload {
  @IsString()
  @Matches(/^[^/\\\r\n]+\.(png|jpe?g)$/i)
  @MaxLength(180)
  name: string;
  @IsBase64() @MaxLength(2800000) data: string;
}
