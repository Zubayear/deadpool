import { HttpService } from '@nestjs/axios';
import { Injectable } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';
import { SearchResponseDto } from './dto/search.response.dto';

@Injectable()
export class SearchService {
    constructor(private readonly httpService: HttpService) { }
    private searches: Map<string, SearchResponseDto> = new Map();

    async startSearch(searchKey: string) {

        const cached = this.searches.get(searchKey)
        if (cached) {
            return cached
        }

        const internalData = await this.searchInternalInventory(searchKey)

        this.searches.set(searchKey, {
            internalData,
            externalData: [],
            status: 'partial'
        })

        return { searchKey, internalData, status: 'partial' }
    }

    private async searchInternalInventory(searchKey: any) {
        // Simulate internal DB fetch
        return [
            { hotel: 'Internal Hotel A', price: 100 },
            { hotel: 'Internal Hotel B', price: 120 },
        ];
    }

    async getSearchResults(searchId: string): Promise<SearchResponseDto | null> {
        return this.searches.get(searchId) || null;
    }

    async updateExternalResults(searchId: string, newResults: any[]) {
        const data = this.searches.get(searchId);
        if (!data) return;

        data.externalData.push(...newResults);
        data.status = 'completed'; // For this demo, mark as completed
        this.searches.set(searchId, data);
    }

    async findAll(searchId: string) {
        console.log('Fetching external APIs for:', searchId)

        try {
            const response1$ = this.httpService.get('https://pokeapi.co/api/v2/pokemon/ditto')
            const response2$ = this.httpService.get('https://pokeapi.co/api/v2/pokemon/ditto')
            const response3$ = this.httpService.get('https://pokeapi.co/api/v2/pokemon/ditto')
            const [api1Response, api2Response, api3Response] = await Promise.all([
                firstValueFrom(response1$),
                firstValueFrom(response2$),
                firstValueFrom(response3$)
            ])

            const externalResults = [
                { source: 'API1', data: api1Response.data },
                { source: 'API2', data: api2Response.data },
                { source: 'API3', data: api3Response.data },
            ];

            await this.updateExternalResults(searchId, externalResults)
        } catch (error) {
            console.error('Error fetching external APIs:', error.message)
        }

    }
}
