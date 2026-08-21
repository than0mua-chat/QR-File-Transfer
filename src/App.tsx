import React, { useState } from 'react';
import Sender from './components/Sender';
import Receiver from './components/Receiver';
import { Send, QrCode } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<'send' | 'receive'>('send');

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 pb-12">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-md mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <QrCode className="w-6 h-6 text-blue-600" />
            <h1 className="font-bold text-lg tracking-tight">QR File Transfer</h1>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-6">
        <div className="bg-slate-100 p-1 rounded-xl flex space-x-1 mb-8">
          <button
            onClick={() => setActiveTab('send')}
            className={`flex-1 flex items-center justify-center space-x-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'send' 
                ? 'bg-white text-slate-900 shadow-sm' 
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>Gửi File</span>
          </button>
          <button
            onClick={() => setActiveTab('receive')}
            className={`flex-1 flex items-center justify-center space-x-2 py-2.5 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'receive' 
                ? 'bg-white text-slate-900 shadow-sm' 
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <QrCode className="w-4 h-4" />
            <span>Nhận File</span>
          </button>
        </div>

        {activeTab === 'send' ? <Sender /> : <Receiver />}
      </main>
    </div>
  );
}
