/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { Player, ChatMessage, CharacterClass } from '../types';
import { 
  Zap, 
  MapPin, 
  MessageSquare, 
  Send, 
  User, 
  Sparkles, 
  Swords, 
  Shield, 
  Wand2, 
  Flame,
  Radio,
  Clock,
  Heart,
  Award,
  ZapOff,
  Crosshair,
  CircleDot,
  Gauge
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface GameWorldProps {
  localPlayer: Player | null;
  players: Record<string, Player>;
  chats: ChatMessage[];
  onMove: (x: number, y: number) => void;
  onHarvest: (nodeType: 'wood' | 'iron' | 'arcane', x: number, y: number) => void;
  onSendMessage: (text: string) => void;
}

const GRID_SIZE = 12;

type TileType = 'laserFence' | 'nanoPavement' | 'eagonPatrol' | 'beaconArray' | 'subspaceCivilian' | 'emptyAlley';

interface ActiveEam {
  id: string;
  x: number;
  y: number;
  timeLeft: number; // Max 5 seconds
  reward: 'Lives' | '2x Points (24h)' | 'Weapon Upgrade';
}

export default function GameWorld({
  localPlayer,
  players,
  chats,
  onMove,
  onHarvest,
  onSendMessage
}: GameWorldProps) {
  const [chatInput, setChatInput] = useState('');
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const [overheadEmote, setOverheadEmote] = useState<{ [playerId: string]: { text: string; id: number } }>({});
  
  // Tactical score metrics
  const [tacticalPoints, setTacticalPoints] = useState(1050);
  const [comboCount, setComboCount] = useState(0);
  const [extraLives, setExtraLives] = useState(3);
  const [weaponTier, setWeaponTier] = useState<'Staff' | 'Sword' | 'Rifle' | 'Hybrid'>('Staff');
  const [lastActivityMsg, setLastActivityMsg] = useState('Standby - Scan area for Eagon patrols.');

  // Selected movement method for tactics
  const [mobilityMode, setMobilityMode] = useState<'Walk' | 'WallRun' | 'Grapple' | 'DoubleJump' | 'Slide'>('Walk');

  // Client-side Eam count down simulation
  const [activeEams, setActiveEams] = useState<ActiveEam[]>([]);

  // Trigger countdown ticker for Eams
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveEams(prev => {
        return prev
          .map(eam => ({ ...eam, timeLeft: eam.timeLeft - 1 }))
          .filter(eam => {
            if (eam.timeLeft <= 0) {
              setLastActivityMsg(`Eam orb at (${eam.x}, ${eam.y}) decayed before retrieval!`);
              return false;
            }
            return true;
          });
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Auto scroll chat
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chats]);

  // Convert coordinate layout to cyberpunk map tiles
  const getTileType = (x: number, y: number): TileType => {
    // Laser barricades (Water equivalents)
    if (y === 0 && x > 2 && x < 10) return 'laserFence';
    if (x === 11 && y < 5) return 'laserFence';
    
    // Core Pavement walkways (Walkways)
    if (x === 6 || y === 5) return 'nanoPavement';

    // Resource Nodes (mapped to cyber concepts)
    if ((x === 2 && y === 3) || (x === 9 && y === 2)) return 'eagonPatrol'; // Wood Node
    if ((x === 8 && y === 8) || (x === 1 && y === 8)) return 'beaconArray'; // Iron Node
    if ((x === 5 && y === 1) || (x === 10 && y === 9)) return 'subspaceCivilian'; // Arcane Node

    return 'emptyAlley';
  };

  const handleTileClick = (x: number, y: number) => {
    if (!localPlayer) return;

    const tileType = getTileType(x, y);

    // Is there an Eam on this tile?
    const clickedEam = activeEams.find(it => it.x === x && it.y === y);
    if (clickedEam) {
      // Collect Eam!
      collectEam(clickedEam);
      return;
    }

    // Laser fences blocks standard walking, unless DoubleJump/Grapple is locked
    if (tileType === 'laserFence' && mobilityMode !== 'DoubleJump' && mobilityMode !== 'Grapple') {
      setLastActivityMsg('⚠️ LASER BARRIER BLOCKED! Toggle [Double Jump] to leap over energy fences.');
      return;
    }

    const dx = Math.abs(localPlayer.x - x);
    const dy = Math.abs(localPlayer.y - y);

    // Configurable action range depending on parkour tactics
    let isWithinRange = (dx <= 1 && dy <= 1);
    if (mobilityMode === 'WallRun' || mobilityMode === 'DoubleJump' || mobilityMode === 'Grapple') {
      isWithinRange = (dx <= 2 && dy <= 2);
    }

    if (isWithinRange) {
      // Clicked on a Node item? cover to action
      if (tileType === 'eagonPatrol') {
        onHarvest('wood', x, y);
        triggerEmote(localPlayer.id, '⚡ Stealth Strike!');
        setComboCount(prev => prev + 1);
        setTacticalPoints(prev => prev + 250 * (comboCount + 1));
        setLastActivityMsg('💥 COVERT ELIMINATION! Eagon turns into an Eam memorabilia orb. Grab it in 5s!');
        
        // Spawn active Eam orb
        const rewardTypes: ('Lives' | '2x Points (24h)' | 'Weapon Upgrade')[] = ['Lives', '2x Points (24h)', 'Weapon Upgrade'];
        const randomReward = rewardTypes[Math.floor(Math.random() * rewardTypes.length)];
        const newEam: ActiveEam = {
          id: `eam_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          x,
          y,
          timeLeft: 5,
          reward: randomReward
        };
        setActiveEams(prev => [...prev, newEam]);

      } else if (tileType === 'beaconArray') {
        onHarvest('iron', x, y);
        triggerEmote(localPlayer.id, '📡 Beacons Hacked!');
        setTacticalPoints(prev => prev + 150);
        setLastActivityMsg('📡 INTERCEPTED BEACON! Intercepted colonial transmission files (+150 pts).');

      } else if (tileType === 'subspaceCivilian') {
        onHarvest('arcane', x, y);
        triggerEmote(localPlayer.id, '🔓 Civil liberated!');
        setTacticalPoints(prev => prev + 400);
        setLastActivityMsg('🔓 CIVILIAN SECURED! Suspended clone cell successfully bypassed and civilian rescued.');

      } else if (x === localPlayer.x && y === localPlayer.y) {
        triggerEmote(localPlayer.id, '🎭 Camouflage ON');
        setLastActivityMsg('Refining optical camouflage modules (Stealth rest achieved).');
      } else {
        // Move
        onMove(x, y);
        if (mobilityMode !== 'Walk') {
          setLastActivityMsg(`Executed stylish [${mobilityMode}] dodge maneuver (+50 pts)!`);
          setTacticalPoints(p => p + 50);
          setMobilityMode('Walk'); // Restore walk
        }
      }
    } else {
      setLastActivityMsg('Too far context. Adjust tactical distance or toggle active mobility modes.');
    }
  };

  const collectEam = (eam: ActiveEam) => {
    setActiveEams(prev => prev.filter(it => it.id !== eam.id));
    triggerEmote(localPlayer?.id || 'me', '🔥 Orb Absorbed!');
    
    let bonusText = '';
    if (eam.reward === 'Lives') {
      setExtraLives(p => p + 2);
      bonusText = '+2 Clone Lives granted!';
    } else if (eam.reward === '2x Points (24h)') {
      setTacticalPoints(p => p + 500);
      bonusText = '2x Score Multiplier applied (+500 pts)!';
    } else {
      setWeaponTier(prev => {
        if (prev === 'Staff') return 'Sword';
        if (prev === 'Sword') return 'Rifle';
        return 'Hybrid';
      });
      bonusText = `Weapon upgraded! Path advanced to next weapon grid.`;
    }

    setLastActivityMsg(`✨ Collected EAM ORB (memorabilia): ${bonusText}`);
    setComboCount(p => p + 1);
  };

  const triggerEmote = (playerId: string, emoteText: string) => {
    setOverheadEmote(prev => ({
      ...prev,
      [playerId]: { text: emoteText, id: Date.now() }
    }));
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendMessage(chatInput.trim());
    if (localPlayer) {
      triggerEmote(localPlayer.id, chatInput.trim().slice(0, 20) + (chatInput.length > 20 ? '...' : ''));
    }
    setChatInput('');
  };

  const handleEmoteQuickClick = (emote: string) => {
    if (!localPlayer) return;
    onSendMessage(emote);
    triggerEmote(localPlayer.id, emote);
  };

  const getClassColor = (cls?: CharacterClass) => {
    switch (cls) {
      case 'Warrior': return 'text-amber-400 bg-amber-500/15 border-amber-500/30';
      case 'Mage': return 'text-cyan-400 bg-cyan-500/15 border-cyan-500/30';
      case 'Rogue': return 'text-rose-400 bg-rose-500/15 border-rose-500/30';
      case 'Paladin': return 'text-purple-400 bg-purple-500/15 border-purple-500/30';
      default: return 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20';
    }
  };

  const getClassIcon = (cls?: CharacterClass) => {
    switch (cls) {
      case 'Warrior': return Swords;
      case 'Mage': return Wand2;
      case 'Rogue': return Flame;
      case 'Paladin': return Shield;
      default: return User;
    }
  };

  // Build grid of grids
  const gridRows = [];
  for (let y = 0; y < GRID_SIZE; y++) {
    const cols = [];
    for (let x = 0; x < GRID_SIZE; x++) {
      const tileType = getTileType(x, y);
      const occupants = Object.values(players).filter(p => p.x === x && p.y === y);
      cols.push({ x, y, tileType, occupants });
    }
    gridRows.push(cols);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[72vh] bg-slate-950 p-1 md:p-4 rounded-xl border border-slate-900" id="game-lobby">
      
      {/* LEFT COLUMN: Map & Tactical Controllers */}
      <div className="lg:col-span-8 flex flex-col space-y-4">
        
        {/* Real-time TACTICAL HUD */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-900/80 border border-cyan-500/20 rounded-xl p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-rose-500/15 rounded-lg text-rose-400 border border-rose-500/20">
              <Heart className="w-5 h-5 text-rose-500 animate-pulse" />
            </div>
            <div>
              <span className="text-[10px] text-slate-500 uppercase font-mono block">Operative Lives</span>
              <span className="font-bold text-slate-200 text-sm font-mono">{extraLives} Clone Cores</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-2 bg-yellow-500/15 rounded-lg text-yellow-400 border border-yellow-500/20">
              <Award className="w-5 h-5 text-yellow-400" />
            </div>
            <div>
              <span className="text-[10px] text-slate-500 uppercase font-mono block">Score / Combo</span>
              <span className="font-extrabold text-yellow-400 text-sm font-mono">{tacticalPoints} <span className="text-[9px] text-orange-400 font-bold ml-1">{comboCount}x Chain</span></span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-2 bg-cyan-500/15 rounded-lg text-cyan-400 border border-cyan-500/20">
              <Gauge className="w-5 h-5 text-cyan-400" />
            </div>
            <div>
              <span className="text-[10px] text-slate-500 uppercase font-mono block">Mobility Profile</span>
              <span className="font-bold text-slate-300 text-sm font-sans">{mobilityMode} Mode</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-500/15 rounded-lg text-purple-400 border border-purple-500/20">
              <Swords className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <span className="text-[10px] text-slate-500 uppercase font-mono block">Weapons Tier</span>
              <span className="font-bold text-purple-400 text-sm font-sans">{weaponTier} Level</span>
            </div>
          </div>
        </div>

        {/* Tactical Sub Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-slate-900/40 p-3.5 border border-slate-900 rounded-xl gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-cyan-500/10 rounded-lg text-cyan-400 border border-cyan-500/15">
              <MapPin className="w-4 h-4 text-cyan-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold font-sans text-cyan-400 tracking-wide">Neo-Tokyo Combat Sector D-40</h4>
                <span className="px-1.5 py-0.2 bg-rose-500/20 border border-rose-500/30 text-[9px] text-rose-400 uppercase tracking-widest font-mono rounded">Patrolled</span>
              </div>
              <p className="text-[11px] text-slate-400 font-sans mt-0.5">{lastActivityMsg}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-slate-950 border border-slate-850 rounded-lg py-1 px-3">
            <span className="flex h-1.5 w-1.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-cyan-500"></span>
            </span>
            <span className="text-slate-400 text-[10px] font-mono whitespace-nowrap">
              {Object.keys(players).length} Resistance Operatives
            </span>
          </div>
        </div>

        {/* Mobility Mode Tactical Selection Panel */}
        <div className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-3 flex flex-wrap gap-2 items-center justify-between">
          <span className="text-[10px] uppercase font-mono tracking-wider text-cyan-400 font-bold shrink-0 ml-1">
            🔋 Mobility Engine:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'Walk', label: '🚶 Walk', desc: 'Move 1 cell' },
              { id: 'WallRun', label: '🏃 Wall Run', desc: 'Sprint 2 cells' },
              { id: 'Grapple', label: '🪝 Grapple', desc: 'Pull to Beacon' },
              { id: 'DoubleJump', label: '🦘 Double Jump', desc: 'Leap Laser Gates' },
              { id: 'Slide', label: '🛡️ Sliding Dodge', desc: 'Dodge under alarms' }
            ].map(it => (
              <button
                key={it.id}
                onClick={() => {
                  setMobilityMode(it.id as any);
                  setLastActivityMsg(`Armed operative mobility configuration: [${it.id}] — Click target.`);
                }}
                className={`py-1.5 px-3 rounded-lg text-xs font-semibold uppercase font-sans border transition-all cursor-pointer ${
                  mobilityMode === it.id 
                    ? 'bg-cyan-500 text-slate-950 border-cyan-400 shadow-[0_0_10px_rgba(6,182,212,0.3)]' 
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-705'
                }`}
              >
                {it.label}
              </button>
            ))}
          </div>
        </div>

        {/* 2D Grid Section */}
        <div className="bg-slate-950 border border-slate-900 rounded-xl p-3 md:p-6 select-none flex justify-center">
          <div className="grid grid-cols-12 gap-1 w-full max-w-[580px] aspect-square rounded-lg border border-slate-900 bg-slate-900 overflow-hidden relative">
            
            {/* Ambient Rain Scan Lines */}
            <div className="absolute top-0 left-0 w-full h-full pointer-events-none bg-[linear-gradient(rgba(18,24,38,0)_95%,_rgba(6,182,212,0.15))] bg-[length:100%_20px] animate-pulse z-20 opacity-45" />

            {gridRows.map((row, y) => 
              row.map((cell) => {
                const isFence = cell.tileType === 'laserFence';
                const isPath = cell.tileType === 'nanoPavement';
                const isPatrol = cell.tileType === 'eagonPatrol';
                const isBeacon = cell.tileType === 'beaconArray';
                const isCivilian = cell.tileType === 'subspaceCivilian';

                // Check if active Eam orb is spawned on this specific tile
                const activeEam = activeEams.find(e => e.x === cell.x && e.y === cell.y);

                // Local player checks
                const isLocalHere = localPlayer && localPlayer.x === cell.x && localPlayer.y === cell.y;
                const isPlayerAdjacent = localPlayer && 
                  Math.abs(localPlayer.x - cell.x) <= 1 && 
                  Math.abs(localPlayer.y - cell.y) <= 1;

                // Interactive range indicators depending on skills
                let inRange = isPlayerAdjacent;
                if (mobilityMode === 'WallRun' || mobilityMode === 'DoubleJump' || mobilityMode === 'Grapple') {
                  inRange = localPlayer && Math.abs(localPlayer.x - cell.x) <= 2 && Math.abs(localPlayer.y - cell.y) <= 2;
                }

                let tileBg = 'bg-slate-950 hover:bg-slate-900';
                let tileBorder = 'border-slate-905/30';

                if (isFence) {
                  tileBg = 'bg-rose-950/20 border-rose-500/10 cursor-not-allowed pattern-water';
                  tileBorder = 'border-rose-500/20';
                } else if (isPath) {
                  tileBg = 'bg-slate-900/60 hover:bg-slate-800/80 cursor-pointer';
                  tileBorder = 'border-cyan-500/5';
                } else if (isPatrol) {
                  tileBg = 'bg-rose-950/10 border-rose-500/10 cursor-pointer hover:bg-rose-900/10';
                  tileBorder = 'border-rose-500/10';
                } else if (isBeacon) {
                  tileBg = 'bg-cyan-950/20 border-cyan-700/10 cursor-pointer hover:bg-cyan-900/20';
                  tileBorder = 'border-cyan-500/15';
                } else if (isCivilian) {
                  tileBg = 'bg-purple-950/25 border-purple-900/25 cursor-pointer hover:bg-purple-900/10';
                  tileBorder = 'border-purple-500/20';
                }

                // Eam highlight overlays
                if (activeEam) {
                  tileBg = 'bg-gradient-to-br from-cyan-900/20 to-purple-900/20 ring-1 ring-cyan-400';
                }

                const canInteract = localPlayer && inRange && (isPatrol || isBeacon || isCivilian || activeEam);
                const isTargetCell = localPlayer && inRange && !isFence && !isPatrol && !isBeacon && !isCivilian;

                return (
                  <div
                    key={`${cell.x}-${cell.y}`}
                    onClick={() => handleTileClick(cell.x, cell.y)}
                    className={`relative flex items-center justify-center border aspect-square select-none transition-all duration-300 rounded-sm ${tileBg} ${tileBorder} ${
                      canInteract ? 'ring-1 ring-cyan-500' : ''
                    } ${
                      isTargetCell ? 'hover:ring-1 hover:ring-cyan-500/15' : ''
                    }`}
                  >
                    {/* Render active countdown Eam orb */}
                    {activeEam ? (
                      <div className="absolute z-15 flex flex-col items-center justify-center text-center p-0.5 animate-bounce">
                        <CircleDot className="w-6 h-6 text-cyan-400 drop-shadow-[0_0_8px_rgba(6,182,212,0.8)]" />
                        <span className="text-[7px] text-pink-400 font-bold font-mono">EAM! {activeEam.timeLeft}s</span>
                      </div>
                    ) : (
                      <>
                        {/* Spawn cyber icons */}
                        {isPatrol && (
                          <div className="flex flex-col items-center">
                            <Crosshair className="w-5 h-5 text-rose-500 animate-pulse drop-shadow-[0_0_5px_rgba(239,68,68,0.5)]" />
                            <span className="text-[6px] text-rose-400 font-mono scale-90">EAGON</span>
                          </div>
                        )}
                        {isBeacon && (
                          <div className="flex flex-col items-center">
                            <Radio className="w-4 h-4 text-cyan-400" />
                            <span className="text-[6px] text-cyan-400 font-mono scale-90">BEACON</span>
                          </div>
                        )}
                        {isCivilian && (
                          <div className="flex flex-col items-center">
                            <Sparkles className="w-4 h-4 text-purple-400 animate-pulse" />
                            <span className="text-[6px] text-purple-400 font-mono scale-90">CIVILIAN</span>
                          </div>
                        )}
                      </>
                    )}

                    {/* NPC Labelings */}
                    {cell.x === 6 && cell.y === 4 && cell.occupants.some(o => o.isNpc) && (
                      <span className="absolute bottom-[2px] right-[2px] bg-cyan-500 text-[6px] text-slate-950 font-mono px-0.5 rounded font-bold uppercase tracking-widest scale-75">Broker</span>
                    )}
                    {cell.x === 3 && cell.y === 7 && cell.occupants.some(o => o.isNpc) && (
                      <span className="absolute bottom-[2px] right-[2px] bg-purple-500 text-[6px] text-white font-mono px-0.5 rounded font-bold uppercase tracking-widest scale-75">Hacker</span>
                    )}

                    {/* Render occupants (operators/aliens) */}
                    {cell.occupants.map((occ) => {
                      const ClassIcon = getClassIcon(occ.charClass);
                      const isMe = localPlayer && occ.id === localPlayer.id;
                      const cColor = occ.isNpc ? 'from-cyan-400 to-indigo-600 ring-cyan-500/30 text-white' : (
                        occ.charClass === 'Warrior' ? 'from-amber-500 to-amber-700 ring-amber-500/40 text-amber-100' :
                        occ.charClass === 'Mage' ? 'from-cyan-500 to-cyan-700 ring-cyan-500/40 text-cyan-100' :
                        occ.charClass === 'Rogue' ? 'from-rose-500 to-rose-700 ring-rose-500/40 text-rose-100' :
                        'from-purple-500 to-purple-700 ring-purple-500/40 text-purple-100'
                      );

                      return (
                        <div key={occ.id} className="absolute z-10 flex flex-col items-center">
                          {/* Emote Bubble */}
                          {overheadEmote[occ.id] && (
                            <div className="absolute bottom-6 bg-slate-950 border border-cyan-500 text-white font-mono text-[8.5px] font-medium leading-tight py-0.5 px-1.5 rounded-md shadow-2xl select-none pointer-events-none whitespace-nowrap animate-bounce z-25 text-center">
                              {overheadEmote[occ.id].text}
                              <div className="absolute -bottom-1 left-1/2 -ml-[2px] w-1 h-1 bg-slate-950 border-r border-b border-cyan-500 rotate-45" />
                            </div>
                          )}

                          {/* Avatar body */}
                          <div className={`p-1 md:p-1.5 rounded-full bg-gradient-to-br ${cColor} border border-white/20 shadow-lg transform transition-all cursor-crosshair ring-2 ring-offset-1 ring-offset-slate-900 ${
                            isMe ? 'ring-cyan-400 animate-pulse' : 'ring-transparent'
                          }`}>
                            <ClassIcon className="w-3 h-3 md:w-3.5 md:h-3.5" />
                          </div>

                          {/* Avatar sub-title */}
                          <div className={`absolute -bottom-4 px-1 rounded bg-slate-950/85 border border-slate-800 text-[6.5px] md:text-[8px] font-mono font-semibold tracking-wide whitespace-nowrap scale-75 ${
                            occ.isNpc ? 'text-cyan-400' : 'text-slate-200'
                          }`}>
                            {occ.name.split(' ')[0]}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: Broadcast chat & terminal commands */}
      <div className="lg:col-span-4 flex flex-col h-full bg-slate-900/40 border border-slate-900 rounded-xl relative overflow-hidden min-h-[450px]">
        
        {/* Header Broadcast indicator */}
        <div className="flex items-center gap-2 p-4 border-b border-slate-900 bg-slate-900/60 font-sans justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-cyan-400 animate-pulse" />
            <span className="font-bold text-xs uppercase tracking-wider text-slate-300 font-mono">NEO-NET TRANSMISSION</span>
          </div>
          <span className="bg-cyan-500/10 text-cyan-400 p-1 font-mono text-[8px] border border-cyan-500/25 rounded">STANDBY</span>
        </div>

        {/* Dynamic chat lists */}
        <div 
          ref={chatScrollRef}
          className="flex-grow p-4 overflow-y-auto space-y-3 font-mono text-[11px] h-[350px]"
        >
          {chats.map((c) => {
            const isSystem = c.playerId === 'system';
            const isSmartContract = c.playerId === 'escrow_sc' || c.playerId === 'faucet_sc' || c.playerId === 'forge_sc';
            const isNpc = c.playerId === 'npc_ironfoot' || c.playerId === 'npc_elara';

            if (isSystem) {
              return (
                <div key={c.id} className="bg-slate-950/60 p-2.5 rounded border border-cyan-500/10 text-cyan-400">
                  {c.text}
                </div>
              );
            }

            if (isSmartContract) {
              return (
                <div key={c.id} className="bg-purple-950/40 p-2.5 rounded border border-purple-500/15 text-purple-300">
                  {c.text}
                </div>
              );
            }

            const cBorder = getClassColor(c.playerClass);

            return (
              <div key={c.id} className="space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <span className={`px-1 rounded text-[8px] font-mono border font-bold uppercase ${cBorder}`}>
                    {c.playerClass || 'AGENT'}
                  </span>
                  <span className={`font-semibold ${isNpc ? 'text-cyan-400' : 'text-slate-300'}`}>
                    {c.playerName}
                  </span>
                  <span className="text-[8px] text-slate-600">
                    {new Date(c.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </span>
                </div>
                <p className="text-slate-400 font-sans text-xs break-all leading-relaxed bg-slate-950/30 px-2 py-1.5 rounded">{c.text}</p>
              </div>
            );
          })}
        </div>

        {/* Micro emoji selections */}
        <div className="flex border-t border-slate-900 bg-slate-900/20 p-2 gap-1.5 overflow-x-auto">
          {['🤙', '⚔️', '🦘', '🪝', '⚡', '💣', '😎', '📡', '🔥'].map((em) => (
            <button
              key={em}
              onClick={() => handleEmoteQuickClick(em)}
              className="px-2 py-1 bg-slate-950 border border-slate-800 rounded font-mono text-xs hover:border-cyan-500 hover:bg-slate-900 transition-colors"
            >
              {em}
            </button>
          ))}
        </div>

        {/* Input panel execution */}
        <form onSubmit={handleSendChat} className="flex p-3 bg-slate-950 border-t border-slate-900 gap-2">
          <input
            type="text"
            required
            maxLength={60}
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Broadcast cipher to Neo-Net..."
            className="flex-grow bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-white text-xs placeholder-slate-600 font-mono focus:outline-none focus:border-cyan-500"
          />
          <button
            type="submit"
            className="p-2.5 bg-cyan-500 hover:bg-cyan-400 rounded-xl text-slate-950 cursor-pointer text-xs"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
