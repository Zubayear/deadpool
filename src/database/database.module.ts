import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as userSchema from '../users/schema';

@Module({
    providers: [
        {
            provide: "database_connection",
            useFactory: (configService: ConfigService) => {
                const pool = new Pool({
                    connectionString: configService.getOrThrow('DATABASE_URL'),
                });
                return drizzle(pool, {
                    schema: {
                        ...userSchema
                    }
                });
            },
            inject: [ConfigService]
        },
    ],
    exports: ['database_connection']
})
export class DatabaseModule { }
