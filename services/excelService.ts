
import * as XLSX from 'xlsx';
import { BorrowRecord } from '../types';

export const exportToExcel = (records: BorrowRecord[], filename: string = '借用历史导出.xlsx') => {
  const data = records.map(r => ({
    '型号': r.model,
    'SN序列号': r.sn,
    '借用人': r.borrower,
    '使用单位': r.unit,
    '借用日期': r.borrowDate,
    '预计归还': r.expectedReturnDate,
    '实际归还': r.actualReturnDate || '未归还',
    '签收人': r.recipientName || '-',
    '备注': r.notes,
    '附件图片数量': r.photos ? r.photos.length : 0,
    '图片数据': r.photos && r.photos.length > 0 ? '见系统详情' : '无'
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "借用历史");
  XLSX.writeFile(workbook, filename);
};
