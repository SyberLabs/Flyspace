// Cmd/Ctrl+0 opens the root shell; Cmd/Ctrl+1-9 open the shell assigned to that hotkey slot.

import { useEffect } from 'react';
import { useShellStore, useBlockStore } from '@/core/stores';

export function useShellNavigation() {
    const { hotkeySlots } = useShellStore();
    const { setActiveShell } = useBlockStore();

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (!(e.metaKey || e.ctrlKey) || !/^[0-9]$/.test(e.key)) return;
            const shellId = e.key === '0' ? 'root' : hotkeySlots[Number(e.key)];
            if (!shellId) return;
            e.preventDefault();
            setActiveShell(shellId);
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [hotkeySlots, setActiveShell]);
}
