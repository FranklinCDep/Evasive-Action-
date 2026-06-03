/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { EVMBlock, EVMTransaction } from '../types';
import { 
  Network, 
  ExternalLink, 
  Cpu, 
  Database, 
  FileCheck, 
  Calendar,
  Layers,
  Search,
  CheckCircle,
  Hash
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface LedgerExplorerProps {
  blocks: EVMBlock[];
  transactions: EVMTransaction[];
}

export default function LedgerExplorer({ blocks, transactions }: LedgerExplorerProps) {
  const [selectedBlockNumber, setSelectedBlockNumber] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const handleBlockClick = (blockNum: number) => {
    setSelectedBlockNumber(prev => prev === blockNum ? null : blockNum);
  };

  const selectedBlock = blocks.find(b => b.number === selectedBlockNumber);

  // Search filter
  const filteredTxs = transactions.filter(tx => {
    return tx.hash.toLowerCase().includes(searchTerm.toLowerCase()) || 
           tx.from.toLowerCase().includes(searchTerm.toLowerCase()) || 
           tx.to.toLowerCase().includes(searchTerm.toLowerCase()) ||
           tx.memo.toLowerCase().includes(searchTerm.toLowerCase());
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[70vh] bg-slate-950 p-2 md:p-4 rounded-xl border border-slate-900" id="ledger-explorer animate-fade-in">
      
      {/* LEFT: Blocks list */}
      <div className="lg:col-span-5 space-y-4">
        
        {/* Header */}
        <div className="bg-slate-900/60 p-4 border border-slate-800 rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-purple-400 animate-pulse" />
            <div>
              <h3 className="text-sm font-bold text-white uppercase font-mono tracking-wider">NEO-TOKYO SOL/EVM LEDGER</h3>
              <p className="text-[10px] text-slate-500 font-mono">Consensus: Proof of Evasive Action</p>
            </div>
          </div>
          <span className="bg-purple-500/10 text-purple-400 text-[10px] font-mono px-2.5 py-1 rounded border border-purple-500/15">
            Solana Tick Rate: ~400ms
          </span>
        </div>

        {/* Blocks Feed Container */}
        <div className="bg-slate-900/30 border border-slate-900 rounded-xl p-3 max-h-[500px] overflow-y-auto space-y-2">
          {blocks.length === 0 ? (
            <div className="text-center p-8 text-xs text-slate-500 font-mono">No blocks mined... Waiting for transaction trigger!</div>
          ) : (
            [...blocks].reverse().map((block) => {
              const isOpen = selectedBlockNumber === block.number;
              return (
                <div 
                  key={block.number}
                  onClick={() => handleBlockClick(block.number)}
                  className={`bg-slate-950 border border-slate-900/80 hover:border-purple-500/30 p-3.5 rounded-lg cursor-pointer transition-all ${
                    isOpen ? 'ring-1 ring-purple-500/60 border-purple-500/30' : ''
                  }`}
                >
                  <div className="flex justify-between items-center text-xs">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 bg-slate-900 rounded border border-slate-800 text-slate-400">
                        <Database className="w-3.5 h-3.5 text-purple-400 animate-pulse" />
                      </div>
                      <div>
                        <span className="font-bold text-slate-200 font-mono">Block #{block.number}</span>
                        <div className="text-[9px] text-slate-500 font-mono italic">Hash: {block.hash.slice(0, 16)}...</div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-[10px] text-zinc-300 font-bold">{block.transactions.length} Txns</div>
                      <div className="text-[8px] text-slate-600 font-mono mt-0.5">
                        {new Date(block.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </div>
                    </div>
                  </div>

                  {/* Tiny Quick Tx Display inside block summary */}
                  {isOpen && (
                    <div className="mt-3.5 pt-3 border-t border-slate-900 text-[10px] text-slate-400 space-y-1.5 font-mono bg-slate-900/30 p-2.5 rounded">
                      <div className="flex justify-between">
                        <span>Block Hash:</span>
                        <span className="text-zinc-300 break-all select-all font-semibold uppercase">{block.hash}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Parent Hash:</span>
                        <span className="text-slate-600 break-all select-all">{block.parentHash.slice(0, 24)}...</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* RIGHT: Transaction ledger filter list */}
      <div className="lg:col-span-7 space-y-4">
        
        {/* Top filter input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search EVM hashes, address signatures, memos..."
            className="w-full bg-slate-900 p-2.5 pl-10 text-white placeholder-slate-600 rounded-xl border border-slate-800 focus:outline-none focus:border-purple-500 text-xs font-sans"
          />
        </div>

        {/* Transaction History Expand cards */}
        <div className="bg-slate-900/30 border border-slate-900 rounded-xl p-4 max-h-[500px] overflow-y-auto space-y-3.5">
          <div className="flex items-center gap-2 pb-2 mr-3 border-b border-rose-900/20">
            <FileCheck className="w-4 h-4 text-emerald-400" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">Auditable Decentarlized Logs</h4>
          </div>

          {filteredTxs.length === 0 ? (
            <div className="text-center p-12 text-xs text-slate-500 font-mono">No matching transactions verified on the ledger index yet.</div>
          ) : (
            [...filteredTxs].reverse().map((tx) => {
              const isMint = tx.from === '0x0000000000000000000000000000000000000000';
              const amtColor = tx.currency === 'USDC' ? 'text-cyan-400' : (tx.currency === 'USDT' ? 'text-teal-400' : 'text-purple-400');
              
              return (
                <div key={tx.hash} className="bg-slate-950 border border-slate-800/80 p-4 rounded-xl space-y-2.5 font-mono">
                  
                  {/* Tx header stats */}
                  <div className="flex justify-between items-start text-xs border-b border-slate-900/60 pb-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="text-[10px] text-zinc-300 uppercase break-all select-all font-bold">TX# {tx.hash.slice(0, 16)}...</span>
                      </div>
                      <div className="text-[8px] text-slate-500">Mined in Block <span className="text-purple-400">#{tx.blockNumber}</span></div>
                    </div>

                    <div className="text-right">
                      <div className={`text-xs font-extrabold font-mono ${amtColor}`}>
                        {isMint ? '+' : ''}{tx.amount > 0 ? `${tx.amount.toFixed(2)}` : 'NFT'}{' '}{tx.currency}
                      </div>
                      <div className="text-[8px] text-slate-600 mt-0.5">
                        {new Date(tx.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </div>
                    </div>
                  </div>

                  {/* Flow columns card */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[9px] bg-slate-900/30 p-2 rounded border border-slate-900/80">
                    <div className="space-y-0.5">
                      <span className="text-slate-500 text-[8px] uppercase font-bold block">Sender (From)</span>
                      <span className="text-slate-400 select-all truncate block uppercase">{tx.from}</span>
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-slate-500 text-[8px] uppercase font-bold block">Recipient (To)</span>
                      <span className="text-slate-400 select-all truncate block uppercase">{tx.to}</span>
                    </div>
                  </div>

                  {/* Bottom details block */}
                  <div className="flex flex-col md:flex-row md:justify-between gap-1 items-start md:items-center pt-1.5 text-[10px]">
                    <div className="text-slate-450 leading-relaxed max-w-md italic flex items-center gap-1">
                      <span className="font-semibold text-slate-400">[Contract Memo]:</span> 
                      <span className="text-slate-300 font-sans text-[11px] font-medium leading-normal">{tx.memo}</span>
                    </div>

                    <div className="text-[8px] font-mono text-slate-600 bg-slate-900 border border-slate-800 px-1.5 py-0.5 rounded leading-none">
                      Gas: {tx.gasUsed} limit
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

    </div>
  );
}
