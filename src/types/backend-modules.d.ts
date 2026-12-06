declare module '*backend/config/db' {
  const db: any;
  export const pool: any;
  export function query(sql: string, params?: any[]): Promise<[any[], any[]]>;
  export function testConnection(): Promise<any>;
  export function isPostgres(): boolean;
  export default db;
}

declare module '*backend/controllers/*' {
  const controller: Record<string, any>;
  export default controller;
}

declare module '*backend/middleware/*' {
  const mw: Record<string, any>;
  export const protect: any;
  export const authorize: any;
  export const validateRegister: any;
  export const validateLogin: any;
  export const errorHandler: any;
  export default mw;
}

declare module '*backend/services/*' {
  const service: any;
  export const isBlobConfigured: () => boolean;
  export default service;
}
