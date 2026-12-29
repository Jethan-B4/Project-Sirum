import { requireOptionalNativeModule } from 'expo';

export type IncomingFile = { uri: string; name: string; mimeType: string };

export const access = requireOptionalNativeModule<{
  deviceAccess?(): Promise<boolean>;
  openDeviceAccess?(): Promise<void>;
  takeOpenBook?(token: string): Promise<IncomingFile>;
  scanDevice?(restart: boolean, formats: readonly string[]): Promise<{
    files: { name: string; ext: string; path: string; size: number }[];
    done: boolean; skipped: number;
  }>;
  stopDeviceScan?(): Promise<void>;
  retainBook?(uri: string): Promise<boolean>;
  releaseBook?(uri: string): Promise<void>;
}>('SirumTextActions');
export const supportsLinks = !!access?.retainBook;
