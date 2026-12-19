import type { AppData } from "@/data/types";

export {};

declare global {
  interface Window {
    readonly ams?: Readonly<{
      platform: string;
      version: string;
      db: Readonly<{
        load(): Promise<AppData | null>;
        save(data: AppData): Promise<void>;
        getPath(): Promise<string>;
      }>;
    }>;
  }
}
