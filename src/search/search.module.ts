import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { SearchController } from './search.controller';
import { SearchGateway } from './search.gateway';
import { SearchService } from './search.service';

@Module({
  imports: [HttpModule.register({
    timeout: 10000,
    maxRedirects: 5,
  })],
  providers: [SearchService, SearchGateway],
  controllers: [SearchController]
})
export class SearchModule { }
