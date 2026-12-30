import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { motion } from 'framer-motion';

export default function ThemeToggle({ dark, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark ops mode'}
      title={dark ? 'Crisp Light Mode' : 'Dark Ops Mode'}
      className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-line bg-elevated text-ink-secondary hover:text-ink-primary transition-colors"
    >
      <motion.span
        key={dark ? 'moon' : 'sun'}
        initial={{ rotate: -25, opacity: 0, scale: 0.7 }}
        animate={{ rotate: 0, opacity: 1, scale: 1 }}
        transition={{ duration: 0.22 }}
        className="flex items-center justify-center"
      >
        {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </motion.span>
    </button>
  );
}
