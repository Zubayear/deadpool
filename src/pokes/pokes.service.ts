import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class PokesService {
    constructor(private readonly httpService: HttpService) { }

    async findAll() {
        const response1$ = this.httpService.get('https://pokeapi.co/api/v2/pokemon/ditto')
        const response2$ = this.httpService.get('https://pokeapi.co/api/v2/pokemon/ditto')
        const response3$ = this.httpService.get('https://pokeapi.co/api/v2/pokemon/ditto')
        const [api1Response, api2Response, api3Response] = await Promise.all([
            firstValueFrom(response1$),
            firstValueFrom(response2$),
            firstValueFrom(response3$)
        ])

        return {
            api1: api1Response.data,
            api2: api2Response.data,
            api3: api3Response.data
        }
    }
}
