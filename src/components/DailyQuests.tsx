/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Player, Item } from '../types';
import { 
  Award, 
  Terminal, 
  Zap, 
  Sparkles, 
  RotateCw, 
  Check, 
  Key, 
  Clock, 
  Coins, 
  AlertCircle,
  FileText,
  ShieldAlert,
  ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Extend player type internally as types might take a moment to refresh
interface ExtendedPlayer extends Player {
  completedQuests?: string[];
}

interface Quest {
  id: string;
  title: string;
  description: string;
  rewardGold: number;
  icon: string;
  type: 'hack' | 'harvest' | 'faucet' | 'list_market';
  targetCount?: number;
}

interface DailyQuestsProps {
  localPlayer: Player | null;
  items: Item[];
  onClaimQuestReward: (questId: string, rewardGold: number) => Promise<boolean>;
}

export default function DailyQuests({
  localPlayer,
  items,
  onClaimQuestReward
}: DailyQuestsProps) {
  const [quests, setQuests] = useState<Quest[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [claimingId, setClaimingId] = useState<string | null>(null);

  // Decryption mini-game state
  const [activeHackQuest, setActiveHackQuest] = useState<boolean>(false);
  const [miniGameGrid, setMiniGameGrid] = useState<string[]>([]);
  const [targetSequence, setTargetSequence] = useState<string[]>([]);
  const [selectedSequence, setSelectedSequence] = useState<string[]>([]);
  const [hackTimer, setHackTimer] = useState<number>(15);
  const [hackStatus, setHackStatus] = useState<'idle' | 'running' | 'success' | 'failed'>('idle');

  // Load quests from API
  const fetchQuests = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/quests');
      if (res.ok) {
        const data = await res.json();
        setQuests(data);
        setError(null);
      } else {
        throw new Error('Server returned error status');
      }
    } catch (e) {
      console.error('Failed to fetch daily quests:', e);
      setError('Could not connect to syndicate mission server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuests();
  }, []);

  // Timer countdown for the hacking mini-game
  useEffect(() => {
    let timer: any;
    if (hackStatus === 'running' && hackTimer > 0) {
      timer = setInterval(() => {
        setHackTimer(prev => {
          if (prev <= 1) {
            setHackStatus('failed');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [hackStatus, hackTimer]);

  // Initiate hacker terminal mini-game
  const startDecryptionMiniGame = () => {
    const pool = ['C2', 'FA', '3D', '99', 'E4', '00', '7B', 'E3', 'A1', '8F', '5C', 'D2', 'BD'];
    // Generate a random 4x4 grid
    const grid: string[] = [];
    for (let i = 0; i < 16; i++) {
      grid.push(pool[Math.floor(Math.random() * pool.length)]);
    }

    // Pick 3 random instructions as the target unlock code
    const listIndex = Array.from({ length: 16 }, (_, i) => i).sort(() => 0.5 - Math.random());
    const targets = [grid[listIndex[0]], grid[listIndex[1]], grid[listIndex[2]]];

    setMiniGameGrid(grid);
    setTargetSequence(targets);
    setSelectedSequence([]);
    setHackTimer(15);
    setHackStatus('running');
    setActiveHackQuest(true);
  };

  const handleGridHexClick = (hex: string, index: number) => {
    if (hackStatus !== 'running') return;
    
    const updated = [...selectedSequence, hex];
    setSelectedSequence(updated);

    // Verify progress
    const length = updated.length;
    let isMatch = true;
    for (let i = 0; i < length; i++) {
      if (updated[i] !== targetSequence[i]) {
        isMatch = false;
        break;
      }
    }

    if (!isMatch) {
      // Incorrect input - reset current inputs to give the cyberpunk challenge feel
      setSelectedSequence([]);
      return;
    }

    if (length === targetSequence.length) {
      setHackStatus('success');
      // Set quest status compiled flag in local state or local player
      localStorage.setItem(`quest_hack_completed_${localPlayer?.id}`, 'true');
    }
  };

  // Evaluate dynamic objectives
  const getQuestStatus = (q: Quest) => {
    const player = localPlayer as ExtendedPlayer;
    if (!player) return { isReady: false, progressText: '0 / 1', isClaimed: false };

    // Check if claimed
    const isClaimed = player.completedQuests?.includes(q.id) || false;
    if (isClaimed) {
      return { isReady: false, progressText: 'CLAIMED', isClaimed: true };
    }

    switch (q.type) {
      case 'hack': {
        const isHacked = localStorage.getItem(`quest_hack_completed_${player.id}`) === 'true';
        return {
          isReady: isHacked,
          progressText: isHacked ? '1 / 1' : '0 / 1'
        };
      }
      case 'harvest': {
        const target = q.targetCount || 2;
        const crystalCount = items.filter(it => it.name === 'Arcane Crystals' && it.ownerId === player.id).length;
        const isReady = crystalCount >= target;
        return {
          isReady,
          progressText: `${crystalCount} / ${target}`
        };
      }
      case 'faucet': {
        // Player has claimed faucet if their balance is significantly shifted, or we can check via transaction histories.
        // Let's simplified check: if balances are above starting defaults or faucet was executed
        const hasClaimed = player.usdcBalance > 250 || player.usdtBalance > 150 || localStorage.getItem(`quest_faucet_completed_${player.id}`) === 'true';
        return {
          isReady: !!hasClaimed,
          progressText: hasClaimed ? '1 / 1' : '0 / 1'
        };
      }
      case 'list_market': {
        const marketItems = items.filter(it => it.ownerId === player.id && it.isListed).length;
        const isReady = marketItems >= 1;
        return {
          isReady,
          progressText: `${marketItems} / 1`
        };
      }
      default:
        return { isReady: false, progressText: '0 / 1' };
    }
  };

  const handleClaim = async (q: Quest) => {
    if (claimingId) return;
    setClaimingId(q.id);

    try {
      const success = await onClaimQuestReward(q.id, q.rewardGold);
      if (success) {
        // Clear local storage completion helper for hack
        if (q.type === 'hack') {
          localStorage.removeItem(`quest_hack_completed_${localPlayer?.id}`);
        }
        // Sync quests again to refresh display states
        fetchQuests();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setClaimingId(null);
    }
  };

  const p = localPlayer as ExtendedPlayer;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 min-h-[70vh] bg-slate-950 p-2 md:p-4 rounded-xl border border-slate-900" id="daily-quests-container">
      
      {/* LEFT COLUMN: Quest objectives board */}
      <div className="xl:col-span-6 space-y-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-amber-500/10 to-transparent blur-xl pointer-events-none" />
          
          <div className="flex justify-between items-start mb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 bg-amber-500/10 rounded-lg text-amber-500 border border-amber-500/15">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold font-sans text-white tracking-wide">Tokyo Hacktivist syndicate daily briefings</h3>
                <p className="text-[10px] text-slate-400">Tactical Reward Ledger</p>
              </div>
            </div>
            
            <button
              onClick={fetchQuests}
              className="p-1 px-2.5 rounded-lg border border-slate-800 hover:border-amber-500/40 hover:bg-amber-500/5 transition-all text-slate-400 hover:text-amber-400 font-mono text-[9px] flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCw className="w-3 h-3 animate-spin" style={{ animationDuration: '6s' }} />
              SYNC BROADCAST
            </button>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed mb-6">
            Evasively bypass security grid surveillance, gather Eam relics, and exchange valuable weapons. The syndicate credits real-time combat bonuses directly to your Tokyo broker wallet.
          </p>

          {loading ? (
            <div className="space-y-4 py-8 text-center text-xs text-slate-500 font-mono">
              <div className="animate-spin w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full mx-auto mb-2" />
              <span>INTERCEPTING SYNDICATE BROADCAST NODES...</span>
            </div>
          ) : error ? (
            <div className="bg-slate-950 p-6 border border-slate-900 rounded-xl text-center space-y-3">
              <ShieldAlert className="w-8 h-8 text-rose-500 mx-auto" />
              <p className="text-xs text-slate-400 font-mono uppercase">{error}</p>
              <button 
                onClick={fetchQuests}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-mono font-bold px-4 py-2 rounded-xl"
              >
                Retry Calibration
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {quests.map((q) => {
                const { isReady, progressText, isClaimed } = getQuestStatus(q);

                return (
                  <div 
                    key={q.id}
                    className={`p-4 border rounded-xl relative overflow-hidden transition-all duration-300 ${
                      isClaimed 
                        ? 'bg-slate-950/40 border-slate-900 opacity-60' 
                        : isReady 
                          ? 'border-amber-500/30 bg-amber-950/5 ring-1 ring-amber-500/10' 
                          : 'bg-slate-950/60 border-slate-850'
                    }`}
                  >
                    <div className="flex gap-4 items-start">
                      <span className="text-2xl mt-1 select-none">{q.icon}</span>
                      
                      <div className="space-y-1 flex-grow">
                        <div className="flex justify-between items-start gap-2">
                          <h4 className={`text-xs font-bold leading-none ${isClaimed ? 'text-slate-500 line-through' : 'text-slate-100'}`}>
                            {q.title}
                          </h4>
                          <span className={`font-mono text-[9px] font-bold border px-1.5 py-0.5 rounded ${
                            isClaimed 
                              ? 'border-slate-800 text-slate-600 bg-slate-950' 
                              : isReady
                                ? 'border-amber-500/30 text-amber-400 bg-amber-500/10'
                                : 'border-slate-750 text-slate-400 bg-slate-900/60'
                          }`}>
                            {progressText}
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-400 leading-normal pr-4">
                          {q.description}
                        </p>

                        <div className="flex items-center gap-4 pt-2.5 text-[10px] font-mono">
                          <span className="text-slate-500">Reward:</span>
                          <span className="text-amber-400 font-bold flex items-center gap-1 select-none">
                            🪙 {q.rewardGold} Cr
                          </span>
                          
                          {q.type === 'hack' && !isReady && !isClaimed && (
                            <button
                              onClick={startDecryptionMiniGame}
                              className="text-cyan-400 hover:text-cyan-300 underline font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              <Terminal className="w-3 h-3 text-cyan-400" />
                              Open Hack Terminal
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {isReady && !isClaimed && (
                      <button
                        onClick={() => handleClaim(q)}
                        disabled={claimingId !== null}
                        className="w-full mt-3 bg-gradient-to-r from-amber-500 to-yellow-600 text-slate-950 py-1.5 rounded-lg text-center font-bold text-[10px] font-sans tracking-wide uppercase cursor-pointer hover:opacity-90 disabled:opacity-50"
                      >
                        {claimingId === q.id ? 'CREDITING Cr...' : 'Claim Combat bounty'}
                      </button>
                    )}

                    {isClaimed && (
                      <div className="absolute top-1 right-1">
                        <span className="text-[8px] bg-slate-900 border border-slate-850 px-1.5 py-0.5 rounded text-slate-500 font-mono">
                          STATUS: SECURED
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT COLUMN: Interactive hacking terminal */}
      <div className="xl:col-span-6 space-y-6">
        {activeHackQuest ? (
          <div className="bg-slate-900 border border-cyan-500/20 rounded-xl p-5 relative overflow-hidden flex flex-col justify-between min-h-[500px]">
            <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/5 blur-3xl pointer-events-none" />
            
            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-cyan-400 animate-pulse" />
                  <h4 className="text-xs font-bold text-white uppercase font-mono tracking-wider">NEO-TOKYO CYBER TERMINAL</h4>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[10px] font-mono text-cyan-400/80 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">
                    BYPASS ACTIVE
                  </span>
                  <button 
                    onClick={() => setActiveHackQuest(false)} 
                    className="p-1 text-slate-500 hover:text-white rounded border border-slate-800 hover:border-slate-700"
                  >
                    Close
                  </button>
                </div>
              </div>

              <div className="bg-slate-950 border border-slate-850 rounded-xl p-4 space-y-3 font-mono">
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>HACK DECRYPT SEQUENCE TACTIC:</span>
                  <span className="flex items-center gap-1 text-rose-450 font-bold">
                    <Clock className="w-3.5 h-3.5 text-rose-500" />
                    Timer: {hackTimer}s
                  </span>
                </div>

                <div className="bg-slate-900 p-3 rounded-lg border border-slate-850 flex gap-2 overflow-hidden flex-wrap items-center">
                  <span className="text-[10px] text-slate-500 uppercase tracking-widest block font-bold mr-1">Required Buffer:</span>
                  {targetSequence.map((val, idx) => (
                    <span 
                      key={idx} 
                      className={`text-xs px-2 py-1 rounded font-extrabold border ${
                        selectedSequence[idx] === val 
                          ? 'border-green-500 text-green-400 bg-green-500/10' 
                          : 'border-cyan-500/30 text-cyan-400 bg-cyan-500/5'
                      }`}
                    >
                      {val}
                    </span>
                  ))}
                </div>

                <div className="bg-slate-900 p-3 rounded-lg border border-slate-850 flex gap-2 overflow-hidden flex-wrap items-center">
                  <span className="text-[10px] text-slate-500 uppercase tracking-widest block font-bold mr-1">Input Buffer:</span>
                  {selectedSequence.map((val, idx) => (
                    <span 
                      key={idx} 
                      className="text-xs text-white bg-slate-950 border border-slate-800 px-2.5 py-1 rounded-md"
                    >
                      {val}
                    </span>
                  ))}
                  {selectedSequence.length === 0 && (
                    <span className="text-[10px] text-slate-600 animate-pulse">// STANDBY INPUT</span>
                  )}
                </div>
              </div>

              {/* Grid of Hex values */}
              {hackStatus === 'running' && (
                <div className="grid grid-cols-4 gap-2 font-mono max-w-sm mx-auto pt-2">
                  {miniGameGrid.map((hex, index) => (
                    <button
                      key={index}
                      onClick={() => handleGridHexClick(hex, index)}
                      className="aspect-square bg-slate-950 hover:bg-cyan-500/10 border border-slate-850 hover:border-cyan-500/40 text-xs font-bold font-mono py-2 text-slate-300 rounded-lg shadow-sm transition-all text-center cursor-pointer flex items-center justify-center select-none"
                    >
                      {hex}
                    </button>
                  ))}
                </div>
              )}

              {hackStatus === 'success' && (
                <div className="bg-emerald-950/20 border border-emerald-500/30 text-emerald-400 p-6 rounded-xl text-center space-y-3 font-mono">
                  <Check className="w-10 h-10 text-emerald-400 mx-auto" />
                  <p className="text-xs font-bold uppercase tracking-wider">SYNDICATE BYPASS COMPILED SUCCESSFULLY!</p>
                  <p className="text-[11px] text-slate-400 font-sans">
                    You intercepted the alien transmission. The [Decrypt Relay] objective is complete. Click the claim button on the quests board to credit your Cr.
                  </p>
                  <button
                    onClick={() => {
                      setActiveHackQuest(false);
                      setHackStatus('idle');
                    }}
                    className="bg-emerald-500 text-slate-950 px-4 py-2 rounded-xl text-xs font-sans font-bold"
                  >
                    Return to Objectives Table
                  </button>
                </div>
              )}

              {hackStatus === 'failed' && (
                <div className="bg-rose-950/20 border border-rose-500/30 text-rose-400 p-6 rounded-xl text-center space-y-3 font-mono">
                  <AlertCircle className="w-10 h-10 text-rose-400 mx-auto animate-bounce" />
                  <p className="text-xs font-bold uppercase tracking-wider">MAINMAIN SECURITIES ENGAGED!</p>
                  <p className="text-[11px] text-slate-400 font-sans">
                    Surveillance relays refreshed before you bypassed the node sequence. Secure another bypass tunnel.
                  </p>
                  <button
                    onClick={startDecryptionMiniGame}
                    className="bg-rose-600 hover:bg-rose-500 text-white px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Reset Grid Sequence
                  </button>
                </div>
              )}
            </div>

            <div className="bg-slate-950 border border-slate-850 px-3.5 py-3 rounded-xl text-[10px] text-slate-500 leading-normal font-mono flex items-start gap-2 max-w-md mt-4">
              <AlertCircle className="w-4 h-4 shrink-0 text-cyan-500 mt-0.5" />
              <p>Tactical Guide: Select hex buttons in the strict sequence listed in "Required Buffer" without leaving gaps. Mistakes clear your current buffer.</p>
            </div>
          </div>
        ) : (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 relative overflow-hidden flex flex-col justify-center items-center text-center space-y-4 min-h-[450px]">
            <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-cyan-500/5 to-transparent blur-xl pointer-events-none" />
            
            <div className="p-4 bg-cyan-500/10 rounded-full border border-cyan-500/20 text-cyan-400 animate-pulse">
              <Terminal className="w-8 h-8" />
            </div>
            
            <div className="space-y-1 max-w-sm">
              <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider font-mono">OPERATIVE BYPASS SUB-STATION</h4>
              <p className="text-xs text-slate-400 leading-relaxed font-sans">
                Initiate active hacking matrices from the left briefings menu to bypass security relays. Unlocking them automatically fulfills daily bounty contracts.
              </p>
            </div>

            <button
              onClick={startDecryptionMiniGame}
              className="bg-cyan-500/10 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-400 px-4 py-2 rounded-xl text-xs font-mono uppercase tracking-wide cursor-pointer flex items-center gap-1.5"
            >
              <Key className="w-3.5 h-3.5" />
              Initialize Decryption Grid
            </button>
          </div>
        )}
      </div>

    </div>
  );
}
