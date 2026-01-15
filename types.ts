
export enum SampleStatus {
  IN_STOCK = 'IN_STOCK',
  BORROWED = 'BORROWED'
}

export interface InventoryItem {
  id: string;
  model: string;
  sn: string;
  status: SampleStatus;
  currentBorrowId?: string;
}

export interface BorrowRecord {
  id: string;
  itemId: string;
  model: string;
  sn: string;
  borrower: string;
  unit: string;
  borrowDate: string;
  expectedReturnDate: string;
  actualReturnDate?: string;
  recipientName?: string;
  notes: string;
  photos: string[]; // Base64 strings
}

export type ViewType = 'BORROWED' | 'INVENTORY' | 'HISTORY';
