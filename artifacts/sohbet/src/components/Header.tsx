import { useState } from "react";
import { useLocation } from "wouter";
import MenuDrawer from "./MenuDrawer";

interface HeaderProps {
  username?: string;
  onLoginClick?: () => void;
}

export default function Header({ username, onLoginClick }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [, navigate] = useLocation();

  return (
    <>
      <header className="sohbet-header text-white flex items-center justify-between px-3 flex-shrink-0" style={{ height: "44px" }}>
        <button
          className="text-white font-bold text-xl tracking-wide"
          onClick={() => navigate("/")}
        >
          SohbetAbi
        </button>

        <div className="flex items-center gap-2">
          <button className="flex items-center gap-1 text-sm text-white px-2 py-1">
            <span style={{ fontSize: "11px" }}>▶</span>
            <span>Dinle</span>
          </button>

          {username && (
            <button
              onClick={onLoginClick}
              className="flex items-center gap-1 text-sm text-white px-2 py-0.5 border border-white/30 rounded"
            >
              <span className="text-blue-200 text-xs">🌐</span>
              <span className="max-w-[90px] truncate text-xs">{username}</span>
              <span className="text-[10px]">▼</span>
            </button>
          )}

          <button
            onClick={() => setMenuOpen(true)}
            className="flex flex-col gap-1 p-1"
            aria-label="Menü"
          >
            <span className="block w-5 h-0.5 bg-white rounded"></span>
            <span className="block w-5 h-0.5 bg-white rounded"></span>
            <span className="block w-5 h-0.5 bg-white rounded"></span>
          </button>
        </div>
      </header>

      <MenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}
