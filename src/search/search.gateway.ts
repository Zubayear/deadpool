import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import {
    ConnectedSocket,
    MessageBody,
    SubscribeMessage,
    WebSocketGateway,
    WebSocketServer,
} from '@nestjs/websockets';
import pLimit from 'p-limit';
import { firstValueFrom } from 'rxjs';
import { Server, Socket } from 'socket.io';

// Define the structure for our cache entry
interface CacheEntry {
    internal?: any[];
    external?: any[];
    timestamp: number;
}

// Add RequestPayload interface for better type safety
interface RequestPayload {
    searchKey: string;
    requestId: string;
}

@Injectable()
@WebSocketGateway({ cors: true }) // allow CORS if needed
export class SearchGateway {
    private readonly logger = new Logger(SearchGateway.name);
    private cache: Record<string, CacheEntry> = {};
    private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes in milliseconds

    constructor(readonly httpService: HttpService) { }

    @WebSocketServer()
    server: Server;

    @SubscribeMessage('search')
    async handleSearch(
        @MessageBody() payload: RequestPayload,
        @ConnectedSocket() client: Socket,
    ) {
        const { searchKey, requestId } = payload;

        // Log the received request with its unique ID
        this.logger.log(`client id: ${client.id}, request id: ${requestId}`);

        if (!searchKey) return;

        // Send 'started' event immediately, including the request ID
        client.emit('search-event', { status: 'started', requestId });

        const cachedEntry = this.cache[searchKey];
        if (cachedEntry && Date.now() - cachedEntry.timestamp < this.CACHE_TTL) {
            // Use cached data and complete the request immediately
            const allResults = [
                ...(cachedEntry.internal || []),
                ...(cachedEntry.external || []),
            ];
            // Include the request ID in the completed event
            client.emit('search-event', { status: 'completed', requestId, data: allResults });
            this.logger.log(`Served from cache for key: ${searchKey}, request id: ${requestId}`);
            return;
        }

        // Define promises for data fetching
        const internalPromise = this.searchInternalInventory(searchKey);
        const externalPromise = this.fetchExternalData(searchKey); // Passing key to external fetch

        // Wait for all promises to settle (resolve or reject)
        const [internalResult, externalResult] = await Promise.allSettled([
            internalPromise,
            externalPromise,
        ]);

        const allResults: any[] = [];
        const newCacheEntry: Partial<CacheEntry> = {};

        // Process internal results
        if (internalResult.status === 'fulfilled') {
            const internalData = internalResult.value;
            // Include the request ID in the partial event
            client.emit('search-event', { status: 'partial', requestId, data: internalData });
            allResults.push(...internalData);
            newCacheEntry.internal = internalData;
        } else {
            this.logger.error(
                `Internal search failed for key ${searchKey}, request id: ${requestId}:`,
                internalResult.reason,
            );
        }

        // Process external results
        if (externalResult.status === 'fulfilled') {
            const externalData = externalResult.value;
            // Include the request ID in the partial event
            client.emit('search-event', { status: 'partial', requestId, data: externalData });
            allResults.push(...externalData);
            newCacheEntry.external = externalData;
        } else {
            this.logger.error(
                `External search failed for key ${searchKey}, request id: ${requestId}:`,
                externalResult.reason,
            );
        }

        // Update the cache with a timestamp
        this.cache[searchKey] = {
            ...newCacheEntry,
            timestamp: Date.now(),
        };

        // Send the 'completed' event with all results, including the request ID
        client.emit('search-event', { status: 'completed', requestId, data: allResults });
        this.logger.log(`Search completed for key: ${searchKey}, request id: ${requestId}`);
    }

    private async searchInternalInventory(key: string): Promise<any[]> {
        this.logger.log(`Searching internal inventory for key: ${key}`);
        return new Promise((resolve) =>
            setTimeout(() => resolve([{ hotel: 'Internal A', price: 100 }]), 500),
        );
    }

    private async fetchExternalData(key: string): Promise<any[]> {
        this.logger.log(`Searching external API for key: ${key}`);
        const urls = [
            'https://pokeapi.co/api/v2/pokemon/ditto',
            'https://pokeapi.co/api/v2/pokemon-species/aegislash',
            'https://pokeapi.co/api/v2/type/3',
            'https://pokeapi.co/api/v2/ability/battle-armor',
        ];

        const limit = pLimit(10)

        const calls = urls.map((u) =>
            limit(() =>
                firstValueFrom(this.httpService.get(u))
                    .then((r) => r.data)
                    .catch((err) => {
                        this.logger.warn(
                            `External fetch ${u} failed: ${err?.message ?? err}`,
                        );
                        return null;
                    }),
            )

        );

        const results = await Promise.all(calls);
        return results.filter((r) => r != null) as any[];
    }
}

// search.gateway.ts
// import { HttpService } from '@nestjs/axios';
// import { Logger } from '@nestjs/common';
// import {
//     ConnectedSocket,
//     MessageBody,
//     OnGatewayConnection,
//     OnGatewayDisconnect,
//     SubscribeMessage,
//     WebSocketGateway,
// } from '@nestjs/websockets';
// import { firstValueFrom } from 'rxjs';
// import { Socket } from 'socket.io';
// import { v4 as uuidv4 } from 'uuid';
// import { SearchService } from './search.service';

// interface CacheEntry {
//     internal?: any[]
//     external?: any[]
//     timestamp: number
// }

// @WebSocketGateway({ cors: true })
// export class SearchGateway implements OnGatewayConnection, OnGatewayDisconnect {
//     constructor(private readonly searchService: SearchService, private readonly httpService: HttpService) { }
//     private readonly logger = new Logger(SearchGateway.name)
//     private cache: Record<string, CacheEntry> = {}
//     private readonly CACHE_TTL = 2 * 60 * 1000

//     handleConnection(client: Socket) {
//         console.log(`Client connected: ${client.id}`);
//     }

//     handleDisconnect(client: Socket) {
//         console.log(`Client disconnected: ${client.id}`);
//     }

//     @SubscribeMessage('search')
//     async handleSearch(
//         @ConnectedSocket() client: Socket,
//         @MessageBody() payload: { searchKey: string; requestId?: string }
//     ) {
//         const { searchKey } = payload;
//         const requestId = payload.requestId || uuidv4();

//         console.log(`Received search: ${searchKey}, requestId: ${requestId}`);

//         client.emit('search-event', {
//             requestId,
//             status: 'started',
//             data: [],
//         });

//         // check cache first
//         const cached = this.cache[searchKey]
//         if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
//             const allResults = [
//                 ...(cached.internal || []),
//                 ...(cached.external || [])
//             ]

//             client.emit('search-event', {
//                 requestId,
//                 status: 'completed',
//                 data: allResults
//             })

//             this.logger.log(`Served from cache for key ${searchKey}, client id: ${client.id}, requestId: ${requestId}`)
//             return
//         }

//         const allResults: any[] = []
//         const newCacheEntry: Partial<CacheEntry> = {}
//         let completedCount = 0

//         const checkComplete = () => {
//             completedCount++
//             if (completedCount === 2) {
//                 this.cache[searchKey] = {
//                     ...newCacheEntry,
//                     timestamp: Date.now()
//                 }
//                 client.emit('search-event', {
//                     requestId,
//                     status: 'completed',
//                     data: allResults
//                 })
//                 this.logger.log(`Completed search for key: ${searchKey}`);
//             }
//         }

//         // Internal Search
//         this.searchInternalInventory(searchKey)
//             .then((internalData) => {
//                 allResults.push(...internalData);
//                 newCacheEntry.internal = internalData;
//                 client.emit('search-event', {
//                     requestId,
//                     status: 'partial',
//                     data: internalData,
//                 });
//             })
//             .catch((err) =>
//                 this.logger.error(`Internal search failed: ${err.message}`)
//             )
//             .finally(() => checkComplete());

//         // External Search
//         this.fetchExternalData(searchKey)
//             .then((externalData) => {
//                 allResults.push(...externalData);
//                 newCacheEntry.external = externalData;
//                 client.emit('search-event', {
//                     requestId,
//                     status: 'partial',
//                     data: externalData,
//                 });
//             })
//             .catch((err) =>
//                 this.logger.error(`External search failed: ${err.message}`)
//             )
//             .finally(() => checkComplete());
//     }

//     private async searchInternalInventory(key: string): Promise<any[]> {
//         this.logger.log(`Searching internal inventory for key: ${key}`);
//         return new Promise((resolve) =>
//             setTimeout(() => resolve([{ hotel: 'Internal A', price: 100 }])),
//         );
//     }

//     private async fetchExternalData(key: string): Promise<any[]> {
//         this.logger.log(`Searching external API for key: ${key}`);
//         // Example external endpoints - replace with real endpoints
//         const urls = [
//             'https://pokeapi.co/api/v2/pokemon/ditto',
//             'https://pokeapi.co/api/v2/pokemon-species/aegislash',
//             'https://pokeapi.co/api/v2/type/3',
//             'https://pokeapi.co/api/v2/ability/battle-armor',
//         ];

//         const calls = urls.map((u) =>
//             firstValueFrom(this.httpService.get(u))
//                 .then((r) => r.data)
//                 .catch((err) => {
//                     this.logger.warn(
//                         `External fetch ${u} failed: ${err?.message ?? err}`,
//                     );
//                     return null;
//                 }),
//         );

//         const results = await Promise.all(calls);
//         return results.filter((r) => r != null) as any[];
//     }
// }
