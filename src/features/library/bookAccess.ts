import { requireOptionalNativeModule } from 'expo';

export const access = requireOptionalNativeModule<{
  retainBook?(uri: string): Promise<boolean>;
  releaseBook?(uri: string): Promise<void>;
}>('SirumTextActions');
export const supportsLinks = !!access?.retainBook;
