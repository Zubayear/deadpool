import { IsDateString, IsString } from "class-validator";

export class SearchDto {
    @IsString()
    location: string;
    @IsDateString()
    checkin: string;
    @IsDateString()
    checkout: string;
}