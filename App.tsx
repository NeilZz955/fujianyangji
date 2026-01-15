
import React, { useState, useEffect, useMemo } from 'react';
import { 
  Package, 
  History, 
  ClipboardList, 
  Plus, 
  LogOut, 
  LogIn, 
  Download, 
  Upload,
  Search,
  CheckCircle2,
  AlertCircle,
  FileImage,
  X,
  Trash2
} from 'lucide-react';
import { InventoryItem, BorrowRecord, SampleStatus, ViewType } from './types';
import { storageService } from './services/storageService';
import { exportToExcel } from './services/excelService';

const App: React.FC = () => {
  // State
  const [isAdmin, setIsAdmin] = useState(false);
  const [activeTab, setActiveTab] = useState<ViewType>('BORROWED');
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [records, setRecords] = useState<BorrowRecord[]>([]);
  
  // Modals
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isBorrowModalOpen, setIsBorrowModalOpen] = useState(false);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [activeReturnRecord, setActiveReturnRecord] = useState<BorrowRecord | null>(null);
  
  // Return Modal Specifics
  const [returnPhotos, setReturnPhotos] = useState<string[]>([]);

  // Filters
  const [modelFilter, setModelFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Initial Load
  useEffect(() => {
    setInventory(storageService.getInventory());
    setRecords(storageService.getRecords());
  }, []);

  // Sync with Storage
  useEffect(() => {
    storageService.setInventory(inventory);
  }, [inventory]);

  useEffect(() => {
    storageService.setRecords(records);
  }, [records]);

  // Derived Data
  const borrowedItems = useMemo(() => {
    return records.filter(r => !r.actualReturnDate).map(r => ({
      ...r,
      isOverdue: new Date(r.expectedReturnDate) < new Date() && !r.actualReturnDate
    }));
  }, [records]);

  const filteredInventory = useMemo(() => {
    return inventory.filter(item => 
      (item.model.toLowerCase().includes(searchQuery.toLowerCase()) || item.sn.toLowerCase().includes(searchQuery.toLowerCase())) &&
      (modelFilter === '' || item.model === modelFilter)
    );
  }, [inventory, searchQuery, modelFilter]);

  const filteredHistory = useMemo(() => {
    return records.filter(r => 
      (r.model.toLowerCase().includes(searchQuery.toLowerCase()) || r.sn.toLowerCase().includes(searchQuery.toLowerCase()) || r.borrower.toLowerCase().includes(searchQuery.toLowerCase())) &&
      (modelFilter === '' || r.model === modelFilter)
    );
  }, [records, searchQuery, modelFilter]);

  const uniqueModels = useMemo(() => {
    return Array.from(new Set(inventory.map(i => i.model)));
  }, [inventory]);

  // Handlers
  const handleLogin = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const user = formData.get('username');
    const pass = formData.get('password');
    if (user === 'admin' && pass === 'admin') {
      setIsAdmin(true);
      setIsLoginModalOpen(false);
    } else {
      alert('账号或密码错误');
    }
  };

  const handleImport = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const text = (formData.get('importData') as string).trim();
    
    if (!text) return;

    const lines = text.split('\n');
    const newItems: InventoryItem[] = [];

    lines.forEach(line => {
      const parts = line.split(/[\s,，\t]+/).filter(p => p.trim() !== '');
      if (parts.length >= 2) {
        newItems.push({
          id: crypto.randomUUID(),
          model: parts[0],
          sn: parts[1],
          status: SampleStatus.IN_STOCK
        });
      }
    });

    if (newItems.length > 0) {
      setInventory([...inventory, ...newItems]);
      setIsImportModalOpen(false);
    } else {
      alert('无法识别输入内容，请确保每行包含“型号”和“SN”，用空格或逗号分隔。');
    }
  };

  const handleDeleteItem = (id: string) => {
    if (window.confirm('确定要删除此条样机记录吗？该操作不可撤销。')) {
      setInventory(inventory.filter(i => i.id !== id));
    }
  };

  const startBorrow = (item: InventoryItem) => {
    setSelectedItem(item);
    setIsBorrowModalOpen(true);
  };

  const submitBorrow = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedItem) return;

    const formData = new FormData(e.currentTarget);
    const newRecord: BorrowRecord = {
      id: crypto.randomUUID(),
      itemId: selectedItem.id,
      model: selectedItem.model,
      sn: selectedItem.sn,
      borrower: formData.get('borrower') as string,
      unit: formData.get('unit') as string,
      borrowDate: formData.get('borrowDate') as string,
      expectedReturnDate: formData.get('returnDate') as string,
      notes: formData.get('notes') as string,
      photos: []
    };

    setRecords([newRecord, ...records]);
    setInventory(inventory.map(i => i.id === selectedItem.id ? { ...i, status: SampleStatus.BORROWED, currentBorrowId: newRecord.id } : i));
    setIsBorrowModalOpen(false);
    setSelectedItem(null);
  };

  const startReturn = (recordId: string) => {
    const record = records.find(r => r.id === recordId);
    if (record) {
      setActiveReturnRecord(record);
      setReturnPhotos([]);
      setIsReturnModalOpen(true);
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      const newPhotos: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const base64 = await fileToBase64(files[i]);
        newPhotos.push(base64);
      }
      setReturnPhotos(prev => [...prev, ...newPhotos]);
    }
  };

  const submitReturn = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!activeReturnRecord) return;

    const formData = new FormData(e.currentTarget);
    const recipient = formData.get('recipient') as string;

    const updatedRecords = records.map(r => 
      r.id === activeReturnRecord.id 
      ? { ...r, actualReturnDate: new Date().toISOString().split('T')[0], recipientName: recipient, photos: returnPhotos } 
      : r
    );

    setRecords(updatedRecords);
    setInventory(inventory.map(i => i.id === activeReturnRecord.itemId ? { ...i, status: SampleStatus.IN_STOCK, currentBorrowId: undefined } : i));
    setIsReturnModalOpen(false);
    setActiveReturnRecord(null);
    setReturnPhotos([]);
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  };

  return (
    <div className="min-h-screen flex flex-col text-black">
      {/* Header */}
      <header className="bg-white border-b px-6 py-4 flex justify-between items-center sticky top-0 z-40 shadow-sm">
        <div className="flex items-center gap-2">
          <Package className="text-blue-600 w-8 h-8" />
          <h1 className="text-xl font-bold text-black">样机借用管理系统</h1>
        </div>
        <div className="flex items-center gap-6">
          <div className="hidden md:flex flex-col items-end">
            <span className="text-xs text-gray-900">技术支持</span>
            <span className="text-sm font-semibold text-blue-800 tracking-wider">金华威样机管理</span>
          </div>
          {isAdmin ? (
            <button 
              onClick={() => setIsAdmin(false)}
              className="flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition"
            >
              <LogOut size={18} />
              退出管理员
            </button>
          ) : (
            <button 
              onClick={() => setIsLoginModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 text-sm text-blue-600 hover:bg-blue-50 rounded-lg transition"
            >
              <LogIn size={18} />
              管理员登录
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl mx-auto w-full p-4 md:p-6">
        
        {/* Navigation & Controls */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div className="flex bg-white p-1 rounded-xl shadow-sm border">
            <button 
              onClick={() => setActiveTab('BORROWED')}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition ${activeTab === 'BORROWED' ? 'bg-blue-600 text-white shadow-md' : 'text-black hover:bg-gray-100'}`}
            >
              <ClipboardList size={18} />
              首页 (借出中)
            </button>
            <button 
              onClick={() => setActiveTab('INVENTORY')}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition ${activeTab === 'INVENTORY' ? 'bg-blue-600 text-white shadow-md' : 'text-black hover:bg-gray-100'}`}
            >
              <Package size={18} />
              样机库
            </button>
            <button 
              onClick={() => setActiveTab('HISTORY')}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition ${activeTab === 'HISTORY' ? 'bg-blue-600 text-white shadow-md' : 'text-black hover:bg-gray-100'}`}
            >
              <History size={18} />
              借用历史
            </button>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="relative flex-1 md:flex-none">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
              <input 
                type="text" 
                placeholder="搜索型号/SN/借用人..." 
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg w-full focus:ring-2 focus:ring-blue-500 outline-none text-sm text-black placeholder:text-gray-500"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <select 
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm outline-none bg-white text-black font-medium"
              value={modelFilter}
              onChange={(e) => setModelFilter(e.target.value)}
            >
              <option value="" className="text-black">全部型号</option>
              {uniqueModels.map(m => <option key={m} value={m} className="text-black">{m}</option>)}
            </select>
            {isAdmin && (
              <div className="flex gap-2">
                <button 
                  onClick={() => setIsImportModalOpen(true)}
                  className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700 transition font-bold"
                >
                  <Upload size={16} />
                  快速导入
                </button>
                <button 
                  onClick={() => exportToExcel(records)}
                  className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-emerald-700 transition font-bold"
                >
                  <Download size={16} />
                  导出
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Dynamic Views */}
        <div className="bg-white rounded-2xl shadow-sm border overflow-hidden">
          {activeTab === 'BORROWED' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-gray-50 border-b text-black text-sm">
                  <tr>
                    <th className="px-6 py-4 font-bold">样机信息</th>
                    <th className="px-6 py-4 font-bold">借用人/单位</th>
                    <th className="px-6 py-4 font-bold">日期范围</th>
                    <th className="px-6 py-4 font-bold">状态</th>
                    <th className="px-6 py-4 font-bold text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {borrowedItems.length === 0 ? (
                    <tr><td colSpan={5} className="px-6 py-12 text-center text-gray-500">当前没有外借样机</td></tr>
                  ) : borrowedItems.map(item => (
                    <tr key={item.id} className="hover:bg-gray-50 transition">
                      <td className="px-6 py-4">
                        <div className="font-bold text-black">{item.model}</div>
                        <div className="text-xs text-gray-700 font-medium">SN: {item.sn}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm font-bold text-black">{item.borrower}</div>
                        <div className="text-xs text-gray-700">{item.unit}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-xs text-gray-700">借: {item.borrowDate}</div>
                        <div className={`text-sm font-bold ${item.isOverdue ? 'text-red-600' : 'text-black'}`}>
                          预计还: {item.expectedReturnDate}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        {item.isOverdue ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800">
                            <AlertCircle size={12} /> 超期
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
                            借用中
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button 
                          onClick={() => startReturn(item.id)}
                          className="text-blue-600 hover:text-blue-800 text-sm font-bold"
                        >
                          标记归还
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'INVENTORY' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-gray-50 border-b text-black text-sm">
                  <tr>
                    <th className="px-6 py-4 font-bold">型号</th>
                    <th className="px-6 py-4 font-bold">SN序列号</th>
                    <th className="px-6 py-4 font-bold">当前状态</th>
                    <th className="px-6 py-4 font-bold">预计归还</th>
                    <th className="px-6 py-4 font-bold text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredInventory.map(item => {
                    const activeRecord = records.find(r => r.id === item.currentBorrowId);
                    return (
                      <tr key={item.id} className="hover:bg-gray-50 transition">
                        <td className="px-6 py-4 font-bold text-black">{item.model}</td>
                        <td className="px-6 py-4 text-gray-900 font-medium">{item.sn}</td>
                        <td className="px-6 py-4">
                          {item.status === SampleStatus.IN_STOCK ? (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-800">在库</span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">已借出</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-sm text-black font-medium">
                          {activeRecord ? activeRecord.expectedReturnDate : '-'}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {isAdmin && (
                              <button 
                                onClick={() => handleDeleteItem(item.id)}
                                className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition"
                                title="删除记录"
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                            {item.status === SampleStatus.IN_STOCK ? (
                              <button 
                                onClick={() => startBorrow(item)}
                                className="inline-flex items-center gap-1.5 bg-blue-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-blue-700 shadow-sm transition"
                              >
                                <Plus size={14} /> 借用
                              </button>
                            ) : (
                              <button 
                                disabled 
                                className="px-3 py-1.5 rounded-lg text-xs bg-gray-100 text-gray-400 cursor-not-allowed font-medium"
                              >
                                借出中
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'HISTORY' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-gray-50 border-b text-black text-sm">
                  <tr>
                    <th className="px-6 py-4 font-bold">样机信息</th>
                    <th className="px-6 py-4 font-bold">借用详情</th>
                    <th className="px-6 py-4 font-bold">归还信息</th>
                    <th className="px-6 py-4 font-bold">多媒体</th>
                    <th className="px-6 py-4 font-bold">备注</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredHistory.map(record => {
                    const isOverdueAtReturn = record.actualReturnDate && new Date(record.actualReturnDate) > new Date(record.expectedReturnDate);
                    return (
                      <tr key={record.id} className="hover:bg-gray-50 transition text-sm">
                        <td className="px-6 py-4">
                          <div className="font-bold text-black">{record.model}</div>
                          <div className="text-xs text-gray-700 font-medium">SN: {record.sn}</div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="font-bold text-black">{record.borrower}</div>
                          <div className="text-xs text-gray-700">{record.unit}</div>
                          <div className="text-[10px] mt-1 text-gray-600">借出: {record.borrowDate}</div>
                        </td>
                        <td className="px-6 py-4">
                          {record.actualReturnDate ? (
                            <>
                              <div className="flex items-center gap-1 text-green-700 font-bold">
                                <CheckCircle2 size={14} /> 已还: {record.actualReturnDate}
                              </div>
                              <div className="text-xs text-black font-medium">签收人: {record.recipientName}</div>
                              {isOverdueAtReturn && <div className="text-[10px] text-red-600 font-black">归还时已超期</div>}
                            </>
                          ) : (
                            <div className="text-amber-700 font-bold flex items-center gap-1">
                              <AlertCircle size={14} /> 待归还
                              <div className="text-[10px] text-gray-600 ml-1">(预计: {record.expectedReturnDate})</div>
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          {record.photos && record.photos.length > 0 ? (
                            <div className="flex -space-x-2">
                              {record.photos.map((p, idx) => (
                                <img 
                                  key={idx} 
                                  src={p} 
                                  alt="return proof" 
                                  className="w-10 h-10 rounded-full border-2 border-white object-cover cursor-pointer hover:z-10 hover:scale-110 transition shadow-sm"
                                  onClick={() => window.open(p)}
                                />
                              ))}
                            </div>
                          ) : <span className="text-gray-400">-</span>}
                        </td>
                        <td className="px-6 py-4">
                          <p className="max-w-[150px] truncate text-black" title={record.notes}>
                            {record.notes || '-'}
                          </p>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* Login Modal */}
      {isLoginModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-black">管理员登录</h2>
              <button onClick={() => setIsLoginModalOpen(false)} className="text-gray-500 hover:text-black transition"><X /></button>
            </div>
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-black mb-1">账号</label>
                <input required name="username" type="text" className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition text-black" placeholder="admin" />
              </div>
              <div>
                <label className="block text-sm font-bold text-black mb-1">密码</label>
                <input required name="password" type="password" className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition text-black" placeholder="******" />
              </div>
              <button type="submit" className="w-full bg-blue-600 text-white py-3 rounded-xl font-black hover:bg-blue-700 shadow-lg shadow-blue-200 transition">立即登录</button>
            </form>
          </div>
        </div>
      )}

      {/* Borrow Modal */}
      {isBorrowModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-8 animate-in slide-in-from-bottom duration-300">
             <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-black">样机借用登记</h2>
              <button onClick={() => setIsBorrowModalOpen(false)} className="text-gray-500 hover:text-black transition"><X /></button>
            </div>
            <div className="mb-6 p-4 bg-blue-50 rounded-xl border border-blue-200">
              <div className="text-xs text-blue-600 font-black uppercase tracking-wider mb-1">正在借用</div>
              <div className="text-lg font-black text-blue-900">{selectedItem?.model}</div>
              <div className="text-sm text-blue-800 font-bold">SN: {selectedItem?.sn}</div>
            </div>
            <form onSubmit={submitBorrow} className="grid grid-cols-2 gap-4">
              <div className="col-span-1">
                <label className="block text-sm font-bold text-black mb-1">借用人姓名</label>
                <input required name="borrower" type="text" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-black" />
              </div>
              <div className="col-span-1">
                <label className="block text-sm font-bold text-black mb-1">使用单位</label>
                <input required name="unit" type="text" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-black" />
              </div>
              <div className="col-span-1">
                <label className="block text-sm font-bold text-black mb-1">借用日期</label>
                <input required name="borrowDate" type="date" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-black" defaultValue={new Date().toISOString().split('T')[0]} />
              </div>
              <div className="col-span-1">
                <label className="block text-sm font-bold text-black mb-1">预计归还日期</label>
                <input required name="returnDate" type="date" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-black" />
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-bold text-black mb-1">备注</label>
                <textarea name="notes" rows={3} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-black" placeholder="特殊说明、快递单号等..."></textarea>
              </div>
              <button type="submit" className="col-span-2 mt-4 bg-blue-600 text-white py-3 rounded-xl font-black hover:bg-blue-700 shadow-lg shadow-blue-100 transition">确认提交</button>
            </form>
          </div>
        </div>
      )}

      {/* Return Modal */}
      {isReturnModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 my-8">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-black">确认归还</h2>
              <button onClick={() => setIsReturnModalOpen(false)} className="text-gray-500 hover:text-black transition"><X /></button>
            </div>
            <form onSubmit={submitReturn} className="space-y-5">
              <div>
                <label className="block text-sm font-bold text-black mb-1">签收人姓名</label>
                <input required name="recipient" type="text" className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-black" placeholder="输入接收样机的管理员姓名" />
              </div>
              <div>
                <label className="block text-sm font-bold text-black mb-1">上传实物照片 (多张)</label>
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-center w-full">
                    <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed rounded-xl cursor-pointer bg-gray-50 hover:bg-gray-100 border-gray-300 hover:border-blue-400 transition">
                      <div className="flex flex-col items-center justify-center pt-3 pb-3">
                        <Plus className="w-6 h-6 text-blue-600 mb-1" />
                        <p className="text-[10px] text-gray-700 font-bold uppercase tracking-wider">选择/拍摄照片</p>
                      </div>
                      <input type="file" multiple accept="image/*" className="hidden" onChange={handlePhotoChange} />
                    </label>
                  </div>
                  
                  {/* Thumbnails Preview */}
                  {returnPhotos.length > 0 && (
                    <div className="grid grid-cols-4 gap-2 border p-3 rounded-xl bg-gray-50">
                      {returnPhotos.map((p, idx) => (
                        <div key={idx} className="relative aspect-square">
                          <img src={p} alt="preview" className="w-full h-full object-cover rounded-lg border border-gray-200" />
                          <button 
                            type="button" 
                            onClick={() => setReturnPhotos(prev => prev.filter((_, i) => i !== idx))}
                            className="absolute -top-1 -right-1 bg-red-600 text-white rounded-full p-0.5 shadow-sm"
                          >
                            <X size={10} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <button type="submit" className="w-full bg-green-600 text-white py-3 rounded-xl font-black hover:bg-green-700 shadow-lg transition">确认样机已归还</button>
            </form>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {isImportModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl p-8">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-black">快速导入样机</h2>
              <button onClick={() => setIsImportModalOpen(false)} className="text-gray-500 hover:text-black transition"><X /></button>
            </div>
            <form onSubmit={handleImport} className="space-y-4">
              <div className="bg-blue-50 p-4 rounded-xl text-sm text-blue-900 mb-4 border border-blue-100">
                <p className="font-black mb-1">导入说明：</p>
                <p>每行输入一个样机。格式为：<span className="font-black bg-blue-100 px-1 rounded">型号 SN</span></p>
                <p>支持空格、逗号或 Tab 键分隔。支持从 Excel 直接粘贴。</p>
              </div>
              <textarea 
                required 
                name="importData" 
                rows={10} 
                className="w-full p-4 border border-gray-300 rounded-xl font-mono text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-gray-50 text-black"
                placeholder={`S5735-L24T4S-A1 210235378910M30001\nAirEngine 5761-11 210235378910P30002`}
              ></textarea>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setIsImportModalOpen(false)} className="px-6 py-2 rounded-xl border border-gray-300 text-black font-bold hover:bg-gray-50 transition">取消</button>
                <button type="submit" className="px-6 py-2 bg-indigo-600 text-white rounded-xl font-black hover:bg-indigo-700 shadow-md transition">执行导入</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <footer className="bg-white border-t py-6 text-center text-gray-700 font-bold text-xs">
        &copy; {new Date().getFullYear()} 金华威样机管理系统. All Rights Reserved.
      </footer>
    </div>
  );
};

export default App;
