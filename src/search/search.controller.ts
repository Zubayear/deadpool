import { Controller, Get, Query } from '@nestjs/common';
import { SearchService } from './search.service';

@Controller('search')
export class SearchController {
    constructor(private readonly searchService: SearchService) { }

    @Get()
    async get(@Query('start') start: string,
        @Query('destination') destination: string,
        @Query('date') date: string) {
        const searchKey = `${start}_${destination}_${date}`
        const response = this.searchService.startSearch(searchKey)
        this.searchService.findAll(searchKey)
        return response
    }

    @Get('update')
    async getUpdate(@Query('searchId') searchId: string) {
        await this.searchService.findAll(searchId)
        const searchResult = await this.searchService.getSearchResults(searchId)
        return searchResult || { status: 'not_found' }
    }
}
