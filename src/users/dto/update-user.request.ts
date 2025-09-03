import { IsEmail, IsNotEmpty } from "class-validator"

export class UpdateUserRequest {
    @IsNotEmpty()
    @IsEmail()
    email: string

    @IsNotEmpty()
    password: string
}