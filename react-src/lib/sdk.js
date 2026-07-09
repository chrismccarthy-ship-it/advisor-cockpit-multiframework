// One SDK instance for the app. Auth + governance handled by the platform runtime.
import { createDataSDK } from '@salesforce/sdk-data';

export const sdk = createDataSDK();
