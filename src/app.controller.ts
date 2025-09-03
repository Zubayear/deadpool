import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { PokesService } from './pokes/pokes.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService, private readonly pokeService: PokesService) { }

  @Get()
  getHello() {
    return this.pokeService.findAll()
  }
}
