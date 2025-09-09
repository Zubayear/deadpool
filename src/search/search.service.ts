import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import { firstValueFrom, Observable, Subject } from 'rxjs';
import { SearchResponseDto } from './dto/search.response.dto';

export type SourceType = 'internal' | 'external'

@Injectable()
export class SearchService {
    private readonly logger = new Logger(SearchService.name);
    private searches = new Map<string, SearchResponseDto>();
    private searches2 = new Map<string, any>();
    private streams = new Map<string, Subject<MessageEvent>>();

    constructor(private readonly httpService: HttpService) { }

    /**
     * Start search: race internal vs external, return first result,
     * continue fetching the remaining result(s) in background.
     */
    async startSearch(searchKey: string): Promise<{
        searchKey: string;
        result: any[];
        source: SourceType;
    }> {
        const cached = this.searches.get(searchKey);

        if (cached) {
            return {
                searchKey: searchKey,
                result: [
                    cached.internalData, cached.externalData
                ],
                source: 'external'
            }
        }
        // Kick off both promises with explicit types
        const internalPromise: Promise<any[]> = this.searchInternalInventory();
        const externalPromise: Promise<any[]> = this.fetchExternalData();

        // Create a typed promise that resolves with the first result
        const firstResult = await new Promise<{ type: SourceType; data: any[] }>(
            (resolve) => {
                // When internal completes first:
                internalPromise
                    .then((data) => resolve({ type: 'internal', data }))
                    .catch((err) => {
                        this.logger.warn(`internalPromise failed: ${err?.message ?? err}`);
                        // do nothing here: externalPromise could still win
                    });

                // When external completes first:
                externalPromise
                    .then((data) => resolve({ type: 'external', data }))
                    .catch((err) => {
                        this.logger.warn(`externalPromise failed: ${err?.message ?? err}`);
                        // do nothing here: internalPromise could still win
                    });
            },
        );

        // Save partial state (first result) into map
        this.searches.set(searchKey, {
            internalData: firstResult.type === 'internal' ? firstResult.data : [],
            externalData: firstResult.type === 'external' ? firstResult.data : [],
            status: 'partial',
        });

        // Continue in background to populate the missing side(s)
        internalPromise
            .then((data) => {
                if (firstResult.type !== 'internal') {
                    this.addInternalResults(searchKey, data);
                }
            })
            .catch((err) => {
                this.logger.warn(`background internalPromise failed: ${err?.message ?? err}`);
                // you may want to set an error flag in the stored state
            });

        externalPromise
            .then((data) => {
                if (firstResult.type !== 'external') {
                    this.addExternalResults(searchKey, data);
                }
            })
            .catch((err) => {
                this.logger.warn(`background externalPromise failed: ${err?.message ?? err}`);
            });

        return {
            searchKey,
            result: firstResult.data,
            source: firstResult.type,
        };
    }

    /** Simulated internal inventory query (explicit return type) */
    private async searchInternalInventory(): Promise<any[]> {
        // simulate quick DB lookup
        return new Promise((resolve) =>
            setTimeout(
                () =>
                    resolve([
                        { hotel: 'Internal Hotel A', price: 100 },
                        { hotel: 'Internal Hotel B', price: 120 },
                    ]),
                400, // small delay to simulate DB response
            ),
        );
    }

    /** Fetch external data (explicit return type) */
    private async fetchExternalData(): Promise<any[]> {
        // Example external endpoints — replace with real endpoints
        const urls = [
            'https://pokeapi.co/api/v2/pokemon/ditto',
            'https://pokeapi.co/api/v2/pokemon/pikachu',
        ];

        const calls = urls.map((u) =>
            firstValueFrom(this.httpService.get(u))
                .then((r) => r.data)
                .catch((err) => {
                    // handle single-call failure gracefully
                    this.logger.warn(`external fetch ${u} failed: ${err?.message ?? err}`);
                    return null;
                }),
        );

        const results = await Promise.all(calls);
        // Filter out failed calls (null)
        return results.filter((r) => r != null) as any[];
    }

    /** Add internal results to stored search and check completion */
    private addInternalResults(searchKey: string, internalData: any[]) {
        const state = this.searches.get(searchKey);
        if (!state) {
            // If state missing, create it
            this.searches.set(searchKey, {
                internalData,
                externalData: [],
                status: 'partial',
            });
            return;
        }

        state.internalData = internalData;
        this.checkCompletion(searchKey);
    }

    /** Add external results to stored search and check completion */
    private addExternalResults(searchKey: string, externalData: any[]) {
        const state = this.searches.get(searchKey);
        if (!state) {
            this.searches.set(searchKey, {
                internalData: [],
                externalData,
                status: 'partial',
            });
            return;
        }

        // append if you want incremental merges, or replace
        state.externalData = externalData;
        this.checkCompletion(searchKey);
    }

    /** Mark completed when both sides exist (customize logic as needed) */
    private checkCompletion(searchKey: string) {
        const state = this.searches.get(searchKey);
        if (!state) return;

        const hasInternal = Array.isArray(state.internalData) && state.internalData.length > 0;
        const hasExternal = Array.isArray(state.externalData) && state.externalData.length > 0;

        if (hasInternal && hasExternal) {
            state.status = 'completed';
            this.searches.set(searchKey, state);
        } else {
            // still partial
            state.status = 'partial';
            this.searches.set(searchKey, state);
        }
    }

    /** Public getter for clients to poll */
    async getSearchResults(searchId: string): Promise<SearchResponseDto | null> {
        return this.searches.get(searchId) || null;
    }

    startSearchWithSSE(searchKey: string): Observable<MessageEvent> {
        let stream = this.streams.get(searchKey)
        if (!stream) {
            stream = new Subject<MessageEvent>()
            this.streams.set(searchKey, stream)
            this.executeSearch(searchKey, stream)
        }

        return stream.asObservable()
    }

    /** SSE Stream: push events as they become available */
    // streamSearch(searchKey: string): Observable<MessageEvent> {
    //     return new Observable((subscriber) => {
    //         subscriber.next({ data: { status: 'started', searchKey } } as MessageEvent);

    //         // Start fetching in parallel
    //         this.searchInternalInventory()
    //             .then((internalData) => {
    //                 subscriber.next({ data: { status: 'partial', type: 'internal', data: internalData } } as MessageEvent);
    //             })
    //             .catch((err) => {
    //                 subscriber.next({ data: { status: 'partial', type: 'internal', error: err.message } } as MessageEvent);
    //             });

    //         this.fetchExternalData()
    //             .then((externalData) => {
    //                 subscriber.next({ data: { status: 'completed', type: 'external', data: externalData } } as MessageEvent);

    //                 // Complete after external data is sent
    //                 subscriber.complete();
    //             })
    //             .catch((err) => {
    //                 subscriber.next({ data: { status: 'error', type: 'external', error: err.message } } as MessageEvent);
    //                 subscriber.complete();
    //             });
    //     });
    // }

    streamSearch(searchKey: string): Observable<MessageEvent> {
        return new Observable((subscriber) => {
            subscriber.next({ data: { status: 'started', searchKey } } as MessageEvent);

            let completedCount = 0;

            const checkComplete = () => {
                completedCount++;
                if (completedCount === 2) { // Both internal & external done
                    subscriber.next({ data: { status: 'completed' } } as MessageEvent);
                    subscriber.complete();
                }
            };

            // Start fetching internal inventory
            this.searchInternalInventory()
                .then((internalData) => {
                    subscriber.next({ data: { status: 'partial', type: 'internal', data: internalData } } as MessageEvent);
                    checkComplete();
                })
                .catch((err) => {
                    subscriber.next({ data: { status: 'error', type: 'internal', error: err.message } } as MessageEvent);
                    checkComplete();
                });

            // Start fetching external data
            this.fetchExternalData()
                .then((externalData) => {
                    subscriber.next({ data: { status: 'partial', type: 'external', data: externalData } } as MessageEvent);
                    checkComplete();
                })
                .catch((err) => {
                    subscriber.next({ data: { status: 'error', type: 'external', error: err.message } } as MessageEvent);
                    checkComplete();
                });
        });
    }


    private async executeSearch(searchKey: string, stream: Subject<MessageEvent>) {
        const internalPromise = this.searchInternalInventory()
        const externalPromise = this.fetchExternalData()

        stream.next({ data: { status: 'started', searchKey } } as MessageEvent);

        internalPromise
            .then((internalData) => {
                this.updateState(searchKey, 'internal', internalData)
                stream.next({ data: { source: 'internal', data: internalData, status: 'partial' } } as MessageEvent)
            })
            .catch((err) => {
                this.logger.warn(`internal search failed: ${err.message}`);
                stream.next({ data: { source: 'internal', error: err.message } } as MessageEvent);
            });

        // External result
        externalPromise
            .then((externalData) => {
                this.updateState(searchKey, 'external', externalData);
                stream.next({ data: { source: 'external', data: externalData, status: 'completed' } } as MessageEvent);

                // Close the stream after both results
                stream.complete();
                this.streams.delete(searchKey);
            })
            .catch((err) => {
                this.logger.warn(`external search failed: ${err.message}`);
                stream.next({ data: { source: 'external', error: err.message } } as MessageEvent);
                stream.complete();
                this.streams.delete(searchKey);
            });

    }

    private updateState(searchKey: string, source: SourceType, data: any[]) {
        let state = this.searches2.get(searchKey) || { internal: [], external: [] }
        state[source] = data
        this.searches2.set(searchKey, state)
    }

    async performSearch(
        searchKey: string,
        onPartial: (data: any[]) => void
    ): Promise<any[]> {
        const internalResults = await this.fakeApiCall(`Internal:${searchKey}`);
        onPartial(internalResults);

        const externalResults = await this.fakeApiCall(`External:${searchKey}`);
        onPartial(externalResults);

        return [...internalResults, ...externalResults];
    }

    private async fakeApiCall(prefix: string): Promise<any[]> {
        await new Promise((resolve) => setTimeout(resolve, 1000)); // simulate latency
        return [
            { id: Math.floor(Math.random() * 1000), source: prefix, time: new Date().toISOString() },
        ];
    }

}