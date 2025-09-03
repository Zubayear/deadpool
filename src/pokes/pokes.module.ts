import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { PokesService } from './pokes.service';

@Module({
    imports: [HttpModule.register({
        timeout: 5000,
        maxRedirects: 5,
    })],
    providers: [PokesService],
    exports: [PokesService]
})
export class PokesModule { }
