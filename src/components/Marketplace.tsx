/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Player, Item, MarketplaceListing, ItemRarity, ItemType } from '../types';
import { 
  ShoppingBag, 
  Tag, 
  Search, 
  SlidersHorizontal, 
  Coins, 
  PlusCircle, 
  X, 
  ChevronRight, 
  TrendingDown, 
  FileText,
  AlertCircle,
  Percent,
  Wallet
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface MarketplaceProps {
  localPlayer: Player | null;
  items: Item[];
  listings: Record<string, MarketplaceListing>;
  onListItem: (itemId: string, price: number, currency: 'USDC' | 'USDT') => void;
  onCancelListing: (itemId: string) => void;
  onBuyItem: (itemId: string) => void;
}

export default function Marketplace({
  localPlayer,
  items,
  listings,
  onListItem,
  onCancelListing,
  onBuyItem
}: MarketplaceProps) {
  // Browsing indicators
  const [searchTerm, setSearchTerm] = useState('');
  const [rarityFilter, setRarityFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  
  // Listing creator state
  const [selectedMyItemId, setSelectedMyItemId] = useState('');
  const [listPrice, setListPrice] = useState<number>(10);
  const [listCurrency, setListCurrency] = useState<'USDC' | 'USDT'>('USDC');

  // Hardcoded GDD Fee Wallet Address
  const FEE_COLLECTOR_WALLET = '4Ff6HLqjZA31VEsjuNB7wLg7q2aLgpCSJnvSztCk5mzR';

  // Load items eligible for listing (excluding resources)
  const listableItems = items.filter(
    (it) => it.ownerId === (localPlayer?.id || '') && !it.isListed && it.type !== 'Resource'
  );

  const handleCreateListing = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMyItemId || listPrice <= 0) return;
    onListItem(selectedMyItemId, listPrice, listCurrency);
    setSelectedMyItemId('');
    setListPrice(10);
  };

  const getRarityStyle = (rarity: ItemRarity) => {
    switch (rarity) {
      case 'Legendary': return { border: 'border-amber-500/30 bg-amber-950/10', font: 'text-amber-400', label: 'border-amber-500 text-amber-400' };
      case 'Epic': return { border: 'border-purple-500/30 bg-purple-950/10', font: 'text-purple-400', label: 'border-purple-500 text-purple-400' };
      case 'Rare': return { border: 'border-cyan-500/30 bg-cyan-950/10', font: 'text-cyan-400', label: 'border-cyan-500 text-cyan-400' };
      default: return { border: 'border-slate-800 bg-slate-900/40', font: 'text-slate-400', label: 'border-slate-750 text-slate-400' };
    }
  };

  const filteredListings = Object.values(listings).filter((listing) => {
    const matchesSearch = listing.itemName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          listing.sellerName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRarity = rarityFilter === 'ALL' || listing.itemRarity === rarityFilter;
    const matchesType = typeFilter === 'ALL' || listing.itemType === typeFilter;
    return matchesSearch && matchesRarity && matchesType;
  });

  // Calculate 3% fee metrics
  const calculatedFee = listPrice * 0.03;
  const sellerNetCredit = listPrice - calculatedFee;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[70vh] bg-slate-950 p-2 md:p-4 rounded-xl border border-slate-900" id="marketplace">
      
      {/* LEFT PANEL: Browse listings & items */}
      <div className="lg:col-span-8 flex flex-col space-y-4">
        
        {/* Search header controllers */}
        <div className="bg-slate-900/60 p-4 border border-slate-800 rounded-xl space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            {/* Search Input */}
            <div className="relative flex-grow">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search cyber weapons, deflectors, visors..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-cyan-500"
              />
            </div>
            
            {/* Rarity filter */}
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400" />
              
              <select
                value={rarityFilter}
                onChange={(e) => setRarityFilter(e.target.value)}
                className="bg-slate-950 border border-slate-800 text-slate-300 text-[11px] rounded-lg py-2 px-3 focus:outline-none focus:border-cyan-500 font-sans"
              >
                <option value="ALL">All Grades</option>
                <option value="Common">Common</option>
                <option value="Rare">Rare</option>
                <option value="Epic">Epic</option>
                <option value="Legendary">Legendary</option>
              </select>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="bg-slate-950 border border-slate-800 text-slate-300 text-[11px] rounded-lg py-2 px-3 focus:outline-none focus:border-cyan-500 font-sans"
              >
                <option value="ALL">All Slots</option>
                <option value="Weapon">Weapons</option>
                <option value="Shield">Deflectors</option>
                <option value="Armor">Exo-Armor</option>
                <option value="Helmet">Neural Visor</option>
                <option value="Amulet">Core Augments</option>
              </select>
            </div>
          </div>
        </div>

        {/* Royalty Notice Bar */}
        <div className="bg-purple-950/20 border border-purple-500/20 text-purple-300 text-[11px] py-2 px-4 rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Percent className="w-3.5 h-3.5 text-purple-400" />
            <span>🔒 Every atomic trade applies a <strong className="text-white">3% royalty fee</strong> sent directly to the resistance escrow pool wallet.</span>
          </div>
          <span className="text-[10px] bg-purple-500/10 border border-purple-500/35 px-2 py-0.5 rounded text-white font-mono uppercase tracking-widest hidden md:inline">SOLANA SECURE</span>
        </div>

        {/* Listings Display Grid */}
        {filteredListings.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 bg-slate-900/25 border border-slate-900 rounded-xl space-y-4">
            <ShoppingBag className="w-12 h-12 text-slate-700 animate-pulse" />
            <div className="text-center">
              <p className="text-sm font-bold text-slate-400">Decentralized Brokerage Clean</p>
              <p className="text-xs text-slate-500 mt-1">Ready for trading. List your inventory items on the right side control deck.</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredListings.map((listing) => {
              const rStyle = getRarityStyle(listing.itemRarity);
              const isMine = listing.sellerId === (localPlayer?.id || '');

              const currencyColor = listing.currency === 'USDC' ? 'text-cyan-400' : 'text-teal-400';

              // Calculated royalty for this item row
              const rowTax = listing.price * 0.03;

              return (
                <div 
                  key={listing.id} 
                  className={`border rounded-xl p-4 flex flex-col justify-between space-y-4 relative overflow-hidden transition-all duration-300 ${rStyle.border}`}
                >
                  {/* Item metadata card */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="text-sm font-bold tracking-wide text-white">{listing.itemName}</h4>
                        <span className="text-[10px] text-slate-500 font-mono">Module Slot: {listing.itemType}</span>
                      </div>
                      <span className={`px-1.5 py-0.4 rounded text-[8px] font-sans font-extrabold uppercase border ${rStyle.label}`}>
                        {listing.itemRarity}
                      </span>
                    </div>

                    <div className="bg-slate-950/60 border border-slate-900 px-2 py-1.5 rounded text-[11px] text-slate-400 flex justify-between items-center font-mono">
                      <span>Refinement:</span>
                      <span className="text-cyan-400 font-bold">{listing.itemStat}</span>
                    </div>
                  </div>

                  {/* Pricing footer row */}
                  <div className="flex justify-between items-center pt-2 border-t border-slate-900/60 font-sans">
                    <div>
                      <div className="text-[9px] text-slate-500 uppercase tracking-widest font-semibold flex items-center gap-1">
                        Price 
                        <span className="text-purple-400 text-[8px] font-bold font-mono">(Includes 3% fee)</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className={`text-sm font-bold font-mono ${currencyColor}`}>{listing.price.toFixed(2)}</span>
                        <span className="text-[10px] font-bold text-slate-400">{listing.currency}</span>
                      </div>
                    </div>

                    {isMine ? (
                      <button
                        onClick={() => onCancelListing(listing.itemId)}
                        className="bg-slate-900 border border-slate-800 text-[10px] text-rose-400 font-mono font-bold tracking-wide uppercase px-3 py-2 rounded-lg hover:border-rose-500 hover:bg-slate-950 transition-colors cursor-pointer"
                      >
                        Revoke Sale
                      </button>
                    ) : (
                      <button
                        onClick={() => onBuyItem(listing.itemId)}
                        className="bg-gradient-to-r from-cyan-500 to-indigo-600 hover:opacity-90 text-slate-950 text-[10px] font-bold tracking-wide uppercase px-3.5 py-2 rounded-lg cursor-pointer flex items-center gap-1 text-center font-mono"
                      >
                        Acquire Slot
                      </button>
                    )}
                  </div>

                  {/* Trade fee breakdown info tooltip */}
                  <div className="text-[8.5px] text-slate-500 font-mono flex justify-between">
                    <span>Broker fee: {rowTax.toFixed(2)} {listing.currency}</span>
                    <span className="truncate max-w-[110px]">Recipient: {FEE_COLLECTOR_WALLET.slice(0, 4)}...{FEE_COLLECTOR_WALLET.slice(-4)}</span>
                  </div>

                  {/* Owner banner */}
                  <div className="absolute top-[2px] left-[2px] text-[7.5px] font-mono text-cyan-400/80 bg-slate-950 px-1.5 rounded-br-md opacity-90 border-r border-b border-slate-850">
                    Seller: {isMine ? 'YOU' : listing.sellerName.split(' ')[0]}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* RIGHT PANEL: List my own items */}
      <div className="lg:col-span-4 space-y-6">
        
        {/* Craft Listings Console */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <Tag className="w-4 h-4 text-cyan-500" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-100 font-mono">Create Broker Listing</h4>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            Register your compiled weapons, defenses, or visual mod chips on the public decentralized marketplace board.
          </p>

          {listableItems.length === 0 ? (
            <div className="bg-slate-950/70 border border-slate-850 rounded-xl p-4 text-xs text-slate-500 text-center space-y-1.5">
              <p className="font-semibold text-slate-400">No Sellable Components</p>
              <p className="text-[10px] leading-relaxed">You don't own any tradeable armor or weapon slots. Harvest debris components or assemble a hybrid weapon in the [DeFi Forge & Terminal] view!</p>
            </div>
          ) : (
            <form onSubmit={handleCreateListing} className="space-y-4 font-mono">
              
              {/* Select Item */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest font-mono">Select Inventory arm</label>
                <select
                  required
                  value={selectedMyItemId}
                  onChange={(e) => setSelectedMyItemId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-3 text-slate-200 text-xs focus:outline-none focus:border-cyan-500"
                >
                  <option value="">Choose item...</option>
                  {listableItems.map((it) => (
                    <option key={it.id} value={it.id} className="bg-slate-950 text-slate-200 text-xs">
                      {it.name} ({it.rarity}) - {it.stat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Enter Price */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest font-mono">Tariff Rate</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={10000}
                    value={listPrice}
                    onChange={(e) => setListPrice(Math.max(1, parseInt(e.target.value) || 0))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white text-xs select-all focus:outline-none focus:border-cyan-500 font-mono font-bold"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[10px] font-semibold text-slate-500 uppercase tracking-widest font-mono">Settlement</label>
                  <select
                    value={listCurrency}
                    onChange={(e) => setListCurrency(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 text-xs focus:outline-none focus:border-cyan-500"
                  >
                    <option value="USDC">USDC (Stable)</option>
                    <option value="USDT">USDT (Stable)</option>
                  </select>
                </div>
              </div>

              {/* Fee and Payout Estimate Breakdown */}
              <div className="bg-slate-950 border border-slate-850 p-3 rounded-lg space-y-1 text-[10px] leading-relaxed">
                <div className="flex justify-between">
                  <span className="text-slate-500">Gross Price:</span>
                  <span className="text-slate-200 font-bold">{listPrice.toFixed(2)} {listCurrency}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-purple-400 font-semibold">Royalty Tax (3%):</span>
                  <span className="text-purple-400 font-bold">-{calculatedFee.toFixed(2)} {listCurrency}</span>
                </div>
                <div className="border-t border-slate-850 pt-1 flex justify-between">
                  <span className="text-slate-400 font-semibold">Your Net Credit:</span>
                  <span className="text-emerald-400 font-bold">{sellerNetCredit.toFixed(2)} {listCurrency}</span>
                </div>
                <p className="text-[8.2px] text-slate-500 leading-normal pt-1 break-all">
                  Fee sent on-chain to: {FEE_COLLECTOR_WALLET}
                </p>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={!selectedMyItemId}
                className={`w-full py-2.5 font-bold tracking-wide uppercase text-xs rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow ${
                  selectedMyItemId 
                    ? 'bg-gradient-to-r from-cyan-500 to-indigo-500 text-slate-950' 
                    : 'bg-slate-950 border border-slate-850 text-slate-650 cursor-not-allowed'
                }`}
              >
                <PlusCircle className="w-4 h-4 shrink-0" />
                Initialize public Listing
              </button>
            </form>
          )}
        </div>

        {/* Security / Escrow Guard Info */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-xs text-slate-400 leading-relaxed flex gap-2.5 items-start">
          <AlertCircle className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5 animate-pulse" />
          <div className="space-y-1">
            <span className="block font-bold text-slate-200 uppercase tracking-wide text-[10px] font-mono">// ATOMIC P2P TRANSACTIONS</span>
            <p className="text-[11px]">All market listings employ dual physical cryptographic smart contracts. Purchase guarantees the seller gets credited net funds, while you receive full asset custody automatically.</p>
          </div>
        </div>

      </div>

    </div>
  );
}
