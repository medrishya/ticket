import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsISO8601,
  IsString,
  MaxLength,
} from 'class-validator';
import { ConcertStatus } from './create-concert.dto';
import { IsFutureOrNowISO8601 } from '../../common/validators/is-future-or-now-iso8601.validator';

export class UpdateConcertDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  venue?: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  @IsFutureOrNowISO8601()
  @IsDateString()
  startsAt?: string;

  @IsOptional()
  @IsEnum(ConcertStatus)
  status?: ConcertStatus;
}
