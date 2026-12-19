export {};

declare global {
  interface Window {
    readonly ams: Readonly<{
      platform: string;
      version: string;
    }>;
  }
}
