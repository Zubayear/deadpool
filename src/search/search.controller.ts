import { Controller, Logger, Param, Sse } from '@nestjs/common';
import { Observable } from 'rxjs';
import { SearchService } from './search.service';

@Controller('search')
export class SearchController {
    private readonly logger = new Logger(SearchController.name)
    constructor(private readonly searchService: SearchService) { }

    // @Get()
    // async get(@Query('start') start: string,
    //     @Query('destination') destination: string,
    //     @Query('date') date: string) {
    //     const searchKey = `${start}_${destination}_${date}`
    //     const response = this.searchService.startSearch(searchKey)
    //     this.logger.log(`response ${JSON.stringify(response)}`)
    //     return response
    // }

    // @Get('update')
    // async getUpdate(@Query('searchId') searchId: string) {
    //     const searchResult = await this.searchService.getSearchResults(searchId)
    //     this.logger.log(`search result with ${searchId}: ${JSON.stringify(searchResult)}`)
    //     return searchResult
    // }

    @Sse('stream/:searchKey')
    sseStartSearch(@Param('searchKey') searchKey: string): Observable<MessageEvent> {
        return this.searchService.streamSearch(searchKey)
    }
}
