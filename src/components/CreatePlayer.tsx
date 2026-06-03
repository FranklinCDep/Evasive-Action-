/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { CharacterClass } from '../types';
import { Shield, Swords, Flame, Sparkles, Wand2 } from 'lucide-react';
import { motion } from 'motion/react';

const evasiveLogo = "/src/assets/images/evasive_logo_1780475443712.png";

interface CreatePlayerProps {
  onCreate: (name: string, charClass: CharacterClass) => void;
}

export default function CreatePlayer({ onCreate }: CreatePlayerProps) {
  const [name, setName] = useState('');
  const [selectedClass, setSelectedClass] = useState<CharacterClass>('Warrior');

  const classes: { type: CharacterClass; name: string; desc: string; icon: any; color: string; perk: string }[] = [
    { 
      type: 'Warrior', 
      name: 'Vance "Shot" (Agile Gunner)',
      desc: 'Agile street raider utilizing standard-issue energy staves and precision velocity. Specializes in hit-and-run combat maneuvers across Tokyo rooftops.', 
      icon: Swords, 
      color: 'from-amber-600 to-amber-700 text-amber-100',
      perk: 'Starts with Energy Staff (+8 Surge)'
    },
    { 
      type: 'Mage', 
      name: 'Dr. Nova [Vanguard] Proust',
      desc: 'Ex-corphacker and master engineer. Overclocks sub-space drone arrays, remote codes Eagon relays, and processes high-yield weapon forgings.', 
      icon: Wand2, 
      color: 'from-cyan-600 to-cyan-700 text-cyan-100',
      perk: 'Double extraction speed on cyber-beacons'
    },
    { 
      type: 'Rogue', 
      name: 'Lilith "Neon" Rose (Cyber-Ninja)',
      desc: 'Ghost agent cloaked in optical camouflage. Moves with absolute kinetic grace, wall-running and double-jumping to execute stealth strikes.', 
      icon: Flame, 
      color: 'from-rose-600 to-rose-700 text-rose-100',
      perk: 'Increased evasion rate & wall-run velocity'
    },
    { 
      type: 'Paladin', 
      name: 'Jax "Strike" Mercer (Recon)',
      desc: 'Heavy-armored tactical custodian. Wields magnetic barrier grids and deflector rings to soak high-voltage alien lasers while rescuing prisoners.', 
      icon: Shield, 
      color: 'from-purple-600 to-purple-700 text-purple-100',
      perk: 'Starts with Cyber Aegis Shield (+25 Barrier)'
    }
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate(name.trim(), selectedClass);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] px-4 py-8 select-none" id="create-character-container">
      <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/20 via-slate-950 to-slate-950 -z-10 pointer-events-none" />
      
      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-2xl bg-slate-900 border border-cyan-500/20 rounded-2xl p-6 md:p-8 shadow-[0_0_50px_rgba(6,182,212,0.05)] backdrop-blur-md relative overflow-hidden"
      >
        {/* Subtle background ambient lights */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-cyan-500/5 rounded-full blur-3xl pointer-events-none opacity-20" />
        <div className="absolute -bottom-10 -left-10 w-80 h-80 bg-rose-500/5 rounded-full blur-3xl pointer-events-none opacity-10" />

        <div className="text-center mb-8 flex flex-col items-center">
          <div className="relative inline-flex mb-4">
            <div className="absolute -inset-1.5 rounded-full bg-gradient-to-r from-cyan-500 via-indigo-500 to-amber-500 blur-sm opacity-70 animate-pulse" />
            <div className="relative p-1 bg-slate-950 rounded-full border border-cyan-500/30">
              <img
                src={evasiveLogo}
                alt="Evasive Action Logo"
                className="w-20 h-20 rounded-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold font-sans tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-pink-500 to-rose-400 mb-2">
            EVASIVE ACTION
          </h1>
          <p className="text-slate-400 text-xs uppercase tracking-widest font-mono text-cyan-400/85 mb-2">
            // NEO-TOKYO RESISTANCE TERMINAL v2.4a
          </p>
          <p className="text-slate-400 text-sm max-w-md mx-auto">
            Year 2040. Alien Eagons patrol the ruins of Earth. Create your operative, parkour across neon districts, collect valuable Eams, and trade hybrid weapon NFTs.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Character Name Input */}
          <div className="space-y-2">
            <label htmlFor="charName" className="block text-xs font-semibold uppercase tracking-wider text-cyan-400 font-mono">
              Operative Code-Name
            </label>
            <input
              id="charName"
              type="text"
              required
              maxLength={15}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter system alias (e.g. VANCE)..."
              className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 rounded-xl px-4 py-3 text-white placeholder-slate-600 focus:outline-none transition-all font-sans text-base shadow-inner"
            />
          </div>

          {/* Class Select Grid */}
          <div className="space-y-3">
            <span className="block text-xs font-semibold uppercase tracking-wider text-cyan-400 font-mono">
              Select Combat Archetype
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {classes.map((cls) => {
                const Icon = cls.icon;
                const isSelected = selectedClass === cls.type;
                return (
                  <button
                    key={cls.type}
                    type="button"
                    onClick={() => setSelectedClass(cls.type)}
                    className={`flex flex-col text-left p-4 rounded-xl border transition-all relative overflow-hidden ${
                      isSelected 
                        ? 'bg-slate-950 border-cyan-500 shadow-[0_0_15px_rgba(6,182,212,0.15)]' 
                        : 'bg-slate-950/40 border-slate-850 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 mb-2">
                      <div className={`p-2 rounded-lg bg-gradient-to-br ${cls.color} shadow-md`}>
                        <Icon className="w-5 h-5 text-white" />
                      </div>
                      <span className="font-bold text-white text-sm tracking-wide">{cls.name}</span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed mb-3 flex-grow">
                      {cls.desc}
                    </p>
                    <div className="text-[10px] text-cyan-400 font-medium bg-cyan-500/5 px-2 py-1 rounded border border-cyan-500/10 font-mono">
                      PERK: {cls.perk}
                    </div>

                    {isSelected && (
                      <div className="absolute top-0 right-0 w-3 h-3 bg-cyan-500 rounded-bl-lg" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            type="submit"
            className="w-full bg-gradient-to-r from-cyan-500 via-indigo-500 to-pink-500 border border-cyan-400/20 text-white font-extrabold tracking-widest rounded-xl py-3.5 hover:opacity-90 shadow-[0_0_15px_rgba(6,182,212,0.2)] flex items-center justify-center gap-2 transition-all cursor-pointer uppercase text-xs font-mono"
          >
            Deploy into Neo-Tokyo
          </motion.button>
        </form>
      </motion.div>
    </div>
  );
}
