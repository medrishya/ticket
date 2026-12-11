// src/concerts/dto/create-concert.dto.ts
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsISO8601,
  MaxLength,
} from 'class-validator';

import { IsFutureOrNowISO8601 } from '../../common/validators/is-future-or-now-iso8601.validator';

export enum ConcertStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  ON_SALE = 'ON_SALE',
  SOLD_OUT = 'SOLD_OUT',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
}

export class CreateConcertDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  venue: string;

  @IsISO8601({ strict: true })
  @IsFutureOrNowISO8601()
  @IsDateString()
  startsAt: string;

  @IsOptional()
  @IsEnum(ConcertStatus)
  status?: ConcertStatus;
}
