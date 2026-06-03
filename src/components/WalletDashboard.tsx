/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Player, Item, NetworkType } from '../types';
import { 
  Wallet, 
  Coins, 
  Hammer, 
  ArrowLeftRight, 
  Sparkles, 
  TrendingUp, 
  RefreshCw, 
  Check, 
  AlertCircle,
  Gem,
  ExternalLink,
  Shield,
  Zap,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface WalletDashboardProps {
  localPlayer: Player | null;
  players: Record<string, Player>;
  items: Item[];
  onClaimFaucet: (currency: 'USDC' | 'USDT') => void;
  onCraftWeapon: (recipeName: string) => void;
  onSwapResource: (itemId: string, goldReward: number) => void;
}

export default function WalletDashboard({
  localPlayer,
  players,
  items,
  onClaimFaucet,
  onCraftWeapon,
  onSwapResource
}: WalletDashboardProps) {
  // Web3 state handlers
  const [web3Address, setWeb3Address] = useState<string>('');
  const [isWeb3Connected, setIsWeb3Connected] = useState<boolean>(false);
  const [networkType, setNetworkType] = useState<NetworkType>('USDC_STABLECOIN_SIMULATOR');
  const [walletLoading, setWalletLoading] = useState<boolean>(false);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [walletProvider, setWalletProvider] = useState<'Solana' | 'EVM'>('Solana');

  // DEX state
  const [dexResource, setDexResource] = useState<string>('');

  // Specified Fee Collector Address from GDD
  const FEE_COLLECTOR_WALLET = '4Ff6HLqjZA31VEsjuNB7wLg7q2aLgpCSJnvSztCk5mzR';

  // Load standard credentials on start
  useEffect(() => {
    if (localPlayer) {
      const storedAddress = localStorage.getItem(`wallet_address_${localPlayer.id}`);
      const storedProvider = localStorage.getItem(`wallet_provider_${localPlayer.id}`);
      if (storedAddress) {
        setWeb3Address(storedAddress);
        setIsWeb3Connected(true);
        if (storedProvider) {
          setWalletProvider(storedProvider as any);
        }
      }
    }
  }, [localPlayer]);

  const connectWallet = async (provider: 'Solana' | 'EVM') => {
    if (!localPlayer) return;
    setWalletLoading(true);
    setWalletProvider(provider);

    try {
      if (provider === 'Solana') {
        // Generate simulated Solana Phantom account key with correct prefixing
        const prefix = 'Evae';
        const characters = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
        let customPart = '';
        for (let i = 0; i < 34; i++) {
          customPart += characters.charAt(Math.floor(Math.random() * characters.length));
        }
        const generatedSolAddress = `${prefix}${customPart}action`;
        setWeb3Address(generatedSolAddress);
        setIsWeb3Connected(true);
        setNetworkType('USDC_STABLECOIN_SIMULATOR');
        localStorage.setItem(`wallet_address_${localPlayer.id}`, generatedSolAddress);
        localStorage.setItem(`wallet_provider_${localPlayer.id}`, 'Solana');
      } else {
        const ethereum = (window as any).ethereum;
        if (ethereum) {
          const accounts = await ethereum.request({ method: 'eth_requestAccounts' });
          if (accounts && accounts.length > 0) {
            setWeb3Address(accounts[0]);
            setIsWeb3Connected(true);
            setNetworkType('METAMASK_TESTNET');
            localStorage.setItem(`wallet_address_${localPlayer.id}`, accounts[0]);
            localStorage.setItem(`wallet_provider_${localPlayer.id}`, 'EVM');
          }
        } else {
          // Generate simulated EVM address
          const suffix = Math.floor(1000 + Math.random() * 9000);
          const generatedAddr = `0x9E${Math.random().toString(16).substring(2, 10)}7C17a6A8f644bEbC156F3F1${suffix}`;
          setWeb3Address(generatedAddr);
          setIsWeb3Connected(true);
          setNetworkType('USDC_STABLECOIN_SIMULATOR');
          localStorage.setItem(`wallet_address_${localPlayer.id}`, generatedAddr);
          localStorage.setItem(`wallet_provider_${localPlayer.id}`, 'EVM');
        }
      }
    } catch (e: any) {
      console.warn('Sandbox Wallet generation active.', e);
    } finally {
      setWalletLoading(false);
    }
  };

  const copyAddress = () => {
    if (!web3Address) return;
    navigator.clipboard.writeText(web3Address);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const disconnectWallet = () => {
    if (!localPlayer) return;
    setWeb3Address('');
    setIsWeb3Connected(false);
    localStorage.removeItem(`wallet_address_${localPlayer.id}`);
    localStorage.removeItem(`wallet_provider_${localPlayer.id}`);
  };

  // Cyber forge recipe templates (Mapping internally named server variables)
  const recipes = [
    {
      name: 'Refined Blade', // Generic recipe path inside server, mapped styling
      displayName: 'Overcharged Plasma Sword',
      rare: 'Rare' as const,
      desc: 'Inflicts heavy energy-pierce damage. Fuses: 2 Scout Cells, 2 Carbon Alloys.',
      needs: { wood: 2, iron: 2, crystal: 0 },
      icon: '⚔️',
      stats: '+18 Plasma Pierce'
    },
    {
      name: 'Epic Elixir shield', // Server mapped name
      displayName: 'Heavy Magnetic Deflector Visor',
      rare: 'Epic' as const,
      desc: 'Absorbs heavy railgun fires. Fuses: 1 Scout Cell, 3 Carbon Alloys.',
      needs: { wood: 1, iron: 3, crystal: 0 },
      icon: '🛡️',
      stats: '+24 Magnet Shield Aura'
    },
    {
      name: 'Cosmic Wizard Wand', // Server mapped name
      displayName: 'Hybrid Homing Drone Shell',
      rare: 'Legendary' as const,
      desc: 'Deploys autonomous EMP payloads. Fuses: 2 Scout Cells, 2 Eam Memorabilia Fragments.',
      needs: { wood: 2, iron: 0, crystal: 2 },
      icon: '🛸',
      stats: 'Detonating EMP Combo Core'
    }
  ];

  // User resources listing (with user-facing names translation)
  const userResources = items.filter(it => it.ownerId === (localPlayer?.id || '') && it.type === 'Resource');
  const counts = {
    wood: userResources.filter(it => it.name === 'Raw Timber').length,
    iron: userResources.filter(it => it.name === 'Iron Ore').length,
    crystal: userResources.filter(it => it.name === 'Arcane Crystals').length
  };

  const handleCraft = (r: typeof recipes[0]) => {
    if (counts.wood < r.needs.wood || counts.iron < r.needs.iron || counts.crystal < r.needs.crystal) {
      alert('⚠️ INSUFFICIENT SYSTEM CHIPS! Collect additional debris items from Tokyo patrol districts in order to compile this smart forge contract.');
      return;
    }
    onCraftWeapon(r.name);
  };

  const handleSwapResourceClick = () => {
    if (!dexResource) return;
    const selectedItem = userResources.find(it => it.name === dexResource);
    if (!selectedItem) return;

    // Calculate payouts
    let rewardValue = 5;
    if (dexResource === 'Iron Ore') rewardValue = 10;
    if (dexResource === 'Arcane Crystals') rewardValue = 25;

    onSwapResource(selectedItem.id, rewardValue);
    setDexResource('');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 min-h-[70vh] bg-slate-950 p-2 md:p-4 rounded-xl border border-slate-900" id="wallet-dashboard">
      
      {/* LEFT COLUMN: DeFi stablecoins assets & wallet connections */}
      <div className="xl:col-span-5 space-y-6">
        
        {/* Connection Dashboard Card */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-cyan-500/10 to-transparent blur-xl pointer-events-none" />
          
          <div className="flex justify-between items-start mb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 bg-cyan-500/10 rounded-lg text-cyan-400 border border-cyan-500/15">
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold font-sans text-white tracking-wide">DeFi Cyber Wallet Terminal</h3>
                <p className="text-[10px] text-slate-400">Tactical Node Broker</p>
              </div>
            </div>

            {isWeb3Connected && (
              <span className="flex items-center gap-1.5 bg-cyan-500/10 text-cyan-400 font-mono text-[9px] font-bold px-2.5 py-1 rounded-full border border-cyan-500/20">
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
                {walletProvider.toUpperCase()} ACTIVE
              </span>
            )}
          </div>

          {!isWeb3Connected ? (
            <div className="space-y-4 py-1">
              <div className="bg-slate-950 border border-slate-900 p-3 rounded-xl text-xs text-slate-400 leading-relaxed flex gap-2.5 items-start">
                <AlertCircle className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <p>Sync your decentralized network profile to allow secure buying, listings, and weapon forgings. We support phantom Solana or MetaMask accounts.</p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => connectWallet('Solana')}
                  disabled={walletLoading}
                  className="bg-purple-600 hover:bg-purple-500 text-purple-100 disabled:opacity-50 font-bold py-2.5 px-3 rounded-xl text-center cursor-pointer text-xs uppercase"
                >
                  Solana Phantom
                </button>
                <button
                  onClick={() => connectWallet('EVM')}
                  disabled={walletLoading}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-50 font-bold py-2.5 px-3 rounded-xl text-center cursor-pointer text-xs uppercase"
                >
                  EVM Metamask
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4 font-mono">
              <div className="bg-slate-950 border border-slate-800 p-3.5 space-y-2 text-xs rounded-xl">
                <div className="flex justify-between text-[9px] text-slate-500 uppercase tracking-widest">
                  <span>Operative Wallet Chain ({walletProvider})</span>
                  <span>Explorer Link</span>
                </div>
                <div className="flex justify-between items-center bg-slate-900 border border-slate-800 px-3 py-2 rounded-lg gap-2 overflow-hidden">
                  <span className="text-[10px] text-cyan-400 truncate break-all select-all font-semibold">{web3Address}</span>
                  <button
                    onClick={copyAddress}
                    className="shrink-0 px-2 py-1 bg-slate-950 text-slate-400 hover:text-white rounded border border-slate-800 text-[10px]"
                  >
                    {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : 'Copy'}
                  </button>
                </div>

                <div className="flex justify-between items-center pt-2 text-[10px] text-slate-400">
                  <span>Network Sync Status:</span>
                  <span className="text-cyan-400 font-bold uppercase">{networkType.replace(/_/g, ' ')}</span>
                </div>
              </div>

              {/* Solana fees routing panel */}
              <div className="bg-purple-950/20 border border-purple-500/25 rounded-xl p-3 text-[10px] text-purple-300 flex items-start gap-2.5">
                <Info className="w-4 h-4 shrink-0 text-purple-400 mt-0.5" />
                <div>
                  <p className="font-bold mb-1">🔒 Solana Marketplace Fee Guard</p>
                  <p className="leading-normal">
                    A 3% trade royalty is hard-routed directly to the resistance escrow pool wallet:
                  </p>
                  <p className="font-mono text-cyan-300 break-all select-all mt-1 p-1 bg-slate-950 rounded border border-slate-900">
                    {FEE_COLLECTOR_WALLET}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="bg-slate-950/60 border border-slate-805/80 p-3 rounded-lg">
                  <div className="text-[10px] text-slate-500 uppercase">USDC Holdings</div>
                  <div className="text-lg font-bold text-cyan-400">$ {(localPlayer?.usdcBalance || 0).toFixed(2)}</div>
                </div>
                <div className="bg-slate-950/60 border border-slate-805/80 p-3 rounded-lg">
                  <div className="text-[10px] text-slate-500 uppercase">USDT Holdings</div>
                  <div className="text-lg font-bold text-teal-400">$ {(localPlayer?.usdtBalance || 0).toFixed(2)}</div>
                </div>
              </div>

              <button
                onClick={disconnectWallet}
                className="w-full bg-slate-950/60 hover:bg-slate-950 border border-slate-850 text-slate-400 text-[10px] font-sans font-bold uppercase select-none rounded-lg p-2.5 hover:text-rose-400 transition-colors cursor-pointer"
              >
                Disconnect Operative Wallet
              </button>
            </div>
          )}
        </div>

        {/* Stablecoin Gas Faucet station */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Coins className="w-4 h-4 text-cyan-400 animate-spin" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">Decentralized USDC / USDT Faucet</h4>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Mint test-net stablecoin liquidity directly onto your live sandbox account. Claim periodic dispensations to purchase active items in the marketplace.
          </p>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => onClaimFaucet('USDC')}
              className="bg-cyan-500/10 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-400 p-3 rounded-xl text-xs font-semibold font-mono uppercase tracking-wide cursor-pointer flex items-center justify-center gap-1.5"
            >
              Dispense <span className="font-bold underline">100 USDC</span>
            </button>
            <button
              onClick={() => onClaimFaucet('USDT')}
              className="bg-teal-500/10 hover:bg-teal-500/25 border border-teal-500/30 text-teal-400 p-3 rounded-xl text-xs font-semibold font-mono uppercase tracking-wide cursor-pointer flex items-center justify-center gap-1.5"
            >
              Dispense <span className="font-bold underline">100 USDT</span>
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: Resource DEX & Smart Forge recipe station */}
      <div className="xl:col-span-7 space-y-6">
        
        {/* Smart Forge recipe section */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4 relative">
          <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-indigo-500/10 to-transparent blur-xl pointer-events-none" />
          
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
              <Hammer className="w-5 h-5 text-purple-400" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-100">Tactical Smart-Forging Matrix</h4>
            </div>

            {/* Counts */}
            <div className="flex gap-2 font-mono text-[9px] text-slate-300 bg-slate-950 px-2.5 py-1.5 rounded-lg border border-slate-900 shadow-inner">
              <span className="flex items-center gap-1 text-amber-400">🔋 scout-cells: {counts.wood}</span>
              <span className="flex items-center gap-1 text-slate-300">⛓️ carbon-alloys: {counts.iron}</span>
              <span className="flex items-center gap-1 text-cyan-400">✨ eams: {counts.crystal}</span>
            </div>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            Consolidate resource hulls collected from Eagon patrol units and rescued civilians to forge high-tier hybrid firepower. Crafts are minted on-chain as rare NFT tokens.
          </p>

          <div className="space-y-3">
            {recipes.map((r) => {
              const hasWood = counts.wood >= r.needs.wood;
              const hasIron = counts.iron >= r.needs.iron;
              const hasCrystal = counts.crystal >= r.needs.crystal;
              const canClick = hasWood && hasIron && hasCrystal;

              const rColor = r.rare === 'Legendary' ? 'border-amber-500 ring-amber-500/20 text-yellow-400' : (
                r.rare === 'Epic' ? 'border-purple-500 ring-purple-500/20 text-purple-400' :
                'border-cyan-500 ring-cyan-500/20 text-cyan-400'
              );

              return (
                <div 
                  key={r.name} 
                  className={`bg-slate-950/60 border rounded-xl p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 transition-colors ${
                    canClick ? 'border-purple-500/40 bg-purple-950/10' : 'border-slate-900'
                  }`}
                >
                  <div className="space-y-1.5 flex-grow">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{r.icon}</span>
                      <span className="font-extrabold text-slate-100 text-xs tracking-wide">{r.displayName}</span>
                      <span className={`px-1.5 py-0.2 rounded text-[7.5px] font-sans font-extrabold uppercase border ${rColor}`}>
                        {r.rare}
                      </span>
                      <span className="text-[10px] text-pink-400 font-mono">({r.stats})</span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-normal">{r.desc}</p>
                    <div className="flex items-center gap-3 text-[10px] font-mono mt-1">
                      <span className="text-slate-500 mr-1">Cost:</span>
                      <span className={hasWood ? 'text-green-400' : 'text-red-400'}>{r.needs.wood} Scout Cells</span>
                      {r.needs.iron > 0 && <span className={hasIron ? 'text-green-400' : 'text-red-400'}>{r.needs.iron} Alloys</span>}
                      {r.needs.crystal > 0 && <span className={hasCrystal ? 'text-green-400' : 'text-red-400'}>{r.needs.crystal} Eams</span>}
                    </div>
                  </div>

                  <button
                    onClick={() => handleCraft(r)}
                    disabled={!canClick}
                    className={`shrink-0 w-full md:w-auto px-4 py-2.5 text-[10px] font-mono font-bold rounded-xl tracking-wider uppercase transition-all shadow cursor-pointer ${
                      canClick 
                        ? 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:opacity-90 text-white border border-purple-400/30 shadow-[0_0_10px_rgba(168,85,247,0.15)]' 
                        : 'bg-slate-900 border border-slate-850 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    Assemble Gear
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Resource DEX decentralized swap desk */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-cyan-400" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">Decentralized Resource swap Liquidation</h4>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Instantly liquidate debris components harvested in battle into gas-backed USDC tokens through our black-market broker.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            {/* Input Selection Dropdown */}
            <div className="md:col-span-5 space-y-1.5">
              <label className="block text-[10px] font-semibold text-cyan-400 uppercase tracking-widest font-mono">Select Debris Item</label>
              <select
                value={dexResource}
                onChange={(e) => setDexResource(e.target.value)}
                className="w-full bg-slate-950 border border-slate-90-0 rounded-lg py-2.5 px-3 text-slate-200 text-xs focus:outline-none focus:border-cyan-500 font-sans"
              >
                <option value="">Choose material from backpack...</option>
                {counts.wood > 0 && <option value="Raw Timber">🔋 Scout Energy Cell ({counts.wood} available)</option>}
                {counts.iron > 0 && <option value="Iron Ore">⛏️ Carbon Alloy Core ({counts.iron} available)</option>}
                {counts.crystal > 0 && <option value="Arcane Crystals">✨ Eam Memorabilia Fragment ({counts.crystal} available)</option>}
              </select>
            </div>

            {/* Currency Swap Target */}
            <div className="md:col-span-4 space-y-1.5 text-center">
              <div className="bg-slate-950 border border-slate-900 px-2 py-2.5 rounded-lg text-xs flex justify-around select-none">
                <span className="text-slate-500 font-mono">DEX Out:</span>
                <span className="text-emerald-400 font-bold font-mono">
                  {dexResource === 'Raw Timber' ? '5.00 USDC' : (
                    dexResource === 'Iron Ore' ? '10.00 USDC' : (
                      dexResource === 'Arcane Crystals' ? '25.00 USDC' : '0.00 USDC'
                    )
                  )}
                </span>
              </div>
            </div>

            {/* Execute swap btn */}
            <button
              onClick={handleSwapResourceClick}
              disabled={!dexResource}
              className={`md:col-span-3 w-full py-2.5 px-4 text-xs font-bold font-mono tracking-wide uppercase rounded-lg shadow transition-all cursor-pointer ${
                dexResource
                  ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                  : 'bg-slate-950 border border-slate-900 text-slate-600 cursor-not-allowed'
              }`}
            >
              Liquidate
            </button>
          </div>
        </div>

      </div>

    </div>
  );
}
