import { requireOptionalNativeModule } from 'expo';

export const access = requireOptionalNativeModule<{
  deviceAccess?(): Promise<boolean>;
  openDeviceAccess?(): Promise<void>;
  scanDevice?(restart: boolean): Promise<{
    files: { name: string; ext: string; path: string; size: number }[];
    done: boolean; skipped: number;
  }>;
  stopDeviceScan?(): Promise<void>;
  retainBook?(uri: string): Promise<boolean>;
  releaseBook?(uri: string): Promise<void>;
}>('SirumTextActions');
export const supportsLinks = !!access?.retainBook;
