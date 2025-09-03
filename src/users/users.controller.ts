import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, ValidationPipe } from '@nestjs/common';
import { CreateUserRequest } from './dto/create-user.request';
import { UpdateUserRequest } from './dto/update-user.request';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
    constructor(private readonly userService: UsersService) { }

    @Get()
    async findAll() {
        return this.userService.fetchUsers()
    }

    @Post()
    async createUser(@Body(ValidationPipe) request: CreateUserRequest) {
        this.userService.insertUser(request)
    }

    @Get(':id')
    findUser(@Param('id', ParseIntPipe) id: number) {
        return this.userService.findUserById(id)
    }

    @Put(':id')
    updateUser(@Param('id', ParseIntPipe) id: number, @Body(ValidationPipe) request: UpdateUserRequest) {
        return this.userService.updateUser(id, request)
    }

    @Delete(':id')
    deleteUser(@Param('id') id: number) {
        return this.userService.deleteUser(id)
    }
}
