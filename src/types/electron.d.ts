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
        reveal(): Promise<{ ok: boolean }>;
      }>;
      backup: Readonly<{
        save(
          text: string,
          suggestedName: string,
        ): Promise<{ ok: true; path: string } | { canceled: true } | { ok: false; error: string }>;
        open(): Promise<
          { ok: true; text: string; name: string } |
          { canceled: true } |
          { ok: false; error: string }
        >;
        safetyCopy(text: string): Promise<
          { ok: true; path: string } | { ok: false; error: string }
        >;
      }>;
      window: Readonly<{
        isFullScreen(): Promise<boolean>;
        exitFullscreen(): Promise<void>;
      }>;
    }>;
  }
}
