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
      <header className="sohbet-header text-white px-3 py-2 flex items-center justify-between h-12 flex-shrink-0">
        <button
          className="text-white font-bold text-xl tracking-wide hover:opacity-90"
          onClick={() => navigate("/")}
        >
          SohbetAbi
        </button>

        <div className="flex items-center gap-2">
          <button className="flex items-center gap-1 text-sm bg-white/20 hover:bg-white/30 px-2 py-1 rounded text-white transition-colors">
            <span className="text-xs">▶</span>
            <span className="hidden sm:inline">Dinle</span>
          </button>

          {username ? (
            <div className="flex items-center gap-1 text-sm bg-white/20 px-2 py-1 rounded cursor-pointer hover:bg-white/30">
              <span className="text-blue-300">🌐</span>
              <span className="max-w-[100px] truncate">{username}</span>
              <span className="text-xs">▼</span>
            </div>
          ) : (
            <button
              onClick={onLoginClick}
              className="text-sm bg-white/20 hover:bg-white/30 px-3 py-1 rounded text-white transition-colors"
            >
              Giriş
            </button>
          )}

          <button
            onClick={() => setMenuOpen(true)}
            className="flex flex-col gap-1 p-1 hover:bg-white/20 rounded transition-colors"
          >
            <span className="block w-5 h-0.5 bg-white"></span>
            <span className="block w-5 h-0.5 bg-white"></span>
            <span className="block w-5 h-0.5 bg-white"></span>
          </button>
        </div>
      </header>

      <MenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
}
