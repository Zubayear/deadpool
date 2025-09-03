import { Test, TestingModule } from '@nestjs/testing';
import { PokesService } from './pokes.service';

describe('PokesService', () => {
  let service: PokesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PokesService],
    }).compile();

    service = module.get<PokesService>(PokesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
