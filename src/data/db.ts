export type Param = string | number | null;
/** The small part of SQLite the app uses, so tests run the same SQL on Node. */
export interface Db {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: Param[]): Promise<void>;
  all<T>(sql: string, params?: Param[]): Promise<T[]>;
}
