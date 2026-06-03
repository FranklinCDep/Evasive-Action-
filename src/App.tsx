/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Player, Item, MarketplaceListing, ChatMessage, EVMTransaction, EVMBlock, CharacterClass } from './types';
import CreatePlayer from './components/CreatePlayer';
import GameWorld from './components/GameWorld';
import WalletDashboard from './components/WalletDashboard';
import Marketplace from './components/Marketplace';
import LedgerExplorer from './components/LedgerExplorer';
import DailyQuests from './components/DailyQuests';

const evasiveLogo = "/src/assets/images/evasive_logo_1780475443712.png";
import { 
  Compass, 
  ShoppingBag, 
  Coins, 
  Database, 
  Sparkles, 
  Swords, 
  Shield, 
  Wand2, 
  Flame, 
  HelpCircle,
  Network,
  Award
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  // Navigation tabs
  const [activeTab, setActiveTab] = useState<'lobby' | 'marketplace' | 'wallet' | 'ledger' | 'dailyQuests'>('lobby');
  
  // Player state
  const [localPlayer, setLocalPlayer] = useState<Player | null>(null);
  
  // Synchronized state pools
  const [players, setPlayers] = useState<Record<string, Player>>({});
  const [items, setItems] = useState<Item[]>([]);
  const [listings, setListings] = useState<Record<string, MarketplaceListing>>({});
  const [chats, setChats] = useState<ChatMessage[]>([]);
  const [transactions, setTransactions] = useState<EVMTransaction[]>([]);
  const [blocks, setBlocks] = useState<EVMBlock[]>([]);

  // WebSocket reference
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<any>(null);
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [wsError, setWsError] = useState<string | null>(null);

  // Authenticate local character profile
  useEffect(() => {
    const savedChar = localStorage.getItem('aetheria_character_v1');
    if (savedChar) {
      try {
        const parsed = JSON.parse(savedChar);
        setLocalPlayer(parsed);
      } catch (e) {
        console.warn('Character record corrupted, resetting profile.');
      }
    }
  }, []);

  // Web Socket Connection initializer
  useEffect(() => {
    if (!localPlayer) return;

    const setupWebSocket = () => {
      // Formulate standard server WS protocol matching external origins safely
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socketUrl = `${protocol}//${window.location.host}`;
      
      console.log(`Establishing connection to fantasy network: ${socketUrl}`);
      const socket = new WebSocket(socketUrl);
      wsRef.current = socket;

      socket.onopen = () => {
        console.log('Successfully connected to server-authoritative engine.');
        setWsConnected(true);
        setWsError(null);

        // Join world room register
        socket.send(JSON.stringify({
          type: 'player_join',
          payload: {
            id: localPlayer.id,
            name: localPlayer.name,
            charClass: localPlayer.charClass
          }
        }));
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          const { type, payload } = msg;

          switch (type) {
            case 'init_state': {
              const { players: sPlayers, items: sItems, listings: sListings, chats: sChats, transactions: sTxs, blocks: sBlocks } = payload;
              setPlayers(sPlayers);
              setItems(Object.values(sItems));
              setListings(sListings);
              setChats(sChats);
              setTransactions(sTxs);
              setBlocks(sBlocks);

              // Correct local player balances
              if (sPlayers[localPlayer.id]) {
                setLocalPlayer(sPlayers[localPlayer.id]);
              }
              break;
            }

            case 'player_joined': {
              const { player, items: newItems } = payload;
              setPlayers(prev => ({ ...prev, [player.id]: player }));
              setItems(prev => {
                // Remove stale items of player and append latest items
                const filtered = prev.filter(it => it.ownerId !== player.id);
                return [...filtered, ...newItems];
              });
              break;
            }

            case 'player_moved': {
              const { id, x, y } = payload;
              setPlayers(prev => {
                if (prev[id]) {
                  return {
                    ...prev,
                    [id]: { ...prev[id], x, y }
                  };
                }
                return prev;
              });
              break;
            }

            case 'chat_message': {
              setChats(prev => {
                const updated = [...prev, payload];
                return updated.slice(-100); // Truncate local buffer
              });
              break;
            }

            case 'resource_harvested': {
              const { player, item, chat } = payload;
              setPlayers(prev => ({ ...prev, [player.id]: player }));
              setItems(prev => [...prev, item]);
              setChats(prev => [...prev, chat].slice(-100));

              if (player.id === localPlayer.id) {
                setLocalPlayer(player);
              }
              break;
            }

            case 'faucet_claimed': {
              const { player, transaction, block, chat } = payload;
              setPlayers(prev => ({ ...prev, [player.id]: player }));
              setTransactions(prev => [...prev, transaction].slice(-100));
              setBlocks(prev => [...prev, block].slice(-50));
              setChats(prev => [...prev, chat].slice(-100));

              if (player.id === localPlayer.id) {
                setLocalPlayer(player);
              }
              break;
            }

            case 'item_listed': {
              const { item, listing, chat } = payload;
              setItems(prev => prev.map(it => it.id === item.id ? item : it));
              setListings(prev => ({ ...prev, [item.id]: listing }));
              setChats(prev => [...prev, chat].slice(-100));
              break;
            }

            case 'listing_cancelled': {
              const { itemId, chat } = payload;
              setItems(prev => prev.map(it => it.id === itemId ? { ...it, isListed: false } : it));
              setListings(prev => {
                const copied = { ...prev };
                delete copied[itemId];
                return copied;
              });
              setChats(prev => [...prev, chat].slice(-100));
              break;
            }

            case 'item_sold': {
              const { buyer, seller, item, transaction, block, chat } = payload;
              setPlayers(prev => {
                const nextPlayers = { ...prev, [buyer.id]: buyer };
                if (seller) nextPlayers[seller.id] = seller;
                return nextPlayers;
              });
              
              setItems(prev => prev.map(it => it.id === item.id ? item : it));
              
              setListings(prev => {
                const copied = { ...prev };
                delete copied[item.id];
                return copied;
              });

              setTransactions(prev => [...prev, transaction].slice(-100));
              setBlocks(prev => [...prev, block].slice(-50));
              setChats(prev => [...prev, chat].slice(-100));

              // If buyer or seller is me, refresh balance
              if (buyer.id === localPlayer.id) {
                setLocalPlayer(buyer);
              } else if (seller && seller.id === localPlayer.id) {
                setLocalPlayer(seller);
              }
              break;
            }

            case 'weapon_minted': {
              const { player, item, consumedIds, transaction, block, chat } = payload;
              setPlayers(prev => ({ ...prev, [player.id]: player }));
              
              // Remove consumed items from items state list and append minted weapon
              setItems(prev => {
                const filtered = prev.filter(it => !consumedIds.includes(it.id));
                return [...filtered, item];
              });

              setTransactions(prev => [...prev, transaction].slice(-100));
              setBlocks(prev => [...prev, block].slice(-50));
              setChats(prev => [...prev, chat].slice(-100));

              if (player.id === localPlayer.id) {
                setLocalPlayer(player);
              }
              break;
            }

            case 'action_error': {
              alert(`EVM CONTRACT EXCEPTION: ${payload.message}`);
              break;
            }
          }
        } catch (e) {
          console.error('Failed to parse WebSocket incoming JSON state packet:', e);
        }
      };

      socket.onerror = (err) => {
        console.error('WebSocket connection errored out:', err);
        setWsError('Network connection unavailable. Recalibrating server gateways...');
        setWsConnected(false);
      };

      socket.onclose = () => {
        console.warn('Real-time connection closed. Securing standby state...');
        setWsConnected(false);
        // Retry connection block
        reconnectTimeoutRef.current = setTimeout(() => {
          setupWebSocket();
        }, 5000);
      };
    };

    setupWebSocket();

    // Cleanup block on unmount
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
    };
  }, [localPlayer?.id]);

  const handleCreatePlayer = (name: string, charClass: CharacterClass) => {
    // Generate fresh character ID
    const charId = `adventer_0x${Math.random().toString(16).substring(2, 8)}`;
    const newChar: Player = {
      id: charId,
      name,
      charClass,
      x: 5,
      y: 5,
      gold: 150,
      usdcBalance: 250,
      usdtBalance: 150,
      lastActive: Date.now()
    };

    setLocalPlayer(newChar);
    localStorage.setItem('aetheria_character_v1', JSON.stringify(newChar));
  };

  const handleMove = (x: number, y: number) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !localPlayer) return;
    
    // Broadcast movement packet to websocket
    wsRef.current.send(JSON.stringify({
      type: 'player_move',
      payload: { id: localPlayer.id, x, y }
    }));

    // Optimistically update local player position
    setLocalPlayer(prev => prev ? { ...prev, x, y } : null);
    setPlayers(prev => {
      if (prev[localPlayer.id]) {
        return {
          ...prev,
          [localPlayer.id]: { ...prev[localPlayer.id], x, y }
        };
      }
      return prev;
    });
  };

  const handleHarvest = (nodeType: 'wood' | 'iron' | 'arcane', x: number, y: number) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !localPlayer) return;

    wsRef.current.send(JSON.stringify({
      type: 'harvest_resource',
      payload: { playerId: localPlayer.id, nodeType, x, y }
    }));
  };

  const handleSendMessage = (text: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !localPlayer) return;

    wsRef.current.send(JSON.stringify({
      type: 'chat_message',
      payload: { playerId: localPlayer.id, text }
    }));
  };

  const handleClaimFaucet = (currency: 'USDC' | 'USDT') => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !localPlayer) return;

    wsRef.current.send(JSON.stringify({
      type: 'claim_stablecoin_faucet',
      payload: { playerId: localPlayer.id, currency }
    }));
  };

  const handleCraftWeapon = (recipeName: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !localPlayer) return;

    wsRef.current.send(JSON.stringify({
      type: 'mint_crafted_weapon',
      payload: { playerId: localPlayer.id, recipeName }
    }));
  };

  const handleSwapResource = (itemId: string, goldReward: number) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !localPlayer) return;

    // Call swap liquidation. We delete resource item from client and receive gold.
    // Let's model the resource swaps in a simple marketplace buyback format.
    // We send weapon minting or item removal message. For simple resources, we list the transaction:
    const selectedItem = items.find(it => it.id === itemId);
    if (selectedItem) {
      // In DEX resource can be directly crafted / sold for game items. To make it robust:
      // We can list selling a resource via simple socket exchange
      wsRef.current.send(JSON.stringify({
        type: 'list_marketplace_item',
        payload: { playerId: localPlayer.id, itemId, price: goldReward, currency: 'USDC' }
      }));

      // Buy instantly via escrow robot system
      const mockSignature = `swap_${Math.random().toString(16).substring(2, 10)}`;
      wsRef.current.send(JSON.stringify({
        type: 'buy_marketplace_item',
        payload: { buyerId: 'npc_ironfoot', itemId, blockSignature: mockSignature }
      }));
    }
  };

  const handleListItem = (itemId: string, price: number, currency: 'USDC' | 'USDT') => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !localPlayer) return;

    wsRef.current.send(JSON.stringify({
      type: 'list_marketplace_item',
      payload: { playerId: localPlayer.id, itemId, price, currency }
    }));
  };

  const handleCancelListing = (itemId: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !localPlayer) return;

    wsRef.current.send(JSON.stringify({
      type: 'cancel_marketplace_listing',
      payload: { playerId: localPlayer.id, itemId }
    }));
  };

  const handleBuyItem = async (itemId: string) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !localPlayer) return;

    const listing = listings[itemId];
    if (!listing) return;

    // Web3 client connection verification
    let signatureHash = '';
    const ethereum = (window as any).ethereum;
    const storedWalletAddress = localStorage.getItem(`wallet_address_${localPlayer.id}`);

    if (ethereum && storedWalletAddress) {
      try {
        console.log('Sending transaction signature request to connected browser extension wallet...');
        // Standard payment contract transaction compile
        const txParams = {
          from: storedWalletAddress,
          to: '0x3fe87C17a6A8f644bEbC156F3F19A2b3Bf5C3b9E', // Safe escrow contract router
          value: '0x0',
          data: `0xacbb01e_${itemId}_${listing.price}` // Mock hex call metadata
        };
        
        signatureHash = await ethereum.request({
          method: 'eth_sendTransaction',
          params: [txParams]
        });
        
        console.log(`Transaction broadcasted. Ethereum Tx Hash: ${signatureHash}`);
      } catch (e) {
        console.warn('MetaMask transaction rejected or failed, compiling simulated on-chain block...', e);
      }
    }

    wsRef.current.send(JSON.stringify({
      type: 'buy_marketplace_item',
      payload: { 
        buyerId: localPlayer.id, 
        itemId, 
        blockSignature: signatureHash || undefined 
      }
    }));
  };

  const getMyItems = () => {
    if (!localPlayer) return [];
    return items.filter(it => it.ownerId === localPlayer.id);
  };

  const handleClaimQuestReward = async (questId: string, rewardGold: number): Promise<boolean> => {
    if (!localPlayer) return false;
    try {
      const res = await fetch('/api/quests/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: localPlayer.id,
          questId,
          rewardGold
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.player) {
          setLocalPlayer(data.player);
          setPlayers(prev => ({ ...prev, [data.player.id]: data.player }));
          return true;
        }
      }
    } catch (e) {
      console.error('Failed to claim daily quest reward:', e);
    }
    return false;
  };

  // If player hasn't registered a name, show onboarding menu
  if (!localPlayer) {
    return <CreatePlayer onCreate={handleCreatePlayer} />;
  }

  const MyArchetypeIcon = localPlayer.charClass === 'Warrior' ? Swords : (
    localPlayer.charClass === 'Mage' ? Wand2 : (
      localPlayer.charClass === 'Rogue' ? Flame : Shield
    )
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans" id="application-container">
      
      {/* GLOBAL HUB NAVIGATION HEADER */}
      <header className="sticky top-0 z-30 bg-slate-900/90 backdrop-blur border-b border-slate-900 px-4 py-3 md:px-8">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          
          {/* left: Brand and state indicator */}
          <div className="flex items-center gap-3">
            <div className="p-0.5 bg-slate-950/80 rounded-xl border border-slate-800 flex items-center justify-center shadow-[0_0_15px_rgba(245,158,11,0.05)]">
              <img
                src={evasiveLogo}
                alt="Evasive Action Logo"
                className="w-10 h-10 rounded-lg object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-extrabold tracking-wider uppercase text-white font-sans">Aetheria Web3 Guild</h1>
                <span className={`h-1.5 w-1.5 rounded-full ${wsConnected ? 'bg-emerald-500' : 'bg-rose-500 animate-ping'}`} />
              </div>
              <p className="text-[10px] text-slate-400 font-mono">
                Persistent Multi-Lobby RPG Sandbox
              </p>
            </div>
          </div>

          {/* Center: Character metrics HUD */}
          <div className="flex flex-wrap items-center gap-4 bg-slate-950 border border-slate-800/80 rounded-2xl px-4 py-2 text-xs divide-x divide-slate-850">
            <div className="flex items-center gap-2 pr-1">
              <div className="p-1 bg-amber-500/10 text-amber-500 rounded border border-amber-500/15">
                <MyArchetypeIcon className="w-3.5 h-3.5" />
              </div>
              <div>
                <span className="font-bold text-slate-200">{localPlayer.name}</span>
                <span className="block text-[9px] text-slate-500 uppercase">{localPlayer.charClass}</span>
              </div>
            </div>

            <div className="px-3">
              <span className="text-[9px] text-slate-500 uppercase block font-semibold">In-Game Cash</span>
              <span className="font-bold text-amber-400 font-mono">🪙 {localPlayer.gold} gold</span>
            </div>

            <div className="pl-3">
              <span className="text-[9px] text-slate-500 uppercase block font-semibold">Web3 USDC</span>
              <span className="font-bold text-cyan-400 font-mono">💠 {localPlayer.usdcBalance.toFixed(1)} USDC</span>
            </div>
          </div>

          {/* Right: Tab selectors */}
          <nav className="flex bg-slate-950 border border-slate-850 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab('lobby')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase rounded-lg transition-all border cursor-pointer ${
                activeTab === 'lobby' 
                  ? 'bg-slate-900 border-slate-800 text-amber-400' 
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              Lobby Grid
            </button>
            <button
              onClick={() => setActiveTab('wallet')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase rounded-lg transition-all border cursor-pointer ${
                activeTab === 'wallet' 
                  ? 'bg-slate-900 border-slate-800 text-purple-400' 
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <Coins className="w-3.5 h-3.5" />
              Miners DEX & Forge
            </button>
            <button
              onClick={() => setActiveTab('marketplace')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase rounded-lg transition-all border cursor-pointer ${
                activeTab === 'marketplace' 
                  ? 'bg-slate-900 border-slate-800 text-cyan-400' 
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              P2P Auct.
            </button>
            <button
              onClick={() => setActiveTab('ledger')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase rounded-lg transition-all border cursor-pointer ${
                activeTab === 'ledger' 
                  ? 'bg-slate-900 border-slate-800 text-emerald-400' 
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              Explorer
            </button>
          </nav>

        </div>
      </header>

      {/* WEB GATEWAY ALERTS */}
      {wsError && (
        <div className="bg-rose-500/15 border-b border-rose-500/20 text-rose-400 text-xs text-center py-2 px-4 font-mono select-none">
          ⚠️ {wsError}
        </div>
      )}

      {/* CORE DISPLAY SWITCHER VIEW */}
      <main className="flex-grow max-w-7xl w-full mx-auto p-4 md:p-8">
        <AnimatePresence mode="wait">
          {activeTab === 'lobby' && (
            <motion.div
              key="lobby-view"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <GameWorld
                localPlayer={localPlayer}
                players={players}
                chats={chats}
                onMove={handleMove}
                onHarvest={handleHarvest}
                onSendMessage={handleSendMessage}
              />
            </motion.div>
          )}

          {activeTab === 'wallet' && (
            <motion.div
              key="wallet-view"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <WalletDashboard
                localPlayer={localPlayer}
                players={players}
                items={getMyItems()}
                onClaimFaucet={handleClaimFaucet}
                onCraftWeapon={handleCraftWeapon}
                onSwapResource={handleSwapResource}
              />
            </motion.div>
          )}

          {activeTab === 'marketplace' && (
            <motion.div
              key="market-view"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <Marketplace
                localPlayer={localPlayer}
                items={getMyItems()}
                listings={listings}
                onListItem={handleListItem}
                onCancelListing={handleCancelListing}
                onBuyItem={handleBuyItem}
              />
            </motion.div>
          )}

          {activeTab === 'ledger' && (
            <motion.div
              key="ledger-view"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <LedgerExplorer
                blocks={blocks}
                transactions={transactions}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* CORE FOOTER */}
      <footer className="bg-slate-950 border-t border-slate-900 text-center py-6 text-[10px] text-slate-500 font-mono">
        <p className="tracking-wide">Web3 Fantasy RPG &copy; {new Date().getFullYear()} — Decentralized Safe-Escrow Settlement. Hosted in Cloud Run sandbox container environment.</p>
      </footer>
    </div>
  );
}
