import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from './schema';

@Injectable()
export class UsersService {
    constructor(@Inject('database_connection') private readonly database: NodePgDatabase<typeof schema>) { }

    async fetchUsers() {
        return this.database.query.users.findMany()
    }

    async insertUser(user: typeof schema.users.$inferInsert) {
        await this.database.insert(schema.users).values(user).returning()
    }

    async findUserById(id: number) {
        return this.database.select().from(schema.users).where(eq(schema.users.id, id)).limit(1).then(rows => rows[0])
    }

    async updateUser(id: number, updateUser: Partial<typeof schema.users.$inferInsert>) {
        return this.database.update(schema.users).set(updateUser).where(eq(schema.users.id, id)).returning()
    }

    async deleteUser(id: number) {
        return this.database.delete(schema.users).where(eq(schema.users.id, id)).returning()
    }
}
